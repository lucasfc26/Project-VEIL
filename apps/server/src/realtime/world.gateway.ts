import { Inject, Logger } from '@nestjs/common';
import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway } from '@nestjs/websockets';
import { chatMessageSchema, emoteSchema, interactSchema, playerReportSchema, type PlayerId, type WorldError, type WorldReply } from '@veil/shared';
import type { z } from 'zod';
import { ReportDesk } from '../moderation/report-desk.js';
import { TermFilter } from '../moderation/term-filter.js';
import type { GameRoom } from '../rooms/game-room.js';
import { RoomRegistry } from '../rooms/room.registry.js';
import { ConnectionGuard } from './connection-guard.js';
import type { LIMITS } from './rate-limiter.js';
import { RoomPublisher, type GameSocket } from './room.publisher.js';

const fail = (error: WorldError): WorldReply => ({ ok: false, error });

/** Convivência na base: objetos, emotes e conversa. */
@WebSocketGateway()
export class WorldGateway {
  private readonly logger = new Logger(WorldGateway.name);

  constructor(
    @Inject(RoomRegistry) private readonly rooms: RoomRegistry,
    @Inject(RoomPublisher) private readonly publisher: RoomPublisher,
    @Inject(ConnectionGuard) private readonly guard: ConnectionGuard,
    @Inject(TermFilter) private readonly terms: TermFilter,
    @Inject(ReportDesk) private readonly reports: ReportDesk,
  ) {}

  @SubscribeMessage('player:interact')
  interact(@ConnectedSocket() socket: GameSocket, @MessageBody() payload: unknown): Promise<WorldReply> {
    return this.run(socket, 'interact', interactSchema, payload, (room, player, { objectId }) => room.interact(player, objectId, Date.now()));
  }

  @SubscribeMessage('player:emote')
  emote(@ConnectedSocket() socket: GameSocket, @MessageBody() payload: unknown): Promise<WorldReply> {
    return this.run(socket, 'emote', emoteSchema, payload, (room, player, { emote }) => {
      const error = room.emote(player, emote, Date.now());
      if (!error) this.publisher.emote(room, { playerId: player, emote });
      return error;
    });
  }

  @SubscribeMessage('chat:message')
  chat(@ConnectedSocket() socket: GameSocket, @MessageBody() payload: unknown): Promise<WorldReply> {
    return this.run(socket, 'chat', chatMessageSchema, payload, (room, player, { channel, text }) => {
      const said = room.say(player, channel, this.terms.mask(text), Date.now());
      if (typeof said === 'string') {
        // O cliente oficial não oferece o canal secreto à Resistência.
        if (channel === 'secret') this.logger.warn(`Sala ${room.code}: canal secreto recusado ao jogador ${player}`);
        return said;
      }
      this.publisher.chat(room, said.message, said.readers);
      return null;
    });
  }

  @SubscribeMessage('player:report')
  report(@ConnectedSocket() socket: GameSocket, @MessageBody() payload: unknown): Promise<WorldReply> {
    return this.run(socket, 'report', playerReportSchema, payload, (room, player, { playerId, reason }) => this.reports.file(room, player, playerId, reason));
  }

  private async run<S extends z.ZodType>(
    socket: GameSocket,
    group: keyof typeof LIMITS,
    schema: S,
    payload: unknown,
    command: (room: GameRoom, player: PlayerId, data: z.output<S>) => WorldError | null | Promise<WorldError | null>,
  ): Promise<WorldReply> {
    if (!this.guard.allow(socket, group)) return fail('RATE_LIMITED');
    const request = schema.safeParse(payload);
    if (!request.success) return fail('INVALID_PAYLOAD');
    const { seat } = socket.data;
    const room = seat && this.rooms.find(seat.code);
    if (!seat || !room) return fail('NOT_IN_ROOM');
    room.touch(seat.playerId, Date.now());
    const error = await command(room, seat.playerId, request.data);
    return error ? fail(error) : { ok: true };
  }
}
