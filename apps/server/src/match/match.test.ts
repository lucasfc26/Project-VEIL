import { MISSION, PHASE_MS, type MissionAction } from '@veil/game-config';
import { solvePuzzle, type RandomInt } from '@veil/game-rules';
import type { PlayerId } from '@veil/shared';
import { describe, expect, it } from 'vitest';
import { Match } from './match.js';
import { STATIONS } from '../../test/stations.fixture.js';

function seeded(seed: number): RandomInt {
  let state = seed;
  return (max) => (state = (state * 48271) % 2147483647) % max;
}

/** Mesa de teste com relógio manual. Só usa comandos públicos e as projeções de cada jogador. */
class Table {
  readonly players: PlayerId[];
  readonly absent = new Set<PlayerId>();
  readonly match: Match;
  now = 1000;

  constructor(count = 5, seed = 7) {
    this.players = Array.from({ length: count }, (_, i) => i + 1);
    this.match = new Match({ players: this.players, random: seeded(seed), now: this.now, isAbsent: (id) => this.absent.has(id), stationsOf: () => STATIONS });
  }

  get state() {
    return this.match.publicState();
  }
  get infiltrators(): PlayerId[] {
    return this.players.filter((id) => this.match.privateState(id).faction === 'infiltrator');
  }
  get loyal(): PlayerId[] {
    return this.players.filter((id) => !this.infiltrators.includes(id));
  }

  tick(ms = 1): void {
    this.match.advance((this.now += ms));
  }
  allReady(): void {
    for (const id of this.players) if (!this.absent.has(id)) expect(this.match.markReady(id, this.state.step)).toBeNull();
    this.tick();
  }
  /** Leva a mesa até a escolha da equipe e devolve o tamanho exigido. */
  toSelection(): number {
    while (this.state.phase !== 'TEAM_SELECTION') this.allReady();
    return this.state.missions[this.state.missionIndex]!.teamSize;
  }
  /** Propõe a equipe dada (ou uma qualquer com o tamanho certo) e abre a votação. */
  toVoting(members?: PlayerId[]): void {
    const size = this.toSelection();
    const team = members ?? this.players.slice(0, size);
    expect(this.match.propose(this.state.leaderId, this.state.step, team, true)).toBeNull();
    this.allReady();
    expect(this.state.phase).toBe('VOTING');
  }
  vote(approve: boolean | ((id: PlayerId) => boolean)): void {
    for (const id of this.players) expect(this.match.castVote(id, this.state.step, typeof approve === 'boolean' ? approve : approve(id))).toBeNull();
    this.tick();
    expect(this.state.votesRevealed).toBe(true);
    this.allReady();
  }
  /** Joga uma missão com o número pedido de sabotagens. */
  playMission(sabotages: number): void {
    const size = this.toSelection();
    const saboteurs = this.infiltrators.slice(0, sabotages);
    const team = [...saboteurs, ...this.players.filter((id) => !saboteurs.includes(id))].slice(0, size);
    this.toVoting(team);
    this.vote(true);
    expect(this.state.phase).toBe('MISSION');
    for (const id of team) this.act(id, saboteurs.includes(id) ? 'sabotage' : 'success');
    this.tick();
    expect(this.state.phase).toBe('RESULTS');
  }
  act(id: PlayerId, action: MissionAction): void {
    expect(this.match.act(id, this.state.step, action)).toBeNull();
  }
}

