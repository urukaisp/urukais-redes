import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { AuthenticatedRequest, JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DashboardService } from './dashboard.service';

@Controller('dashboard')
@UseGuards(JwtAuthGuard)
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get('summary')
  summary(@Req() request: AuthenticatedRequest) {
    return this.dashboard.summary(request.user.id);
  }

  @Get('posts')
  posts(
    @Req() request: AuthenticatedRequest,
    @Query('provider') provider?: string,
    @Query('limit') limit?: string,
  ) {
    return this.dashboard.recentPosts(request.user.id, provider, limit);
  }
}
