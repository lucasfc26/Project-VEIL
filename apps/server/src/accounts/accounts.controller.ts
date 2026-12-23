import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import {
  accountDeleteSchema,
  loginSchema,
  matchPageSchema,
  passwordChangeSchema,
  profileUpdateSchema,
  registerSchema,
  type Account,
  type MatchDetail,
  type MatchPage,
  type PlayerStats,
  type SessionInfo,
} from '@veil/shared';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { z } from 'zod';
import { ENV, type Env } from '../config/env.js';
import { Accounts } from './accounts.service.js';
import { AccountFailure } from './failure.js';
import { History } from './history.service.js';
import { AccountRequestGuard, AuthLimits } from './request-guard.js';
import { readSessionToken, sessionCookie } from './session-cookie.js';
import { Sessions } from './sessions.js';

/** Contas e perfil do próprio jogador. Não há rota que devolva dados de outra pessoa. */
@Controller('api')
@UseGuards(AccountRequestGuard)
export class AccountsController {
  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(Accounts) private readonly accounts: Accounts,
    @Inject(Sessions) private readonly sessions: Sessions,
    @Inject(History) private readonly history: History,
    @Inject(AuthLimits) private readonly limits: AuthLimits,
  ) {}

  @Get('session')
  async session(@Req() request: IncomingMessage, @Res({ passthrough: true }) response: ServerResponse): Promise<SessionInfo> {
    if (!this.accounts.enabled) return { accounts: false, account: null };
    const token = this.tokenOf(request);
    const userId = token && (await this.sessions.userOf(token));
    if (!userId) {
      if (token) this.remember(response, null);
      return { accounts: true, account: null };
    }
    if (await this.sessions.renew(token)) this.remember(response, token);
    return { accounts: true, account: await this.accounts.account(userId) };
  }

  @Post('auth/register')
  async register(@Body() body: unknown, @Res({ passthrough: true }) response: ServerResponse): Promise<Account> {
    return this.signIn(response, await this.accounts.register(parse(registerSchema, body)));
  }

  @Post('auth/login')
  @HttpCode(200)
  async login(@Body() body: unknown, @Res({ passthrough: true }) response: ServerResponse): Promise<Account> {
    const credentials = parse(loginSchema, body);
    this.limits.checkAccount(credentials.email);
    return this.signIn(response, await this.accounts.login(credentials));
  }

  @Post('auth/logout')
  @HttpCode(204)
  async logout(@Req() request: IncomingMessage, @Res({ passthrough: true }) response: ServerResponse): Promise<void> {
    const token = this.tokenOf(request);
    this.remember(response, null);
    if (token) await this.sessions.close(token);
  }

  @Patch('me')
  async update(@Req() request: IncomingMessage, @Body() body: unknown): Promise<Account> {
    return this.accounts.update(await this.userOf(request), parse(profileUpdateSchema, body));
  }

  @Post('me/password')
  @HttpCode(204)
  async changePassword(@Req() request: IncomingMessage, @Body() body: unknown): Promise<void> {
    const userId = await this.userOf(request);
    this.limits.checkAccount(userId);
    await this.accounts.changePassword(userId, this.tokenOf(request)!, parse(passwordChangeSchema, body));
  }

  @Delete('me')
  @HttpCode(204)
  async remove(@Req() request: IncomingMessage, @Body() body: unknown, @Res({ passthrough: true }) response: ServerResponse): Promise<void> {
    const userId = await this.userOf(request);
    this.limits.checkAccount(userId);
    await this.accounts.remove(userId, parse(accountDeleteSchema, body).password);
    this.remember(response, null);
  }

  @Get('me/stats')
  async stats(@Req() request: IncomingMessage): Promise<PlayerStats> {
    return this.history.stats(await this.userOf(request));
  }

  @Get('me/matches')
  async matches(@Req() request: IncomingMessage, @Query() query: unknown): Promise<MatchPage> {
    return this.history.page(await this.userOf(request), parse(matchPageSchema, query).before);
  }

  @Get('me/matches/:id')
  async match(@Req() request: IncomingMessage, @Param('id') id: unknown): Promise<MatchDetail> {
    return this.history.match(await this.userOf(request), parse(z.uuid(), id));
  }

  private tokenOf(request: IncomingMessage): string | null {
    return readSessionToken(request.headers.cookie, this.env.COOKIE_SECURE);
  }

  private userOf(request: IncomingMessage): Promise<string> {
    return this.accounts.require(this.tokenOf(request));
  }

  private remember(response: ServerResponse, token: string | null): void {
    response.setHeader('Set-Cookie', sessionCookie(token, this.env.COOKIE_SECURE));
  }

  private async signIn(response: ServerResponse, token: string): Promise<Account> {
    const account = await this.accounts.account(await this.accounts.require(token));
    this.remember(response, token);
    return account;
  }
}

function parse<S extends z.ZodType>(schema: S, payload: unknown): z.output<S> {
  const parsed = schema.safeParse(payload);
  if (!parsed.success) throw new AccountFailure('INVALID_PAYLOAD');
  return parsed.data;
}
