import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'node:crypto';
import { Pool, PoolClient } from 'pg';
import Redis from 'ioredis';
import { TokenCipherService } from '../../common/crypto/token-cipher.service';
import { PG_POOL } from '../../common/database/pg.module';
import { REDIS_CLIENT } from '../../common/database/redis.module';
import { Inject } from '@nestjs/common';

const PROVIDER = 'youtube';
const REQUIRED_SCOPE = 'https://www.googleapis.com/auth/youtube.readonly';
const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const YOUTUBE_API = 'https://www.googleapis.com/youtube/v3';
const STATE_TTL_SECONDS = 600;

type PendingOAuth = { userId: string; verifier: string; createdAt: number };
type GoogleTokenResponse = {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  token_type?: string;
};
type YoutubeThumbnails = { default?: { url?: string }; medium?: { url?: string } };
type GoogleChannel = {
  id: string;
  snippet?: { title?: string; customUrl?: string; thumbnails?: YoutubeThumbnails };
  statistics?: { subscriberCount?: string; viewCount?: string; videoCount?: string; hiddenSubscriberCount?: boolean };
  contentDetails?: { relatedPlaylists?: { uploads?: string } };
};
type PlaylistItem = { contentDetails?: { videoId?: string }; snippet?: { title?: string; description?: string; publishedAt?: string; thumbnails?: YoutubeThumbnails } };
type PlaylistItemsResponse = { items?: PlaylistItem[] };
type YouTubeVideo = { id: string; snippet?: { title?: string; description?: string; publishedAt?: string; thumbnails?: YoutubeThumbnails }; statistics?: { viewCount?: string; likeCount?: string; commentCount?: string } };
type YouTubeVideosResponse = { items?: YouTubeVideo[] };

