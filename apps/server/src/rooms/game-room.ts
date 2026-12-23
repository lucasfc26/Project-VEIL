import { CHAT, CHAT_RANGES, DEFAULT_SETTINGS, EMOTE_DURATION_MS, EMOTES, LOBBY, ROOM, type Appearance, type ChatChannel, type Emote, type MatchPhase, type MissionAction, type RoomSettings } from '@veil/game-config';
import { canEmote, chatAudience, openChannels, type Answer } from '@veil/game-rules';
import type { ChatMessage, MatchError, MoveCommand, MovingPlayer, PlayerId, RoomSession, RosterEntry, WorldEntry, WorldError } from '@veil/shared';
import { randomUUID } from 'node:crypto';
import type { SeatOwner } from '../accounts/accounts.service.js';
import { RoomChat } from '../chat/room-chat.js';
import type { FinishedMatch } from '../match/match-record.js';
import { RoomGame, type Seats } from '../match/room-game.js';
import type { MapRepository } from '../world/map.repository.js';
import type { RoomWorld } from '../world/room-world.js';
import { Areas } from './areas.js';
import { Player } from './player.js';

export type JoinFailure = 'ROOM_FULL' | 'NAME_TAKEN' | 'MATCH_IN_PROGRESS';

/** Fases em que há gente circulando pela base sem uma reunião em curso. */
const ROAMING: ReadonlySet<MatchPhase> = new Set(['WAITING', 'EXPLORATION', 'MISSION']);

interface RoomStep {
  readonly rosterChanged: boolean;
  /** Conexões de quem perdeu a vaga por ficar parado na sala de espera. */
  readonly removed: readonly string[];
  /** Registro da partida, no passo em que ela termina. */
  readonly finishedMatch: FinishedMatch | null;
}

interface Resumed {
  readonly player: Player;
  /** Conexão anterior ainda aberta, a ser encerrada. */
  readonly replaced: string | null;
}

const NOTHING: ReadonlySet<string> = new Set();

/** Estado autoritativo de uma sala. Não conhece Socket.IO nem NestJS. */
export class GameRoom {
  /** Identidade permanente: o código volta a ser usado depois que a sala fecha. */
  readonly id = randomUUID();
  readonly createdAt = Date.now();
  private readonly players = new Map<PlayerId, Player>();
  private nextPlayerId = 1;
  private currentTick = 0;
  private now = Date.now();

  private readonly chat = new RoomChat();
  readonly areas: Areas;
  readonly game: RoomGame;

  constructor(
    readonly code: string,
    maps: MapRepository,
    settings: RoomSettings = DEFAULT_SETTINGS,
  ) {
    this.areas = new Areas(ROOM.defaultMapId, maps, () => this.players.values());
    this.game = new RoomGame(this.seats(), (operation) => this.areas.stationsOf(operation), settings);
  }

  get tick(): number {
    return this.currentTick;
  }

  get isEmpty(): boolean {
    return this.players.size === 0;
  }

  /** Aceita um desconhecido trazido pelo JOGAR. */
  isOpenTo(name: string): boolean {
    return this.game.settings.open && !this.game.isRunning && this.players.size < ROOM.maxPlayers && !this.isNameTaken(name);
  }

  join(name: string, appearance: Appearance, connectionId: string, owner: SeatOwner | null = null): Player | JoinFailure {
    if (this.game.isRunning) return 'MATCH_IN_PROGRESS';
    if (this.players.size >= ROOM.maxPlayers) return 'ROOM_FULL';
    if (this.isNameTaken(name)) return 'NAME_TAKEN';

    const player = new Player(this.nextPlayerId++, name, appearance, connectionId, {
      ...this.areas.pickSpawn(this.areas.base),
      facing: 0,
      motion: 'idle',
    });
    player.owner = owner;
    this.players.set(player.id, player);
    this.game.seatsChanged();
    return player;
  }

  private isNameTaken(name: string): boolean {
    const key = name.toLocaleLowerCase('pt-BR');
    return [...this.players.values()].some((player) => player.name.toLocaleLowerCase('pt-BR') === key);
  }

  /** Devolve a vaga a quem apresenta o token. Uma conexão antiga ainda ativa é substituída. */
  resume(sessionToken: string, connectionId: string): Resumed | null {
    return this.takeBack((player) => player.sessionToken === sessionToken, connectionId);
  }

  /** Uma conta ocupa uma vaga só: quem volta com ela, de qualquer navegador, retoma a que já tinha. */
  reclaim({ profileId }: SeatOwner, connectionId: string): Resumed | null {
    return this.takeBack((player) => player.owner?.profileId === profileId && !player.hasAbandoned, connectionId);
  }

