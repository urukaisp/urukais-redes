import { ConflictException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { createHash, randomBytes } from 'node:crypto';
import { Pool, PoolClient } from 'pg';
import { PG_POOL } from '../../common/database/pg.module';

const SESSION_TTL_DAYS = 30;
const ACCESS_TTL_SECONDS = 15 * 60;
const INVALID_LOGIN_MESSAGE = 'Invalid email or password';

type UserRow = { id: string; email: string; full_name: string | null; created_at: Date };
type SessionRow = { id: string; family_id: string; user_id: string; expires_at: Date; revoked_at: Date | null };

@Injectable()
export class AuthService {
  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    private readonly jwt: JwtService,
  ) {}

  async register(input: { email: string; password: string; fullName: string }) {
    const email = input.email.trim().toLowerCase();
    const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
    let result;
    try {
      result = await this.pool.query<UserRow>(
        `INSERT INTO users (email, password_hash, full_name)
         VALUES ($1, $2, $3)
         RETURNING id, email, full_name, created_at`,
        [email, passwordHash, input.fullName.trim()],
      );
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Email is already registered');
      throw error;
    }
    return this.startSession(result.rows[0]);
  }

  async login(emailInput: string, password: string) {
    const result = await this.pool.query<UserRow & { password_hash: string }>(
      `SELECT id, email, full_name, created_at, password_hash
       FROM users WHERE email = $1`,
      [emailInput.trim().toLowerCase()],
    );
    const user = result.rows[0];
    if (!user || !(await argon2.verify(user.password_hash, password).catch(() => false))) {
      throw new UnauthorizedException(INVALID_LOGIN_MESSAGE);
    }
    await this.pool.query(
      `INSERT INTO audit_logs (user_id, action, metadata) VALUES ($1, 'login', '{}'::jsonb)`,
      [user.id],
    );
    return this.startSession(user);
  }

  async refresh(rawRefreshToken: string | undefined) {
    if (!rawRefreshToken) throw new UnauthorizedException();
    const tokenHash = hashToken(rawRefreshToken);
    const client = await this.pool.connect();
    let nextSession: { user: UserRow; refreshToken: string } | undefined;
    let unauthorized = false;
    try {
      await client.query('BEGIN');
      const selected = await client.query<SessionRow & { email: string; full_name: string | null; created_at: Date }>(
        `SELECT s.id, s.family_id, s.user_id, s.expires_at, s.revoked_at,
                u.email, u.full_name, u.created_at
         FROM auth_sessions s JOIN users u ON u.id = s.user_id
         WHERE s.refresh_token_hash = $1
         FOR UPDATE OF s`,
        [tokenHash],
      );
      const session = selected.rows[0];
      if (!session) {
        unauthorized = true;
      } else if (session.revoked_at || new Date(session.expires_at).getTime() <= Date.now()) {
        if (session.revoked_at) {
          // Reuse of a rotated/revoked token invalidates every session in its family.
          await client.query(
            `UPDATE auth_sessions SET revoked_at = COALESCE(revoked_at, now())
             WHERE family_id = $1`,
            [session.family_id],
          );
        } else {
          await client.query(
            `UPDATE auth_sessions SET revoked_at = now() WHERE id = $1`,
            [session.id],
          );
        }
        unauthorized = true;
      } else {
        await client.query(
          `UPDATE auth_sessions SET revoked_at = now(), last_used_at = now() WHERE id = $1`,
          [session.id],
        );
        const refreshToken = randomBytes(32).toString('base64url');
        await this.insertSession(client, session.user_id, session.family_id, refreshToken);
        nextSession = {
          user: {
            id: session.user_id,
            email: session.email,
            full_name: session.full_name,
            created_at: session.created_at,
          },
          refreshToken,
        };
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
    if (unauthorized || !nextSession) throw new UnauthorizedException();
    return this.sessionResponse(nextSession.user, nextSession.refreshToken);
  }

  async logout(rawRefreshToken: string | undefined): Promise<void> {
    if (!rawRefreshToken) return;
    await this.pool.query(
      `UPDATE auth_sessions SET revoked_at = COALESCE(revoked_at, now()), last_used_at = now()
       WHERE refresh_token_hash = $1`,
      [hashToken(rawRefreshToken)],
    );
  }

  async profile(userId: string) {
    const result = await this.pool.query<UserRow>(
      `SELECT id, email, full_name, created_at FROM users WHERE id = $1`,
      [userId],
    );
    if (!result.rows[0]) throw new UnauthorizedException();
    return toPublicUser(result.rows[0]);
  }

  private async startSession(user: UserRow) {
    const refreshToken = randomBytes(32).toString('base64url');
    await this.pool.query(
      `INSERT INTO auth_sessions (user_id, refresh_token_hash, expires_at)
       VALUES ($1, $2, now() + ($3 * interval '1 day'))`,
      [user.id, hashToken(refreshToken), SESSION_TTL_DAYS],
    );
    return this.sessionResponse(user, refreshToken);
  }

  private async insertSession(client: PoolClient, userId: string, familyId: string, rawToken: string) {
    await client.query(
      `INSERT INTO auth_sessions (user_id, refresh_token_hash, family_id, expires_at)
       VALUES ($1, $2, $3, now() + ($4 * interval '1 day'))`,
      [userId, hashToken(rawToken), familyId, SESSION_TTL_DAYS],
    );
  }

  private async sessionResponse(user: UserRow, refreshToken: string) {
    const accessToken = await this.jwt.signAsync(
      { sub: user.id, email: user.email },
      { expiresIn: ACCESS_TTL_SECONDS },
    );
    return {
      user: toPublicUser(user),
      accessToken,
      refreshToken,
      accessTokenExpiresIn: ACCESS_TTL_SECONDS,
    };
  }
}

export function hashToken(token: string): Buffer {
  return createHash('sha256').update(token, 'utf8').digest();
}

function toPublicUser(user: UserRow) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.full_name,
    createdAt: user.created_at,
  };
}

function isUniqueViolation(error: unknown): error is { code: string } {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === '23505';
}
