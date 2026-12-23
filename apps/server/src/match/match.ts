import { MISSION, PHASE_MS, type Faction, type MatchPhase, type MissionAction, type Operation } from '@veil/game-config';
import {
  assignFactions,
  completeTeam,
  isActionAllowed,
  isValidTeam,
  nextLeader,
  planMissions,
  shuffled,
  tallyVotes,
  victoryOf,
  type Answer,
  type RandomInt,
  type TaskStation,
  type Victory,
} from '@veil/game-rules';
import {
  acceptsReady,
  type MatchError,
  type MatchOutcome,
  type PlayerId,
  type PrivatePlayerState,
  type PublicBallot,
  type PublicMatchState,
} from '@veil/shared';
import type { JournalEntry, MatchRecord } from './match-record.js';
import { MissionLog } from './mission-log.js';
import { TaskBoard } from './task-board.js';

type Phase = Exclude<MatchPhase, 'WAITING'>;

/** Uma partida cheia, com todas as rejeições, fica por volta de 250 entradas. */
const MAX_JOURNAL = 1000;

export interface MatchOptions {
  readonly players: readonly PlayerId[];
  /** Quantidade escolhida para a sala; sem ela vale a oficial. */
  readonly infiltrators?: number;
  readonly random: RandomInt;
  readonly now: number;
  /** Fora da partida há tempo demais: a mesa não espera por este jogador. */
  readonly isAbsent: (player: PlayerId) => boolean;
  /** Pontos de tarefa no mapa de uma operação. */
  readonly stationsOf: (operation: Operation) => readonly TaskStation[];
}

/**
 * Máquina de estados da partida. Guarda os segredos da mesa e não conhece rede nem framework.
 * Só sai daqui o que `publicState`, `privateState` e, com a partida encerrada, `record` montam.
 */
export class Match {
  private readonly random: RandomInt;
  private readonly isAbsent: (player: PlayerId) => boolean;
  private readonly stationsOf: MatchOptions['stationsOf'];
  private readonly order: readonly PlayerId[];
  private readonly factions: ReadonlyMap<PlayerId, Faction>;
  private readonly missions: readonly MissionLog[];

  private phase: Phase = 'PREPARATION';
  private step = 1;
  private now: number;
  private deadline: number;
  private missionIndex = 0;
  private leaderId: PlayerId;
  private team: readonly PlayerId[] = [];
  private rejections = 0;
  private votesRevealed = false;
  private readonly votes = new Map<PlayerId, boolean>();
  private readonly ready = new Set<PlayerId>();
  /** Tarefas da operação em andamento. */
  private tasks: TaskBoard | null = null;
  private victory: Victory | null = null;
  private changes = 0;
  private closed = false;
  private readonly startedAt: number;
  private readonly journal: JournalEntry[] = [];
  private readonly tasksDone = new Map<PlayerId, number>();

  constructor({ players, infiltrators, random, now, isAbsent, stationsOf }: MatchOptions) {
    this.random = random;
    this.isAbsent = isAbsent;
    this.stationsOf = stationsOf;
    this.order = shuffled(players, random);
    this.factions = assignFactions(players, random, infiltrators);
    this.missions = planMissions(players.length).map((plan) => new MissionLog(plan));
    this.leaderId = this.order[0]!;
    this.now = now;
    this.startedAt = now;
    this.deadline = now + PHASE_MS.PREPARATION;
    this.note('phase', { phase: this.phase }, 'public');
  }

  /** Muda sempre que alguma projeção pode ter mudado. */
  get revision(): number {
    return this.changes;
  }

  /** Encerrada e já vista pela mesa: a sala pode voltar à espera. */
  get isClosed(): boolean {
    return this.closed;
  }

  get currentPhase(): Phase {
    return this.phase;
  }

  get isFinished(): boolean {
    return this.phase === 'FINISHED';
  }

  /** Operação em andamento e quem está nela. */
  get expedition(): { readonly operation: Operation; readonly team: readonly PlayerId[]; readonly progress: number } | null {
    if (!this.tasks) return null;
    const { done, total } = this.tasks.progress;
    return { operation: this.mission.plan.operation, team: this.team, progress: done / total };
  }

  /** Trecho final da missão: a ação vale mesmo longe do ponto de decisão. */
  get acceptsRemoteAction(): boolean {
    return this.phase === 'MISSION' && this.deadline - this.now <= MISSION.remoteActionMs;
  }

  /** Aplica o tempo. Única porta de saída de uma fase, exceto a proposta confirmada pelo líder. */
  advance(now: number): void {
    this.now = now;
    if (!this.closed && (now >= this.deadline || this.isSettled())) this.leavePhase();
  }

