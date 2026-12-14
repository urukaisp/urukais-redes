import { Controller, Get, Inject, ServiceUnavailableException } from '@nestjs/common';
import { Pool } from 'pg';
import Redis from 'ioredis';
import { PG_POOL } from '../../common/database/pg.module';
import { REDIS_CLIENT } from '../../common/database/redis.module';

@Controller('health')
export class HealthController {
  constructor(
    @Inject(PG_POOL) private readonly pg: Pool,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  @Get()
  async check() {
    const [postgres, redis] = await Promise.all([
      this.checkPostgres(),
      this.checkRedis(),
    ]);
    const healthy = postgres && redis;
    const result = {
      status: healthy ? 'ok' : 'unavailable',
      checks: { postgres: postgres ? 'ok' : 'error', redis: redis ? 'ok' : 'error' },
      timestamp: new Date().toISOString(),
    };
    if (!healthy) throw new ServiceUnavailableException(result);
    return result;
  }

  private async checkPostgres(): Promise<boolean> {
    try {
      await this.pg.query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  }

  private async checkRedis(): Promise<boolean> {
    try {
      return (await this.redis.ping()) === 'PONG';
    } catch {
      return false;
    }
  }
}