@Injectable()
export class GoogleYouTubeService {
  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly cipher: TokenCipherService,
    private readonly config: ConfigService,
  ) {}

  createAuthorizationUrl(userId: string): Promise<string> {
    const clientId = this.config.get<string>('GOOGLE_CLIENT_ID');
    const redirectUri = this.config.get<string>('GOOGLE_REDIRECT_URI');
    if (!clientId || !redirectUri) throw new ServiceUnavailableException('YouTube OAuth is not configured');

    const state = randomBytes(32).toString('base64url');
    const verifier = randomBytes(32).toString('base64url');
    const challenge = createHash('sha256').update(verifier).digest('base64url');
    const pending: PendingOAuth = { userId, verifier, createdAt: Date.now() };
    return this.redis.set(`oauth:${PROVIDER}:${state}`, JSON.stringify(pending), 'EX', STATE_TTL_SECONDS)
      .then((stored) => {
        if (stored !== 'OK') throw new InternalServerErrorException('Unable to create OAuth state');
        const url = new URL(GOOGLE_AUTH_URL);
        url.searchParams.set('client_id', clientId);
        url.searchParams.set('redirect_uri', redirectUri);
        url.searchParams.set('response_type', 'code');
        url.searchParams.set('scope', REQUIRED_SCOPE);
        url.searchParams.set('state', state);
        url.searchParams.set('code_challenge', challenge);
        url.searchParams.set('code_challenge_method', 'S256');
        url.searchParams.set('access_type', 'offline');
        url.searchParams.set('include_granted_scopes', 'true');
        return url.toString();
      });
  }

  async handleCallback(code: string | undefined, state: string | undefined, providerError?: string) {
    if (!state || state.length > 256) throw new BadRequestException('Invalid OAuth callback');
    const rawPending = await this.redis.getdel(`oauth:${PROVIDER}:${state}`);
    if (!rawPending) throw new UnauthorizedException('OAuth state is invalid or expired');
    if (providerError) throw new BadRequestException('YouTube authorization was denied');
    if (!code) throw new BadRequestException('YouTube authorization did not return a code');

    let pending: PendingOAuth;
    try {
      pending = JSON.parse(rawPending) as PendingOAuth;
    } catch {
      throw new UnauthorizedException('OAuth state is invalid');
    }
    if (!pending.userId || !pending.verifier || Date.now() - pending.createdAt > STATE_TTL_SECONDS * 1000) {
      throw new UnauthorizedException('OAuth state is invalid or expired');
    }

    const tokens = await this.exchangeCode(code, pending.verifier);
    const scopeList = (tokens.scope ?? REQUIRED_SCOPE).split(/\s+/).filter(Boolean);
    if (!scopeList.includes(REQUIRED_SCOPE)) throw new BadRequestException('Required YouTube read-only scope was not granted');
    const channel = await this.fetchMyChannel(tokens.access_token);
    const accountId = await this.saveConnection(pending.userId, channel, tokens, scopeList);
    try {
      await this.syncChannel(accountId, channel, tokens.access_token);
    } catch {
      await this.pool.query(`UPDATE social_accounts SET status = 'error' WHERE id = $1`, [accountId]);
      await this.pool.query(
        `INSERT INTO audit_logs (user_id, action, provider, metadata)
         VALUES ($1, 'sync_error', 'youtube', jsonb_build_object('phase', 'initial_sync'))`,
        [pending.userId],
      );
    }
    return { accountId, userId: pending.userId };
  }

  async listConnections(userId: string) {
    const result = await this.pool.query(
      `SELECT id, provider, provider_account_id AS "providerAccountId", username,
              display_name AS "displayName", avatar_url AS "avatarUrl", status,
              last_synced_at AS "lastSyncedAt", created_at AS "createdAt"
       FROM social_accounts WHERE user_id = $1 ORDER BY created_at DESC`,
      [userId],
    );
    return result.rows;
  }

  async disconnect(userId: string, accountId: string): Promise<void> {
    const selected = await this.pool.query<{ provider: string; access_token_ciphertext: Buffer; access_token_nonce: Buffer; access_token_auth_tag: Buffer; access_token_key_version: string }>(
      `SELECT sa.provider, oc.access_token_ciphertext, oc.access_token_nonce,
              oc.access_token_auth_tag, oc.access_token_key_version
       FROM social_accounts sa JOIN oauth_credentials oc ON oc.social_account_id = sa.id
       WHERE sa.id = $1 AND sa.user_id = $2`,
      [accountId, userId],
    );
    const row = selected.rows[0];
    if (!row) throw new NotFoundException('Connected account not found');

    if (row.provider === PROVIDER) {
      try {
        const token = this.cipher.decrypt({
          ciphertext: row.access_token_ciphertext.toString('base64'),
          iv: row.access_token_nonce.toString('hex'),
          authTag: row.access_token_auth_tag.toString('hex'),
          keyVersion: row.access_token_key_version,
        }, `${PROVIDER}:${accountId}:access`);
        const body = new URLSearchParams({ token });
        await fetch('https://oauth2.googleapis.com/revoke', {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded' },
          body,
          signal: AbortSignal.timeout(5_000),
        });
      } catch {
        // Always remove local credentials even if remote revocation is unavailable.
      }
    }
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(`DELETE FROM social_accounts WHERE id = $1 AND user_id = $2`, [accountId, userId]);
      await client.query(
        `INSERT INTO audit_logs (user_id, action, provider, metadata)
         VALUES ($1, 'disconnect_account', $2, jsonb_build_object('accountId', $3))`,
        [userId, row.provider, accountId],
      );
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  private async exchangeCode(code: string, verifier: string): Promise<GoogleTokenResponse> {
    const clientId = this.config.get<string>('GOOGLE_CLIENT_ID');
    const clientSecret = this.config.get<string>('GOOGLE_CLIENT_SECRET');
    const redirectUri = this.config.get<string>('GOOGLE_REDIRECT_URI');
    if (!clientId || !clientSecret || !redirectUri) throw new ServiceUnavailableException('YouTube OAuth is not configured');
    const body = new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
      code_verifier: verifier,
    });
    const response = await fetch(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body,
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new BadGatewayException('Unable to complete YouTube authorization');
    const tokens = await response.json() as GoogleTokenResponse;
    if (!tokens.access_token) throw new BadGatewayException('YouTube token response was invalid');
    return tokens;
  }

  private async fetchMyChannel(accessToken: string): Promise<GoogleChannel> {
    const url = new URL(`${YOUTUBE_API}/channels`);
    url.searchParams.set('part', 'snippet,statistics,contentDetails');
    url.searchParams.set('mine', 'true');
    const response = await fetch(url, {
      headers: { authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new BadGatewayException('Unable to read the authorized YouTube channel');
    const payload = await response.json() as { items?: GoogleChannel[] };
    const channel = payload.items?.[0];
    if (!channel?.id) throw new BadRequestException('No eligible YouTube channel was found for this account');
    return channel;
  }

  private async saveConnection(userId: string, channel: GoogleChannel, tokens: GoogleTokenResponse, scopes: string[]) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO social_accounts (user_id, provider, provider_account_id, username, display_name, avatar_url, status)
         VALUES ($1, 'youtube', $2, $3, $4, $5, 'active')
         ON CONFLICT (provider, provider_account_id) DO UPDATE SET
           username = EXCLUDED.username, display_name = EXCLUDED.display_name,
           avatar_url = EXCLUDED.avatar_url, status = 'active', updated_at = now()
         WHERE social_accounts.user_id = EXCLUDED.user_id
         RETURNING id`,
        [
          userId,
          channel.id,
          channel.snippet?.customUrl ?? null,
          channel.snippet?.title ?? null,
          channel.snippet?.thumbnails?.medium?.url ?? channel.snippet?.thumbnails?.default?.url ?? null,
        ],
      );
      const account = inserted.rows[0];
      if (!account) throw new ConflictException('This YouTube channel is already connected to another Urukais user');
      const access = this.cipher.encrypt(tokens.access_token, `${PROVIDER}:${account.id}:access`);
      const refresh = tokens.refresh_token
        ? this.cipher.encrypt(tokens.refresh_token, `${PROVIDER}:${account.id}:refresh`)
        : undefined;
      await client.query(
        `INSERT INTO oauth_credentials (
           social_account_id, access_token_ciphertext, access_token_nonce, access_token_auth_tag,
           access_token_key_version, refresh_token_ciphertext, refresh_token_nonce,
           refresh_token_auth_tag, refresh_token_key_version, scopes, expires_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,now() + ($11 * interval '1 second'))
         ON CONFLICT (social_account_id) DO UPDATE SET
           access_token_ciphertext = EXCLUDED.access_token_ciphertext,
           access_token_nonce = EXCLUDED.access_token_nonce,
           access_token_auth_tag = EXCLUDED.access_token_auth_tag,
           access_token_key_version = EXCLUDED.access_token_key_version,
           refresh_token_ciphertext = COALESCE(EXCLUDED.refresh_token_ciphertext, oauth_credentials.refresh_token_ciphertext),
           refresh_token_nonce = COALESCE(EXCLUDED.refresh_token_nonce, oauth_credentials.refresh_token_nonce),
           refresh_token_auth_tag = COALESCE(EXCLUDED.refresh_token_auth_tag, oauth_credentials.refresh_token_auth_tag),
           refresh_token_key_version = COALESCE(EXCLUDED.refresh_token_key_version, oauth_credentials.refresh_token_key_version),
           scopes = EXCLUDED.scopes, expires_at = EXCLUDED.expires_at, updated_at = now()`,
        [
          account.id,
          Buffer.from(access.ciphertext, 'base64'), Buffer.from(access.iv, 'hex'), Buffer.from(access.authTag, 'hex'), access.keyVersion,
          refresh ? Buffer.from(refresh.ciphertext, 'base64') : null,
          refresh ? Buffer.from(refresh.iv, 'hex') : null,
          refresh ? Buffer.from(refresh.authTag, 'hex') : null,
          refresh?.keyVersion ?? null,
          scopes,
          tokens.expires_in ?? 3600,
        ],
      );
      await client.query(
        `INSERT INTO audit_logs (user_id, action, provider, metadata)
         VALUES ($1, 'connect_account', 'youtube', jsonb_build_object('accountId', $2))`,
        [userId, account.id],
      );
      await client.query('COMMIT');
      return account.id;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  private async syncChannel(accountId: string, channel: GoogleChannel, accessToken: string): Promise<void> {
    const stats = channel.statistics ?? {};
    const uploads = channel.contentDetails?.relatedPlaylists?.uploads;
    await this.pool.query(
      `INSERT INTO account_snapshots (social_account_id, subscribers_count, total_posts_count, total_views_count)
       VALUES ($1, $2, $3, $4)`,
      [accountId, nullableBigint(stats.subscriberCount), nullableBigint(stats.videoCount), nullableBigint(stats.viewCount)],
    );
    if (uploads) {
      try {
        const playlistUrl = new URL(`${YOUTUBE_API}/playlistItems`);
        playlistUrl.searchParams.set('part', 'snippet,contentDetails');
        playlistUrl.searchParams.set('playlistId', uploads);
        playlistUrl.searchParams.set('maxResults', '5');
        const playlistResponse = await fetch(playlistUrl, {
          headers: { authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(10_000),
        });
        if (playlistResponse.ok) {
          const playlist = await playlistResponse.json() as PlaylistItemsResponse;
          const ids = (playlist.items ?? []).map((item) => item.contentDetails?.videoId).filter((id): id is string => Boolean(id));
          if (ids.length) await this.saveRecentVideos(accountId, ids, accessToken);
        }
      } catch {
        // Keep the connection and account snapshot if the optional recent-video sync fails.
      }
    }
    await this.pool.query(`UPDATE social_accounts SET last_synced_at = now(), status = 'active', updated_at = now() WHERE id = $1`, [accountId]);
  }

  private async saveRecentVideos(accountId: string, ids: string[], accessToken: string): Promise<void> {
    const url = new URL(`${YOUTUBE_API}/videos`);
    url.searchParams.set('part', 'snippet,statistics,contentDetails');
    url.searchParams.set('id', ids.join(','));
    const response = await fetch(url, {
      headers: { authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return;
    const payload = await response.json() as YouTubeVideosResponse;
    for (const video of payload.items ?? []) {
      await this.pool.query(
        `INSERT INTO recent_posts (
           social_account_id, provider_post_id, title_or_caption, media_type, provider_media_type,
           permalink, thumbnail_url, views_count, likes_count, comments_count, published_at, synced_at
         ) VALUES ($1,$2,$3,'video','video',$4,$5,$6,$7,$8,$9,now())
         ON CONFLICT (social_account_id, provider_post_id) DO UPDATE SET
           title_or_caption = EXCLUDED.title_or_caption,
           thumbnail_url = EXCLUDED.thumbnail_url,
           views_count = EXCLUDED.views_count,
           likes_count = EXCLUDED.likes_count,
           comments_count = EXCLUDED.comments_count,
           published_at = EXCLUDED.published_at,
           synced_at = now()`,
        [
          accountId,
          video.id,
          video.snippet?.title ?? null,
          `https://www.youtube.com/watch?v=${encodeURIComponent(video.id)}`,
          video.snippet?.thumbnails?.medium?.url ?? video.snippet?.thumbnails?.default?.url ?? null,
          nullableBigint(video.statistics?.viewCount),
          nullableBigint(video.statistics?.likeCount),
          nullableBigint(video.statistics?.commentCount),
          video.snippet?.publishedAt ?? null,
        ],
      );
    }
    await this.pool.query(
      `DELETE FROM recent_posts WHERE social_account_id = $1 AND id NOT IN
       (SELECT id FROM recent_posts WHERE social_account_id = $1 ORDER BY published_at DESC NULLS LAST LIMIT 5)`,
      [accountId],
    );
  }
}

function nullableBigint(value: string | undefined): string | null {
  if (value === undefined || !/^\d+$/.test(value)) return null;
  return value;
}
