import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { Pool } from 'pg';
import { PG_POOL } from '../../common/database/pg.module';

const PROVIDERS = new Set(['youtube', 'instagram']);

@Injectable()
export class DashboardService {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async summary(userId: string) {
    const result = await this.pool.query(
      `SELECT sa.id, sa.provider, sa.display_name AS "displayName",
              sa.username, sa.avatar_url AS "avatarUrl", sa.status,
              sa.last_synced_at AS "lastSyncedAt",
              snap.subscribers_count AS "subscribersCount",
              snap.followers_count AS "followersCount",
              snap.total_posts_count AS "totalPostsCount",
              snap.total_views_count AS "totalViewsCount",
              snap.captured_at AS "capturedAt"
       FROM social_accounts sa
       LEFT JOIN LATERAL (
         SELECT subscribers_count, followers_count, total_posts_count, total_views_count, captured_at
         FROM account_snapshots
         WHERE social_account_id = sa.id
         ORDER BY captured_at DESC
         LIMIT 1
       ) snap ON true
       WHERE sa.user_id = $1
       ORDER BY sa.created_at DESC`,
      [userId],
    );

    return {
      accounts: result.rows.map((row) => {
        const capturedAt = row.capturedAt ?? null;
        const metric = (value: string | number | null) => ({ value: value === null ? null : Number(value), capturedAt });
        return {
          id: row.id,
          provider: row.provider,
          displayName: row.displayName,
          username: row.username,
          avatarUrl: row.avatarUrl,
          status: row.status,
          lastSyncedAt: row.lastSyncedAt,
          metrics: {
            subscribers: row.provider === 'youtube' ? metric(row.subscribersCount) : undefined,
            followers: row.provider === 'instagram' ? metric(row.followersCount) : undefined,
            totalPosts: metric(row.totalPostsCount),
            totalViews: row.provider === 'youtube' ? metric(row.totalViewsCount) : undefined,
          },
        };
      }),
      generatedAt: new Date().toISOString(),
    };
  }

  async recentPosts(userId: string, providerInput?: string, limitInput?: string) {
    const provider = providerInput ?? 'all';
    if (provider !== 'all' && !PROVIDERS.has(provider)) throw new BadRequestException('Unsupported provider');
    const limit = limitInput === undefined ? 10 : Number(limitInput);
    if (!Number.isInteger(limit) || limit < 1 || limit > 10) {
      throw new BadRequestException('limit must be an integer between 1 and 10');
    }
    const result = await this.pool.query(
      `SELECT rp.id, sa.provider, sa.display_name AS "accountName",
              rp.provider_post_id AS "providerPostId", rp.title_or_caption AS title,
              rp.media_type AS "mediaType", rp.permalink, rp.thumbnail_url AS "thumbnailUrl",
              rp.views_count AS views, rp.likes_count AS likes, rp.comments_count AS comments,
              rp.published_at AS "publishedAt", rp.synced_at AS "syncedAt"
       FROM recent_posts rp
       JOIN social_accounts sa ON sa.id = rp.social_account_id
       WHERE sa.user_id = $1 AND ($2 = 'all' OR sa.provider::text = $2)
       ORDER BY rp.published_at DESC NULLS LAST, rp.synced_at DESC
       LIMIT $3`,
      [userId, provider, limit],
    );
    return { posts: result.rows };
  }
}