  private takeBack(matches: (player: Player) => boolean, connectionId: string): Resumed | null {
    const player = [...this.players.values()].find(matches);
    if (!player) return null;
    const replaced = player.connectionId;
    player.connectionId = connectionId;
    player.lastActiveAt = this.now;
    this.game.current?.noteConnection(player.id, true);
    this.game.seatsChanged();
    return { player, replaced };
  }

  /** O nível ou os itens da conta mudaram com a sala aberta. */
  updateOwner(owner: SeatOwner): void {
    for (const player of this.players.values()) if (player.owner?.profileId === owner.profileId) player.owner = owner;
  }

  /** Só tem efeito se a conexão ainda for a dona da vaga. */
  disconnect(playerId: PlayerId, connectionId: string, now: number): boolean {
    const player = this.players.get(playerId);
    if (player?.connectionId !== connectionId) return false;
    player.disconnect(now);
    this.game.current?.noteConnection(playerId, false);
    this.game.seatsChanged();
    return true;
  }

  leave(playerId: PlayerId): boolean {
    const player = this.players.get(playerId);
    if (!player) return false;
    this.game.current?.noteConnection(playerId, false);
    if (this.game.isRunning) player.abandon();
    else this.players.delete(playerId);
    this.game.seatsChanged();
    return true;
  }

  enqueue(playerId: PlayerId, command: MoveCommand): void {
    this.players.get(playerId)?.enqueue(command);
  }

  /** Qualquer comando conta como presença. */
  touch(playerId: PlayerId, now: number): void {
    const player = this.players.get(playerId);
    if (player) player.lastActiveAt = now;
  }

  interact(playerId: PlayerId, objectId: string | null, now: number): WorldError | null {
    const player = this.players.get(playerId);
    if (!player) return 'NOT_IN_ROOM';
    const world = this.areas.of(player);
    const object = objectId === null ? undefined : world.object(objectId);
    // Pontos da operação só respondem a quem tem o que fazer neles.
    if (object?.task && !this.game.current?.hasPendingTask(playerId, object.id)) return 'UNAVAILABLE';
    if (object?.kind === 'DecisionPoint' && !this.game.current?.canStillAct(playerId)) return 'UNAVAILABLE';
    return world.interact(player, objectId, now);
  }

  /** Entrega a solução de uma tarefa. Só vale com o personagem trabalhando no ponto dela. */
  solve(playerId: PlayerId, step: number, taskId: string, answer: Answer): MatchError | null {
    const player = this.players.get(playerId);
    const match = this.game.current;
    if (!player || !match) return 'NOT_ALLOWED';
    if (match.hasPendingTask(playerId, taskId) && player.using !== taskId) return 'NOT_AT_POINT';
    const error = match.solveTask(playerId, step, taskId, answer);
    if (!error) player.release();
    return error;
  }

  /** Registra a ação secreta no ponto de decisão ou, no trecho final da missão, de qualquer lugar. */
  act(playerId: PlayerId, step: number, action: MissionAction, method = 0): MatchError | null {
    const player = this.players.get(playerId);
    const match = this.game.current;
    if (!player || !match) return 'NOT_ALLOWED';
    const using = player.using === null ? undefined : this.areas.of(player).object(player.using);
    const isAtPoint = using?.kind === 'DecisionPoint';
    if (match.canStillAct(playerId) && !isAtPoint && !match.acceptsRemoteAction) return 'NOT_AT_POINT';
    const error = match.act(playerId, step, action, method);
    if (!error && isAtPoint) player.release();
    return error;
  }

  emote(playerId: PlayerId, emote: Emote, now: number): WorldError | null {
    const player = this.players.get(playerId);
    if (!player) return 'NOT_IN_ROOM';
    if (!canEmote(emote, player.owner?.owned ?? NOTHING)) return 'NOT_ALLOWED';
    player.gesticulate(EMOTES[emote], now + EMOTE_DURATION_MS);
    return null;
  }

  /** Publica uma mensagem em um canal aberto para o autor. Devolve também quem deve recebê-la. */
  say(playerId: PlayerId, channel: ChatChannel, text: string, now: number): { message: ChatMessage; readers: PlayerId[] } | WorldError {
    const author = this.players.get(playerId);
    if (!author) return 'NOT_IN_ROOM';
    if (!openChannels(this.game.phase, this.game.factionOf(playerId)).includes(channel)) return 'NOT_ALLOWED';

    const present = [...this.players.values()].filter((player) => player.connectionId);
    const listeners = present.map(({ id, mapId, position: { x, y } }) => ({ id, mapId, x, y, faction: this.game.factionOf(id) }));
    const readers = chatAudience(channel, listeners.find(({ id }) => id === playerId)!, listeners, CHAT_RANGES[this.game.settings.chatRange]);
    // Falar no canal secreto não pode deixar nenhum sinal visível para a mesa.
    if (channel !== 'secret') author.gesticulate('talk', now + CHAT.talkMs);
    return { message: this.chat.post(author, channel, text, readers), readers };
  }

