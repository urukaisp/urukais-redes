import { Global, Inject, Module, OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pool } from 'pg';

export const PG_POOL = Symbol('PG_POOL');

@Global()
@Module({
  providers: [
    {
      provide: PG_POOL,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const host = config.get<string>('DB_HOST');
        const password = config.get<string>('POSTGRES_PASSWORD');
        if (!host || !password) {
          throw new Error('DB_HOST and POSTGRES_PASSWORD are required');
        }
        return new Pool({
          host,
          port: Number(config.get('DB_PORT') ?? 5432),
          database: config.get<string>('POSTGRES_DB') ?? 'urukais',
          user: config.get<string>('POSTGRES_USER') ?? 'urukais',
          password,
          max: Number(config.get('PG_POOL_MAX') ?? 10),
          connectionTimeoutMillis: 5_000,
          idleTimeoutMillis: 30_000,
          application_name: 'urukais-redes-api',
          ssl: config.get<string>('PG_SSL') === 'true' ? { rejectUnauthorized: true } : undefined,
        });
      },
    },
  ],
  exports: [PG_POOL],
})
export class PgModule implements OnApplicationShutdown {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
  }
}