  markReady(player: PlayerId, step: number): MatchError | null {
    if (step !== this.step) return 'STALE';
    if (!this.acceptsReady()) return 'NOT_ALLOWED';
    if (this.ready.has(player)) return 'ALREADY_DONE';
    this.ready.add(player);
    this.changes++;
    return null;
  }

  propose(player: PlayerId, step: number, members: readonly PlayerId[], confirm: boolean): MatchError | null {
    if (step !== this.step) return 'STALE';
    if (this.phase !== 'TEAM_SELECTION' || player !== this.leaderId) return 'NOT_ALLOWED';
    if (!isValidTeam(members, this.order, this.mission.plan.teamSize, confirm)) return 'INVALID_TEAM';
    this.team = [...members];
    this.changes++;
    if (confirm) this.enter('DISCUSSION', PHASE_MS.DISCUSSION);
    return null;
  }

  castVote(player: PlayerId, step: number, approve: boolean): MatchError | null {
    if (step !== this.step) return 'STALE';
    if (this.phase !== 'VOTING' || this.votesRevealed) return 'NOT_ALLOWED';
    if (this.votes.has(player)) return 'ALREADY_DONE';
    this.votes.set(player, approve);
    this.changes++;
    return null;
  }

  act(player: PlayerId, step: number, action: MissionAction, method = 0): MatchError | null {
    if (step !== this.step) return 'STALE';
    if (this.phase !== 'MISSION' || !this.team.includes(player)) return 'NOT_ALLOWED';
    if (!isActionAllowed(this.factionOf(player), action)) return 'NOT_ALLOWED';
    if (this.mission.actions.has(player)) return 'ALREADY_DONE';
    this.mission.act(player, action, method);
    this.note('action', { player }, 'internal');
    this.changes++;
    return null;
  }

  /** Tarefa que este jogador ainda tem a fazer neste ponto do mapa. */
  hasPendingTask(player: PlayerId, taskId: string): boolean {
    return this.tasks?.isPending(player, taskId) ?? false;
  }

  /** Ainda não registrou a ação secreta da missão em andamento. */
  canStillAct(player: PlayerId): boolean {
    return this.phase === 'MISSION' && this.team.includes(player) && !this.mission.actions.has(player);
  }

  solveTask(player: PlayerId, step: number, taskId: string, answer: Answer): MatchError | null {
    if (step !== this.step) return 'STALE';
    if (!this.tasks || !this.team.includes(player)) return 'NOT_ALLOWED';
    const error = this.tasks.solve(player, taskId, answer);
    if (error) return error;
    this.tasksDone.set(player, (this.tasksDone.get(player) ?? 0) + 1);
    this.note('task', { player, taskId }, 'internal');
    this.changes++;
    return null;
  }

  publicState(): PublicMatchState {
    return {
      phase: this.phase,
      step: this.step,
      remainingMs: Math.max(0, this.deadline - this.now),
      order: this.order,
      missions: this.missions.map((mission) => mission.publicState()),
      missionIndex: this.missionIndex,
      leaderId: this.leaderId,
      nextLeaderId: this.successor(),
      team: this.team,
      rejections: this.rejections,
      voted: this.order.filter((player) => this.votes.has(player)),
      votesRevealed: this.votesRevealed,
      acted: this.mission.actions.size,
      ready: this.order.filter((player) => this.ready.has(player)),
      outcome: this.outcome(),
    };
  }

  privateState(player: PlayerId): PrivatePlayerState {
    const faction = this.factionOf(player);
    return {
      faction,
      allies: faction === 'infiltrator' ? this.infiltrators().filter((other) => other !== player) : [],
      vote: this.votes.get(player) ?? null,
      action: this.mission.actions.get(player) ?? null,
      mission: this.tasks?.viewFor(player) ?? null,
    };
  }

  /** Registro completo para auditoria. Contém segredos, por isso só existe após o fim. */
  record(): MatchRecord {
    if (!this.isFinished || !this.victory) throw new Error('O registro só pode ser lido com a partida encerrada');
    return {
      startedAt: this.startedAt,
      endedAt: this.now,
      order: this.order,
      infiltrators: this.infiltrators(),
      victory: this.victory,
      missions: this.missions.map((mission, index) => mission.fullRecord(index + 1)).filter(({ ballots }) => ballots.length > 0),
      tasksDone: Object.fromEntries(this.order.map((player) => [player, this.tasksDone.get(player) ?? 0])),
      journal: [...this.journal],
    };
  }

  /** Alguém caiu, voltou ou foi embora. */
  noteConnection(player: PlayerId, connected: boolean): void {
    this.note('connection', { player, connected }, 'public');
  }

  private note(type: JournalEntry['type'], payload: JournalEntry['payload'], visibility: JournalEntry['visibility']): void {
    // Quedas repetidas não podem fazer o diário crescer sem limite.
    if (this.journal.length < MAX_JOURNAL) this.journal.push({ atMs: Math.max(0, this.now - this.startedAt), type, payload, visibility });
  }