describe('fluxo', () => {
  it('percorre as fases na ordem do projeto', () => {
    const table = new Table();
    const seen = [table.state.phase];
    const note = (): void => void (seen.at(-1) !== table.state.phase && seen.push(table.state.phase));
    const readyAll = (): void => {
      table.allReady();
      note();
    };
    readyAll();
    readyAll();
    expect(table.match.propose(table.state.leaderId, table.state.step, [1, 2], true)).toBeNull();
    note();
    readyAll();
    table.vote(true);
    note();
    table.act(1, 'success');
    table.act(2, 'success');
    table.tick();
    note();
    readyAll();
    expect(seen).toEqual(['PREPARATION', 'EXPLORATION', 'TEAM_SELECTION', 'DISCUSSION', 'VOTING', 'MISSION', 'RESULTS', 'EXPLORATION']);
    expect(table.state).toMatchObject({ missionIndex: 1, rejections: 0, team: [] });
  });

  it('avança sozinho quando o tempo de cada fase acaba', () => {
    const table = new Table();
    for (const [phase, ms] of [
      ['PREPARATION', PHASE_MS.PREPARATION],
      ['EXPLORATION', PHASE_MS.EXPLORATION],
      ['TEAM_SELECTION', PHASE_MS.TEAM_SELECTION],
      ['DISCUSSION', PHASE_MS.DISCUSSION],
      ['VOTING', PHASE_MS.VOTING],
      ['VOTING', PHASE_MS.VOTE_REVEAL],
    ] as const) {
      expect(table.state.phase).toBe(phase);
      table.tick(ms - 1);
      expect(table.state).toMatchObject({ phase, remainingMs: 1 });
      table.tick();
    }
    // Ninguém votou: a proposta sorteada foi rejeitada e a vez passou.
    expect(table.state).toMatchObject({ phase: 'TEAM_SELECTION', rejections: 1 });
  });

  it('Resistência vence com três sucessos, sem jogar as missões restantes', () => {
    const table = new Table();
    for (let i = 0; i < 3; i++) table.playMission(0);
    table.allReady();
    expect(table.state).toMatchObject({ phase: 'FINISHED', missionIndex: 2, outcome: { winner: 'resistance', reason: 'missions' } });
  });

  it('infiltrados vencem com três fracassos, mesmo após dois sucessos', () => {
    const table = new Table();
    for (const sabotages of [0, 1, 0, 1, 1]) table.playMission(sabotages);
    table.allReady();
    expect(table.state.outcome).toEqual({ winner: 'infiltrator', reason: 'missions', infiltrators: expect.arrayContaining(table.infiltrators) });
  });

  it('com sete jogadores, a quarta missão só fracassa com duas sabotagens', () => {
    const table = new Table(7);
    for (const sabotages of [0, 1, 0, 1]) table.playMission(sabotages);
    expect(table.state.missions.map((mission) => mission.result?.success)).toEqual([true, false, true, true, undefined]);

    const double = new Table(7);
    for (const sabotages of [0, 1, 0, 2]) double.playMission(sabotages);
    expect(double.state.missions[3]?.result).toMatchObject({ success: false, sabotages: 2 });
  });

  it('a mesa volta à espera depois do fim', () => {
    const table = new Table();
    for (let i = 0; i < 3; i++) table.playMission(0);
    table.allReady();
    expect(table.match.isClosed).toBe(false);
    table.tick(PHASE_MS.FINISHED);
    expect(table.match.isClosed).toBe(true);
  });
});

describe('votação', () => {
  it('rejeição passa a liderança; a quinta seguida dá vitória aos infiltrados', () => {
    const table = new Table();
    const leaders: PlayerId[] = [];
    let announced = table.state.leaderId;
    for (let i = 1; i <= 5; i++) {
      table.toVoting();
      expect(table.state.leaderId).toBe(announced);
      announced = table.state.nextLeaderId;
      leaders.push(table.state.leaderId);
      table.vote(false);
      expect(table.state.rejections).toBe(i);
    }
    expect(leaders).toEqual(table.state.order);
    expect(table.state).toMatchObject({ phase: 'FINISHED', outcome: { winner: 'infiltrator', reason: 'rejections' } });
  });

  it('uma aprovação zera as rejeições', () => {
    const table = new Table();
    for (let i = 0; i < 4; i++) {
      table.toVoting();
      table.vote(false);
    }
    table.playMission(0);
    expect(table.state.rejections).toBe(0);
    table.toVoting();
    table.vote(false);
    expect(table.state).toMatchObject({ phase: 'TEAM_SELECTION', rejections: 1 });
  });

  it('empate rejeita', () => {
    const table = new Table(6);
    table.toVoting();
    table.vote((id) => id <= 3);
    expect(table.state.missions[0]?.ballots[0]?.approved).toBe(false);
  });

  it('o voto é único e só aparece quando todos votam', () => {
    const table = new Table();
    table.toVoting();
    const { step } = table.state;
    expect(table.match.castVote(1, step, true)).toBeNull();
    expect(table.match.castVote(1, step, false)).toBe('ALREADY_DONE');
    expect(table.state).toMatchObject({ voted: [1], votesRevealed: false });
    expect(table.state.missions[0]?.ballots).toEqual([]);
    expect(table.match.privateState(1).vote).toBe(true);
    expect(table.match.privateState(2).vote).toBeNull();
  });
});

describe('permissões', () => {
  it('só o líder propõe, com equipe válida', () => {
    const table = new Table();
    table.toSelection();
    const { leaderId, step } = table.state;
    const other = table.players.find((id) => id !== leaderId)!;
    expect(table.match.propose(other, step, [1, 2], true)).toBe('NOT_ALLOWED');
    for (const team of [[1], [1, 1], [1, 2, 3], [1, 99]]) expect(table.match.propose(leaderId, step, team, true)).toBe('INVALID_TEAM');
    expect(table.match.propose(leaderId, step, [3], false)).toBeNull();
    expect(table.state).toMatchObject({ phase: 'TEAM_SELECTION', team: [3] });
  });

  it('só integrantes agem, uma vez, e a Resistência não sabota', () => {
    const table = new Table();
    const [loyal, outsider] = table.loyal as [PlayerId, PlayerId];
    table.toVoting([loyal, table.infiltrators[0]!]);
    table.vote(true);
    const { step } = table.state;
    expect(table.match.act(outsider, step, 'success')).toBe('NOT_ALLOWED');
    expect(table.match.act(loyal, step, 'sabotage')).toBe('NOT_ALLOWED');
    expect(table.match.act(loyal, step, 'success')).toBeNull();
    expect(table.match.act(loyal, step, 'success')).toBe('ALREADY_DONE');
  });

  it('recusa comandos de um passo anterior e fora de fase', () => {
    const table = new Table();
    const { step } = table.state;
    expect(table.match.castVote(1, step, true)).toBe('NOT_ALLOWED');
    expect(table.match.act(1, step, 'success')).toBe('NOT_ALLOWED');
    table.allReady();
    expect(table.match.markReady(1, step)).toBe('STALE');
  });

  it('nada é aceito depois do encerramento', () => {
    const table = new Table();
    for (let i = 0; i < 3; i++) table.playMission(0);
    table.allReady();
    const { step, leaderId } = table.state;
    expect(table.match.propose(leaderId, step, [1, 2], true)).toBe('NOT_ALLOWED');
    expect(table.match.castVote(1, step, true)).toBe('NOT_ALLOWED');
    expect(table.match.act(1, step, 'success')).toBe('NOT_ALLOWED');
  });
});

