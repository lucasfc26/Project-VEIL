import { Inject, Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  type OnGatewayConnection,
  type OnGatewayDisconnect,
  type OnGatewayInit,
} from '@nestjs/websockets';
import {
  moveCommandSchema,
  OUTDATED,
  PROTOCOL_VERSION,
  roomCreateSchema,
  roomJoinSchema,
  roomQuickSchema,
  roomResumeSchema,
  type Result,
  type RoomError,
  type RoomSession,
} from '@veil/shared';
import type { z } from 'zod';
import { DEFAULT_SETTINGS, type RoomSettings } from '@veil/game-config';
import { canWear } from '@veil/game-rules';
import { Accounts, type SeatOwner } from '../accounts/accounts.service.js';
import { readSessionToken } from '../accounts/session-cookie.js';
import { ENV, type Env } from '../config/env.js';
import { TermFilter } from '../moderation/term-filter.js';
import type { GameRoom } from '../rooms/game-room.js';
import type { Player } from '../rooms/player.js';
import { RoomRegistry } from '../rooms/room.registry.js';
import { ConnectionGuard } from './connection-guard.js';
import { channelOf, RoomPublisher, type GameServer, type GameSocket } from './room.publisher.js';

type SessionResult = Result<RoomSession>;
type Entrant = Pick<z.output<typeof roomCreateSchema>, 'name' | 'appearance'> & { readonly owner: SeatOwner | null };
const fail = (error: RoomError): SessionResult => ({ ok: false, error });

/** Fronteira de rede: limita frequência, valida formato e autoriza. As regras ficam em GameRoom. */
@WebSocketGateway()
export class GameGateway implements OnGatewayInit<GameServer>, OnGatewayConnection<GameSocket>, OnGatewayDisconnect<GameSocket> {
  private readonly logger = new Logger(GameGateway.name);

  constructor(
    @Inject(RoomRegistry) private readonly rooms: RoomRegistry,
    @Inject(RoomPublisher) private readonly publisher: RoomPublisher,
    @Inject(ConnectionGuard) private readonly guard: ConnectionGuard,
    @Inject(Accounts) private readonly accounts: Accounts,
    @Inject(TermFilter) private readonly terms: TermFilter,
    @Inject(ENV) private readonly env: Env,
  ) {}

  afterInit(server: GameServer): void {
    this.publisher.attach(server);
    server.use((socket, next) => next(socket.handshake.auth.protocol === PROTOCOL_VERSION ? undefined : new Error(OUTDATED)));
  }

  /** Movimento é o grosso do tráfego: vai direto ao socket, sem o custo do encaminhamento do Nest por mensagem. */
  handleConnection(socket: GameSocket): void {
    socket.on('player:move', (payload: unknown) => this.move(socket, payload));
  }

  handleDisconnect(socket: GameSocket): void {
    const { seat } = socket.data;
    const room = seat && this.rooms.find(seat.code);
    if (!seat || !room?.disconnect(seat.playerId, socket.id, Date.now())) return;
    this.logger.log(`Sala ${room.code}: jogador ${seat.playerId} desconectou, vaga reservada`);
    this.publisher.roster(room);
  }

  @SubscribeMessage('room:create')
  async create(@ConnectedSocket() socket: GameSocket, @MessageBody() payload: unknown): Promise<SessionResult> {
    const request = this.admit(socket, roomCreateSchema, payload);
    if (!request.ok) return request;
    return this.asEntrant(socket, request.data, (entrant) => {
      return this.enterNew(socket, entrant, DEFAULT_SETTINGS);
    });
  }

  /** JOGAR: a sala aberta mais cheia ou, na falta de uma, outra nova. */
  @SubscribeMessage('room:quick')
  async quick(@ConnectedSocket() socket: GameSocket, @MessageBody() payload: unknown): Promise<SessionResult> {
    const request = this.admit(socket, roomQuickSchema, payload);
    if (!request.ok) return request;
    return this.asEntrant(socket, request.data, (entrant) => {
      const room = this.rooms.findOpen(entrant.name);
      return room ? this.enter(socket, room, entrant) : this.enterNew(socket, entrant, { ...DEFAULT_SETTINGS, open: true });
    });
  }

  @SubscribeMessage('room:join')
  async join(@ConnectedSocket() socket: GameSocket, @MessageBody() payload: unknown): Promise<SessionResult> {
    const request = this.admit(socket, roomJoinSchema, payload);
    if (!request.ok) return request;
    return this.asEntrant(socket, request.data, (entrant) => {
      const room = this.rooms.find(request.data.code);
      return room ? this.enter(socket, room, entrant) : fail('ROOM_NOT_FOUND');
    });
  }

