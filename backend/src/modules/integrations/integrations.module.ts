import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { IntegrationsController } from './integrations.controller';
import { GoogleYouTubeService } from './google-youtube.service';

@Module({
  imports: [AuthModule],
  controllers: [IntegrationsController],
  providers: [GoogleYouTubeService],
})
export class IntegrationsModule {}