describe('ausências', () => {
  it('a mesa não espera nem dá a liderança a quem foi embora', () => {
    const table = new Table();
    const gone = table.state.order[1]!;
    table.absent.add(gone);
    table.toVoting();
    for (const id of table.players) if (id !== gone) table.match.castVote(id, table.state.step, false);
    table.tick();
    expect(table.state.missions[0]?.ballots[0]?.votes).toContainEqual({ playerId: gone, approve: null });
    table.allReady();
    expect(table.state.leaderId).toBe(table.state.order[2]);
  });

  it('integrante que não age conta como sucesso, sem aviso à mesa', () => {
    const table = new Table();
    table.toVoting([1, 2]);
    table.vote(true);
    table.act(1, 'success');
    table.tick(PHASE_MS.MISSION);
    expect(table.state.missions[0]?.result).toMatchObject({ success: true, sabotages: 0 });
  });

  it('proposta incompleta é completada por sorteio, mantendo a escolha do líder', () => {
    const table = new Table();
    table.toSelection();
    table.match.propose(table.state.leaderId, table.state.step, [4], false);
    table.tick(PHASE_MS.TEAM_SELECTION);
    expect(table.state.phase).toBe('DISCUSSION');
    expect(table.state.team).toHaveLength(2);
    expect(table.state.team).toContain(4);
  });
});

describe('tarefas da operação', () => {
  /** Mesa com a primeira equipe já em missão. */
  function onMission(count = 5): { table: Table; team: PlayerId[] } {
    const table = new Table(count);
    table.toVoting();
    table.vote(true);
    return { table, team: [...table.state.team] };
  }

  it('só quem está em missão recebe tarefas, e cada um vê apenas as suas', () => {
    const { table, team } = onMission();
    const ids = team.flatMap((id) => table.match.privateState(id).mission!.tasks.map((task) => task.id));
    expect(ids).toHaveLength(team.length * MISSION.tasksPerMember);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of table.players) if (!team.includes(id)) expect(table.match.privateState(id).mission).toBeNull();
    expect(JSON.stringify(table.state)).not.toContain('ponto-');
  });

  it('confere a solução no servidor e recusa tarefa alheia, resposta errada e repetição', () => {
    const { table, team } = onMission();
    const [me, other] = team as [PlayerId, PlayerId];
    const { step } = table.state;
    const task = table.match.privateState(me).mission!.tasks[0]!;
    const answer = solvePuzzle(task.puzzle);
    expect(table.match.solveTask(other, step, task.id, answer)).toBe('NOT_ALLOWED');
    expect(table.match.solveTask(me, step - 1, task.id, answer)).toBe('STALE');
    expect(table.match.solveTask(me, step, task.id, [...answer, 0])).toBe('WRONG_ANSWER');
    expect(table.match.solveTask(me, step, task.id, answer)).toBeNull();
    expect(table.match.solveTask(me, step, task.id, answer)).toBe('ALREADY_DONE');
    expect(table.match.privateState(other).mission!.team).toEqual({ done: 1, total: team.length * MISSION.tasksPerMember });
  });

  /** A regra essencial do projeto: o minigame não decide a missão. */
  it.each([true, false])('com as tarefas %s, o resultado depende só das ações secretas', (solve) => {
    for (const sabotage of [true, false]) {
      const table = new Table();
      const spy = table.infiltrators[0]!;
      const team = [spy, table.loyal[0]!];
      table.toVoting(team);
      table.vote(true);
      const { step } = table.state;
      if (solve) for (const id of team) for (const { id: taskId, puzzle } of table.match.privateState(id).mission!.tasks) expect(table.match.solveTask(id, step, taskId, solvePuzzle(puzzle))).toBeNull();
      table.act(spy, sabotage ? 'sabotage' : 'success');
      table.act(team[1]!, 'success');
      table.tick();
      expect(table.state.missions[0]?.result).toMatchObject({ success: !sabotage, tasks: { done: solve ? 4 : 0, total: 4 } });
      expect(table.match.privateState(spy).mission).toBeNull();
    }
  });

  it('a ação à distância só vale no trecho final', () => {
    const { table } = onMission();
    expect(table.match.acceptsRemoteAction).toBe(false);
    table.tick(PHASE_MS.MISSION - MISSION.remoteActionMs);
    expect(table.match.acceptsRemoteAction).toBe(true);
  });
});