  @SubscribeMessage('room:resume')
  async resume(@ConnectedSocket() socket: GameSocket, @MessageBody() payload: unknown): Promise<SessionResult> {
    const request = this.admit(socket, roomResumeSchema, payload);
    if (!request.ok) return request;
    const room = this.rooms.find(request.data.code);
    const resumed = room?.resume(request.data.sessionToken, socket.id);
    // Mesma resposta para sala inexistente e token errado: não confirma nada a quem tenta adivinhar.
    if (!room || !resumed) return fail('SESSION_EXPIRED');
    if (resumed.replaced) this.publisher.replaceSession(resumed.replaced);
    this.logger.log(`Sala ${room.code}: jogador ${resumed.player.id} retomou a sessão`);
    return this.seat(socket, room, resumed.player);
  }

  @SubscribeMessage('room:leave')
  async leave(@ConnectedSocket() socket: GameSocket): Promise<void> {
    const { seat } = socket.data;
    if (!seat) return;
    delete socket.data.seat;
    await socket.leave(channelOf(seat.code));
    const room = this.rooms.find(seat.code);
    if (!room?.leave(seat.playerId)) return;
    this.logger.log(`Sala ${room.code}: jogador ${seat.playerId} saiu`);
    this.publisher.roster(room);
    this.rooms.removeIfEmpty(room);
  }

  private move(socket: GameSocket, payload: unknown): void {
    if (!this.guard.allow(socket, 'move')) return;
    const command = moveCommandSchema.safeParse(payload);
    const { seat } = socket.data;
    if (command.success && seat) this.rooms.find(seat.code)?.enqueue(seat.playerId, command.data);
  }

  @SubscribeMessage('net:ping')
  ping(@ConnectedSocket() socket: GameSocket): true | undefined {
    return this.guard.allow(socket, 'ping') ? true : undefined;
  }

  /** Verificações comuns a toda entrada em sala. */
  private admit<S extends z.ZodType>(socket: GameSocket, schema: S, payload: unknown): Result<z.output<S>> {
    if (!this.guard.allow(socket, 'room')) return { ok: false, error: 'RATE_LIMITED' };
    if (socket.data.seat) return { ok: false, error: 'ALREADY_IN_ROOM' };
    const parsed = schema.safeParse(payload);
    return parsed.success ? { ok: true, data: parsed.data } : { ok: false, error: 'INVALID_PAYLOAD' };
  }

  /** Descobre quem está entrando e o que pode vestir. O nome de uma conta vem sempre do banco. */
  private async asEntrant(
    socket: GameSocket,
    { account, name, appearance }: z.output<typeof roomCreateSchema>,
    proceed: (entrant: Entrant) => SessionResult | Promise<SessionResult>,
  ): Promise<SessionResult> {
    // Quem já tem vaga ainda pode retomá-la; gente nova, só depois do reinício.
    if (this.rooms.isSuspended) return fail('SERVER_RESTARTING');
    let owner: SeatOwner | null = null;
    if (account) {
      try {
        owner = await this.accounts.seatOwner(readSessionToken(socket.handshake.headers.cookie, this.env.COOKIE_SECURE));
      } catch (error) {
        this.logger.error('Não foi possível consultar uma conta', error instanceof Error ? error.stack : String(error));
        return fail('ACCOUNT_UNAVAILABLE');
      }
      if (!owner) return fail('SIGN_IN_REQUIRED');
      // Durante a consulta a mesma conexão pode ter entrado em outra sala, ou caído.
      if (socket.data.seat) return fail('ALREADY_IN_ROOM');
      if (!socket.connected) return fail('SESSION_EXPIRED');
    } else if (this.terms.isOffensive(name)) return fail('NAME_NOT_ALLOWED');
    if (!canWear(appearance, owner?.owned ?? new Set())) return fail('ITEM_LOCKED');
    return proceed({ name: owner?.name ?? name, appearance, owner });
  }

  private async enterNew(socket: GameSocket, entrant: Entrant, settings: RoomSettings): Promise<SessionResult> {
    if (!this.guard.allowNewRoom(socket)) return fail('RATE_LIMITED');
    const room = this.rooms.create(settings);
    return typeof room === 'string' ? fail(room) : this.enter(socket, room, entrant);
  }

  private async enter(socket: GameSocket, room: GameRoom, { name, appearance, owner }: Entrant): Promise<SessionResult> {
    const resumed = owner && room.reclaim(owner, socket.id);
    if (resumed) {
      if (resumed.replaced) this.publisher.replaceSession(resumed.replaced);
      return this.seat(socket, room, resumed.player);
    }
    const player = room.join(name, appearance, socket.id, owner);
    if (typeof player === 'string') {
      this.rooms.removeIfEmpty(room);
      return fail(player);
    }
    this.logger.log(`Sala ${room.code}: jogador ${player.id} entrou`);
    return this.seat(socket, room, player);
  }

  private async seat(socket: GameSocket, room: GameRoom, player: Player): Promise<SessionResult> {
    socket.data.seat = { code: room.code, playerId: player.id };
    await socket.join(channelOf(room.code));
    this.publisher.roster(room);
    return { ok: true, data: room.sessionFor(player) };
  }
}