  /** Avança a simulação e a partida um passo. */
  advance(now: number): RoomStep {
    this.now = now;
    this.currentTick++;
    for (const player of this.players.values()) if (player.connectionId) player.step(this.areas.of(player).collision, now);
    const { phase, settings } = this.game;
    // Na área de uma operação os eventos não são sorteados: quem os provoca é o andamento das tarefas.
    for (const world of this.areas.all()) world.advance(now, settings.environment && world === this.areas.base && ROAMING.has(phase));

    const removed = this.removeIdle(now);
    const rosterChanged = this.releaseSeats(now) || removed.length > 0;
    const finishedMatch = this.isEmpty ? null : this.finished(now);
    this.areas.follow(this.game.current?.expedition ?? null, now, settings.environment);
    return { rosterChanged, removed, finishedMatch };
  }

  private finished(now: number): FinishedMatch | null {
    const { settings, isRunning } = this.game;
    const record = this.game.advance(now);
    // Durante a partida ninguém é cobrado por ficar parado; a contagem recomeça na volta à espera.
    if (isRunning && !this.game.isRunning) for (const player of this.players.values()) player.lastActiveAt = now;
    if (!record) return null;
    const seats = [...this.players.values()].map((player) => ({
      id: player.id,
      name: player.name,
      profileId: player.owner?.profileId ?? null,
      abandoned: player.hasAbandoned || player.isAbsent(now),
    }));
    return { room: { id: this.id, code: this.code, createdAt: this.createdAt }, settings, record, seats };
  }

  /** O que este jogador pôde ler nesta sala, para acompanhar uma denúncia. */
  conversationOf(playerId: PlayerId): ChatMessage[] {
    return this.chat.readableBy(playerId);
  }

  ownedSeat(profileId: string): Player | undefined {
    return [...this.players.values()].find((player) => player.owner?.profileId === profileId);
  }

  seat(playerId: PlayerId): Player | undefined {
    return this.players.get(playerId);
  }

  /** Quem está em um mapa. Quem está em outro não recebe nada disto. */
  snapshots(world: RoomWorld): MovingPlayer[] {
    return this.areas.in(world).map((player) => ({ ...player.snapshot(), seq: player.lastSeq }));
  }

  roster(): RosterEntry[] {
    return Array.from(this.players.values(), (player) => player.rosterEntry());
  }

  /** Jogadores com conexão ativa. */
  *connections(among: Iterable<Player> = this.players.values()): Iterable<{ id: PlayerId; connectionId: string }> {
    for (const { id, connectionId } of among) if (connectionId) yield { id, connectionId };
  }

  /** Conexões de quem está no mesmo mapa que este jogador, ele incluído. */
  companions(playerId: PlayerId): Iterable<{ connectionId: string }> {
    const player = this.players.get(playerId);
    return this.connections(player ? this.areas.in(this.areas.of(player)) : []);
  }

  /** O que um jogador precisa para aparecer no mapa em que está. */
  entryFor(playerId: PlayerId): WorldEntry | null {
    const player = this.players.get(playerId);
    if (!player) return null;
    const world = this.areas.of(player);
    return { mapId: world.map.id, self: player.snapshot(), lastSeq: player.lastSeq, objects: world.state(), environment: world.environment.state(this.now) };
  }

  sessionFor(player: Player): RoomSession {
    const { mapId, ...entry } = this.entryFor(player.id)!;
    return {
      ...entry,
      room: { code: this.code, mapId, maxPlayers: ROOM.maxPlayers },
      sessionToken: player.sessionToken,
      roster: this.roster(),
      game: this.game.viewFor(player.id),
      chat: this.chat.readableBy(player.id),
    };
  }

  /** Libera vagas de quem não voltou. Durante a partida elas ficam reservadas, salvo se todos se foram. */
  private releaseSeats(now: number): boolean {
    const absent = [...this.players.values()].filter((player) => player.isAbsent(now));
    if (absent.length === 0 || (this.game.isRunning && absent.length < this.players.size)) return false;
    for (const player of absent) this.players.delete(player.id);
    this.game.seatsChanged();
    return true;
  }

  private removeIdle(now: number): string[] {
    if (this.game.isRunning) return [];
    const limit = this.game.settings.open ? LOBBY.idleOpenMs : LOBBY.idleClosedMs;
    const idle = [...this.players.values()].filter((player) => player.connectionId && now - player.lastActiveAt >= limit);
    for (const { id } of idle) this.leave(id);
    return idle.map(({ connectionId }) => connectionId!);
  }

  private seats(): Seats {
    return {
      ids: () => [...this.players.keys()],
      isConnected: (id) => Boolean(this.players.get(id)?.connectionId),
      isAbsent: (id) => this.players.get(id)?.isAbsent(this.now) ?? true,
    };
  }
}