  private get mission(): MissionLog {
    return this.missions[this.missionIndex]!;
  }

  private factionOf(player: PlayerId): Faction {
    const faction = this.factions.get(player);
    if (!faction) throw new Error(`Jogador ${player} não está na partida`);
    return faction;
  }

  private infiltrators(): PlayerId[] {
    return this.order.filter((player) => this.factions.get(player) === 'infiltrator');
  }

  private outcome(): MatchOutcome | null {
    if (!this.isFinished || !this.victory) return null;
    return { ...this.victory, infiltrators: this.infiltrators() };
  }

  private acceptsReady(): boolean {
    return acceptsReady({ phase: this.phase, votesRevealed: this.votesRevealed });
  }

  /** Ninguém presente tem mais o que fazer nesta fase. */
  private isSettled(): boolean {
    const waiting = (players: readonly PlayerId[], done: { has(player: PlayerId): boolean }): boolean =>
      players.some((player) => !done.has(player) && !this.isAbsent(player));
    if (this.acceptsReady()) return !waiting(this.order, this.ready);
    if (this.phase === 'TEAM_SELECTION') return this.isAbsent(this.leaderId);
    if (this.phase === 'VOTING') return !waiting(this.order, this.votes);
    return !waiting(this.team, this.mission.actions);
  }

  private leavePhase(): void {
    switch (this.phase) {
      case 'PREPARATION':
        return this.enter('EXPLORATION', PHASE_MS.EXPLORATION);
      case 'EXPLORATION':
        return this.startSelection();
      case 'TEAM_SELECTION':
        this.team = completeTeam(this.team, this.order, this.mission.plan.teamSize, this.random);
        return this.enter('DISCUSSION', PHASE_MS.DISCUSSION);
      case 'DISCUSSION':
        this.votes.clear();
        return this.enter('VOTING', PHASE_MS.VOTING);
      case 'VOTING':
        return this.votesRevealed ? this.concludeVoting() : this.revealVotes();
      case 'MISSION':
        this.mission.resolve(this.team, this.tasks?.progress ?? { done: 0, total: 0 });
        this.tasks = null;
        return this.enter('RESULTS', PHASE_MS.RESULTS);
      case 'RESULTS':
        return this.concludeMission();
      case 'FINISHED':
        this.closed = true;
        this.changes++;
    }
  }

  private enter(phase: Phase, durationMs: number): void {
    this.phase = phase;
    this.step++;
    this.deadline = this.now + durationMs;
    this.ready.clear();
    this.votesRevealed = false;
    this.note('phase', { phase, mission: this.missionIndex + 1 }, 'public');
    this.changes++;
  }

  private startSelection(): void {
    // O líder da vez pode ter ido embora durante a exploração.
    if (this.isAbsent(this.leaderId)) this.leaderId = this.successor();
    this.team = [];
    this.enter('TEAM_SELECTION', PHASE_MS.TEAM_SELECTION);
  }

  private successor(): PlayerId {
    return nextLeader(this.order, this.leaderId, (player) => !this.isAbsent(player));
  }

  private revealVotes(): void {
    const votes = this.order.map((playerId) => ({ playerId, approve: this.votes.get(playerId) ?? null }));
    const { approved } = tallyVotes(votes.map((vote) => vote.approve));
    const ballot: PublicBallot = { leaderId: this.leaderId, team: this.team, votes, approved };
    this.mission.ballots.push(ballot);
    this.rejections = approved ? 0 : this.rejections + 1;
    this.enter('VOTING', PHASE_MS.VOTE_REVEAL);
    this.votesRevealed = true;
  }

  private concludeVoting(): void {
    this.votes.clear();
    if (this.mission.ballots.at(-1)?.approved) {
      this.tasks = new TaskBoard(this.team, this.stationsOf(this.mission.plan.operation), this.random);
      return this.enter('MISSION', PHASE_MS.MISSION);
    }
    if (this.checkVictory()) return;
    this.leaderId = this.successor();
    this.startSelection();
  }

  private concludeMission(): void {
    this.team = [];
    if (this.checkVictory()) return;
    this.missionIndex++;
    this.leaderId = this.successor();
    this.enter('EXPLORATION', PHASE_MS.EXPLORATION);
  }

  private checkVictory(): boolean {
    const results = this.missions.map((mission) => mission.result);
    this.victory = victoryOf({
      successes: results.filter((result) => result?.success === true).length,
      failures: results.filter((result) => result?.success === false).length,
      rejections: this.rejections,
    });
    if (this.victory) this.enter('FINISHED', PHASE_MS.FINISHED);
    return this.victory !== null;
  }
}
