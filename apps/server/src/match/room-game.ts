import { DEFAULT_SETTINGS, ROOM, type Faction, type MatchPhase, type RoomSettings } from '@veil/game-config';
import { isValidInfiltratorCount, type RandomInt } from '@veil/game-rules';
import { paddingFor, SECRET_SIZE, type GameView, type MatchError, type PlayerId } from '@veil/shared';
import { randomInt } from 'node:crypto';
import type { MatchRecord } from './match-record.js';
import { LobbyClock } from './lobby-clock.js';
import { Match, type MatchOptions } from './match.js';

/** O que a partida precisa saber sobre as vagas da sala. */
export interface Seats {
  ids(): readonly PlayerId[];
  isConnected(player: PlayerId): boolean;
  isAbsent(player: PlayerId): boolean;
}

/** Sala de espera e partida em andamento de uma sala. */
export class RoomGame {
  private match: Match | null = null;
  private readonly ready = new Set<PlayerId>();
  private lobbyChanges = 0;
  private published = '';
  private readonly clock = new LobbyClock();
  private suspended = false;
  private now = 0;

  constructor(
    private readonly seats: Seats,
    private readonly stationsOf: MatchOptions['stationsOf'],
    private rules: RoomSettings = DEFAULT_SETTINGS,
    private readonly random: RandomInt = randomInt,
  ) {}

  get isRunning(): boolean {
    return this.match !== null;
  }

  get settings(): RoomSettings {
    return this.rules;
  }

  get phase(): MatchPhase {
    return this.match?.currentPhase ?? 'WAITING';
  }

  /** Partida em andamento, para quem precisa cruzar regras e posição no mapa. */
  get current(): Match | null {
    return this.match;
  }

  /** Só para decisões do servidor, como quem ouve o canal secreto. */
  factionOf(player: PlayerId): Faction | null {
    return this.match?.privateState(player).faction ?? null;
  }

  /** Mudar as regras desfaz os "prontos": ninguém começa sob regras que não viu. */
  configure(player: PlayerId, settings: RoomSettings): MatchError | null {
    if (this.match || player !== this.hostId()) return 'NOT_ALLOWED';
    this.rules = settings;
    this.ready.clear();
    this.seatsChanged();
    return null;
  }

  /** O servidor vai encerrar: a partida em andamento segue, mas nenhuma outra começa. */
  suspend(): void {
    this.suspended = true;
  }

  setReady(player: PlayerId, ready: boolean): MatchError | null {
    if (this.match) return 'NOT_ALLOWED';
    if (ready) this.ready.add(player);
    else this.ready.delete(player);
    this.seatsChanged();
    return null;
  }

  start(player: PlayerId, now: number): MatchError | null {
    if (this.match || player !== this.hostId()) return 'NOT_ALLOWED';
    const problem = this.tableProblem();
    if (problem) return problem;
    if (!this.isEveryoneReady()) return 'PLAYERS_NOT_READY';
    this.begin(now);
    return null;
  }

  /** O que impede uma partida, estejam ou não todos prontos. */
  private tableProblem(): MatchError | null {
    const { length: players } = this.seats.ids();
    const { infiltrators } = this.rules;
    if (this.suspended) return 'SERVER_RESTARTING';
    if (players < ROOM.minPlayersToStart) return 'NOT_ENOUGH_PLAYERS';
    if (infiltrators !== null && !isValidInfiltratorCount(infiltrators, players)) return 'INVALID_SETTINGS';
    return null;
  }

  /** O anfitrião não se declara pronto: é ele quem começa. */
  private isEveryoneReady(): boolean {
    const host = this.hostId();
    return this.seats.ids().every((id) => this.seats.isConnected(id) && (id === host || this.ready.has(id)));
  }

  private begin(now: number): void {
    const players = this.seats.ids();
    const { infiltrators } = this.rules;
    this.match = new Match({
      players,
      ...(infiltrators === null ? {} : { infiltrators }),
      random: this.random,
      now,
      isAbsent: (id) => this.seats.isAbsent(id),
      stationsOf: this.stationsOf,
    });
    this.ready.clear();
    this.clock.reset();
  }

  /** Em sala aberta a partida começa sozinha: um anfitrião parado não segura desconhecidos. */
  private countDown(now: number): void {
    const players = this.seats.ids();
    const before = this.clock.startsAt;
    const eligible = this.rules.open && this.tableProblem() === null;
    const due = this.clock.advance(now, { eligible, players: players.length, allReady: this.isEveryoneReady() });
    // Quem caiu ainda pode voltar: a partida espera a vaga ser retomada ou liberada.
    if (due && players.every((id) => this.seats.isConnected(id))) this.begin(now);
    else if (this.clock.startsAt !== before) this.lobbyChanges++;
  }

  /** Encaminha um comando à partida; sem partida, nada é permitido. */
  play(command: (match: Match) => MatchError | null): MatchError | null {
    return this.match ? command(this.match) : 'NOT_ALLOWED';
  }

  /** Avança o tempo. Devolve o registro da partida no momento em que ela termina. */
  advance(now: number): MatchRecord | null {
    this.now = now;
    const { match } = this;
    if (!match) {
      this.countDown(now);
      return null;
    }
    const wasFinished = match.isFinished;
    match.advance(now);
    if (match.isClosed) {
      this.match = null;
      this.seatsChanged();
    }
    return match.isFinished && !wasFinished ? match.record() : null;
  }

  /** Alguém entrou, saiu, caiu ou voltou: anfitrião e prontos podem ter mudado. */
  seatsChanged(): void {
    const present = new Set(this.seats.ids());
    for (const player of this.ready) if (!present.has(player)) this.ready.delete(player);
    this.lobbyChanges++;
  }

  /** Informa uma única vez cada mudança, para quem publica o estado. */
  takeChange(): boolean {
    const current = `${this.lobbyChanges}:${this.match?.revision ?? 'espera'}`;
    if (current === this.published) return false;
    this.published = current;
    return true;
  }

  viewFor(player: PlayerId): GameView {
    const { settings } = this;
    if (this.match) {
      const self = this.match.privateState(player);
      // A operação fica de fora da conta: quem está em missão é público, e o conteúdo não depende da facção.
      return { settings, state: this.match.publicState(), self, pad: paddingFor({ ...self, mission: null }, SECRET_SIZE.self) };
    }
    const { startsAt } = this.clock;
    const startsInMs = startsAt === null ? null : Math.max(0, startsAt - this.now);
    return { settings, state: { phase: 'WAITING', hostId: this.hostId(), ready: [...this.ready], startsInMs }, self: null, pad: '' };
  }

  /** O mais antigo entre os conectados. */
  private hostId(): PlayerId | null {
    return this.seats.ids().find((id) => this.seats.isConnected(id)) ?? null;
  }
}
