import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CryptoModule } from './common/crypto/crypto.module';
import { PgModule } from './common/database/pg.module';
import { RedisModule } from './common/database/redis.module';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { HealthModule } from './modules/health/health.module';
import { IntegrationsModule } from './modules/integrations/integrations.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PgModule,
    RedisModule,
    CryptoModule,
    HealthModule,
    AuthModule,
    IntegrationsModule,
    DashboardModule,
    AuditModule,
  ],
})
export class AppModule {}
