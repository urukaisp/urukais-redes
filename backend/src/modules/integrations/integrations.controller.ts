import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Response } from 'express';
import { AuthenticatedRequest, JwtAuthGuard } from '../auth/jwt-auth.guard';
import { GoogleYouTubeService } from './google-youtube.service';

@Controller('integrations')
export class IntegrationsController {
  constructor(
    private readonly youtube: GoogleYouTubeService,
    private readonly config: ConfigService,
  ) {}

  @Get(':provider/connect')
  @UseGuards(JwtAuthGuard)
  async connect(
    @Param('provider') provider: string,
    @Req() request: AuthenticatedRequest,
    @Res() response: Response,
  ): Promise<void> {
    if (provider !== 'youtube') throw new BadRequestException('This provider is not available yet');
    const url = await this.youtube.createAuthorizationUrl(request.user.id);
    response.redirect(302, url);
  }

  @Get(':provider/callback')
  async callback(
    @Param('provider') provider: string,
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Query('error') providerError: string | undefined,
    @Res() response: Response,
  ): Promise<void> {
    if (provider !== 'youtube') throw new BadRequestException('This provider is not available yet');
    const result = await this.youtube.handleCallback(code, state, providerError);
    const appBaseUrl = this.config.get<string>('APP_BASE_URL') ?? 'http://localhost:3000';
    const destination = new URL('/', appBaseUrl);
    destination.searchParams.set('connection', 'youtube_connected');
    destination.searchParams.set('accountId', result.accountId);
    response.redirect(302, destination.toString());
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  async list(@Req() request: AuthenticatedRequest) {
    return this.youtube.listConnections(request.user.id);
  }

  @Delete(':accountId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard)
  async disconnect(@Param('accountId') accountId: string, @Req() request: AuthenticatedRequest): Promise<void> {
    await this.youtube.disconnect(request.user.id, accountId);
  }
}
