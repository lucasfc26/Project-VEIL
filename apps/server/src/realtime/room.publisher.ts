import { Injectable } from '@nestjs/common';
import type { ChatMessage, ClientToServerEvents, EmoteNotice, MatchReward, PlayerId, ServerToClientEvents } from '@veil/shared';
import type { Server, Socket } from 'socket.io';
import type { GameRoom } from '../rooms/game-room.js';
import type { Player } from '../rooms/player.js';
import type { RoomWorld } from '../world/room-world.js';

export interface SocketSession {
  /** Sala e jogador desta conexão, definidos pelo servidor após a entrada. */
  seat?: { code: string; playerId: PlayerId };
}
type NoEvents = Record<string, never>;
export type GameServer = Server<ClientToServerEvents, ServerToClientEvents, NoEvents, SocketSession>;
export type GameSocket = Socket<ClientToServerEvents, ServerToClientEvents, NoEvents, SocketSession>;

/** Único ponto que envia estado de sala aos clientes: tudo que sai passa pelas projeções públicas. */
@Injectable()
export class RoomPublisher {
  private server: GameServer | null = null;

  attach(server: GameServer): void {
    this.server = server;
  }

  roster(room: GameRoom): void {
    this.server?.to(channelOf(room.code)).emit('room:roster', room.roster());
  }

  /**
   * Cada um recebe só quem está no próprio mapa: quem ficou na base não sabe o que a equipe faz na operação.
   * Uma mensagem só por mapa, codificada uma vez para todos os destinatários.
   * `volatile`: um snapshot atrasado perde o valor, então é descartado se a conexão ainda estiver enviando algo.
   */
  snapshot(room: GameRoom): void {
    for (const world of room.areas.all()) {
      const readers = Array.from(room.connections(room.areas.in(world)), ({ connectionId }) => connectionId);
      // Sem destinatário nenhum, `to([])` enviaria a todo o servidor.
      if (readers.length > 0) this.server?.to(readers).volatile.emit('world:snapshot', { tick: room.tick, players: room.snapshots(world) });
    }
  }

  /** Avisa quem mudou de mapa, com tudo o que há para mostrar lá. */
  enter(room: GameRoom, travelers: readonly PlayerId[]): void {
    for (const { id, connectionId } of room.connections()) {
      const entry = travelers.includes(id) ? room.entryFor(id) : null;
      if (entry) this.server?.to(connectionId).emit('world:enter', entry);
    }
  }

  /** Cada jogador recebe a própria projeção, todas no mesmo instante. */
  game(room: GameRoom): void {
    for (const { id, connectionId } of room.connections()) this.server?.to(connectionId).emit('game:state', room.game.viewFor(id));
  }

  objects(room: GameRoom, world: RoomWorld): void {
    for (const { connectionId } of room.connections(room.areas.in(world))) this.server?.to(connectionId).emit('world:objects', world.state());
  }

  environment(room: GameRoom, world: RoomWorld, now: number): void {
    for (const { connectionId } of room.connections(room.areas.in(world))) this.server?.to(connectionId).emit('world:event', world.environment.state(now));
  }

  emote(room: GameRoom, notice: EmoteNotice): void {
    for (const { connectionId } of room.companions(notice.playerId)) this.server?.to(connectionId).emit('player:emote', notice);
  }

  /** Conexão por conexão, nunca pelo canal da sala: quem não pode ouvir não recebe nem o aviso. */
  chat(room: GameRoom, message: ChatMessage, readers: readonly PlayerId[]): void {
    for (const { id, connectionId } of room.connections()) if (readers.includes(id)) this.server?.to(connectionId).emit('chat:message', message);
  }

  /** Só para a própria conta. */
  reward({ connectionId }: Pick<Player, 'connectionId'>, { matchId, xpGained, xp, achievements, items }: MatchReward): void {
    if (connectionId) this.server?.to(connectionId).emit('match:reward', { matchId, xpGained, xp, achievements, items });
  }

  /** Tira a conexão da sala sem derrubá-la: a pessoa pode entrar em outra. */
  remove(room: GameRoom, connectionId: string): void {
    const socket = this.server?.sockets.sockets.get(connectionId);
    if (!socket) return;
    delete socket.data.seat;
    void socket.leave(channelOf(room.code));
    socket.emit('room:removed');
  }

  restarting(): void {
    this.server?.emit('server:restarting');
  }

  replaceSession(connectionId: string): void {
    this.server?.to(connectionId).emit('session:replaced');
    this.server?.in(connectionId).disconnectSockets(true);
  }
}

export const channelOf = (code: string): string => `room:${code}`;
