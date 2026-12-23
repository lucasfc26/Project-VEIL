import { Inject, Logger } from '@nestjs/common';
import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway } from '@nestjs/websockets';
import {
  gameReadySchema,
  missionActionSchema,
  missionSolveSchema,
  roomConfigureSchema,
  roomReadySchema,
  teamProposeSchema,
  voteCastSchema,
  type MatchError,
  type MatchReply,
  type PlayerId,
} from '@veil/shared';
import { z } from 'zod';
import type { GameRoom } from '../rooms/game-room.js';
import { RoomRegistry } from '../rooms/room.registry.js';
import { ConnectionGuard } from './connection-guard.js';
import type { GameSocket } from './room.publisher.js';

const fail = (error: MatchError): MatchReply => ({ ok: false, error });

/**
 * Comandos de partida. A resposta só diz se o comando foi aceito: o novo estado sai pelo
 * `RoomLoop`, para todos ao mesmo tempo.
 */
@WebSocketGateway()
export class MatchGateway {
  private readonly logger = new Logger(MatchGateway.name);

  constructor(
    @Inject(RoomRegistry) private readonly rooms: RoomRegistry,
    @Inject(ConnectionGuard) private readonly guard: ConnectionGuard,
  ) {}

  @SubscribeMessage('room:ready')
  roomReady(@ConnectedSocket() socket: GameSocket, @MessageBody() payload: unknown): MatchReply {
    return this.run(socket, roomReadySchema, payload, ({ game }, player, { ready }) => game.setReady(player, ready));
  }

  @SubscribeMessage('room:configure')
  configure(@ConnectedSocket() socket: GameSocket, @MessageBody() payload: unknown): MatchReply {
    return this.run(socket, roomConfigureSchema, payload, ({ game }, player, settings) => game.configure(player, settings));
  }

  @SubscribeMessage('room:start')
  start(@ConnectedSocket() socket: GameSocket): MatchReply {
    return this.run(socket, z.unknown(), undefined, ({ game }, player) => game.start(player, Date.now()));
  }

  @SubscribeMessage('game:ready')
  gameReady(@ConnectedSocket() socket: GameSocket, @MessageBody() payload: unknown): MatchReply {
    return this.run(socket, gameReadySchema, payload, ({ game }, player, { step }) => game.play((match) => match.markReady(player, step)));
  }

  @SubscribeMessage('team:propose')
  propose(@ConnectedSocket() socket: GameSocket, @MessageBody() payload: unknown): MatchReply {
    return this.run(socket, teamProposeSchema, payload, ({ game }, player, { step, members, confirm }) =>
      game.play((match) => match.propose(player, step, members, confirm)),
    );
  }

  @SubscribeMessage('vote:cast')
  vote(@ConnectedSocket() socket: GameSocket, @MessageBody() payload: unknown): MatchReply {
    return this.run(socket, voteCastSchema, payload, ({ game }, player, { step, approve }) =>
      game.play((match) => match.castVote(player, step, approve)),
    );
  }

  @SubscribeMessage('mission:action')
  act(@ConnectedSocket() socket: GameSocket, @MessageBody() payload: unknown): MatchReply {
    return this.run(socket, missionActionSchema, payload, (room, player, choice) =>
      room.act(player, choice.step, choice.action, choice.action === 'sabotage' ? choice.method : 0),
    );
  }

  @SubscribeMessage('mission:solve')
  solve(@ConnectedSocket() socket: GameSocket, @MessageBody() payload: unknown): MatchReply {
    return this.run(socket, missionSolveSchema, payload, (room, player, { step, taskId, answer }) => room.solve(player, step, taskId, answer));
  }

  private run<S extends z.ZodType>(
    socket: GameSocket,
    schema: S,
    payload: unknown,
    command: (room: GameRoom, player: PlayerId, data: z.output<S>) => MatchError | null,
  ): MatchReply {
    if (!this.guard.allow(socket, 'match')) return fail('RATE_LIMITED');
    const request = schema.safeParse(payload);
    if (!request.success) return fail('INVALID_PAYLOAD');
    const { seat } = socket.data;
    const room = seat && this.rooms.find(seat.code);
    if (!seat || !room) return fail('NOT_IN_ROOM');

    room.touch(seat.playerId, Date.now());
    const error = command(room, seat.playerId, request.data);
    // O cliente oficial não oferece ações proibidas; insistência aqui é sinal de cliente adulterado.
    if (error === 'NOT_ALLOWED') this.logger.warn(`Sala ${seat.code}: ação não permitida do jogador ${seat.playerId} recusada`);
    return error ? fail(error) : { ok: true };
  }
}
