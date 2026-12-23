import type { MissionAction } from '@veil/game-config';
import { resolveMission, type MissionPlan } from '@veil/game-rules';
import type { PlayerId, PublicBallot, PublicMission, TaskProgress } from '@veil/shared';
import type { MissionRecord } from './match-record.js';

/** Histórico de uma missão: votações, ações secretas e resultado. */
export class MissionLog {
  readonly ballots: PublicBallot[] = [];
  /** Secreto: nunca entra em `publicState`. */
  readonly actions = new Map<PlayerId, MissionAction>();
  private readonly methods = new Map<PlayerId, number>();
  result: PublicMission['result'] = null;

  constructor(readonly plan: MissionPlan) {}

  act(player: PlayerId, action: MissionAction, method: number): void {
    this.actions.set(player, action);
    if (action === 'sabotage') this.methods.set(player, method);
  }

  resolve(team: readonly PlayerId[], tasks: TaskProgress): void {
    const { success, sabotages } = resolveMission(
      team.map((player) => this.actions.get(player) ?? null),
      this.plan.sabotagesToFail,
    );
    this.result = { success, sabotages, methods: [...this.methods.values()].sort(), tasks };
  }

  publicState(): PublicMission {
    const { operation, teamSize, sabotagesToFail } = this.plan;
    return { operation, teamSize, sabotagesToFail, ballots: [...this.ballots], result: this.result };
  }

  /** Contém segredos: quem fez o quê. */
  fullRecord(number: number): MissionRecord {
    const actions = [...this.actions].map(([playerId, action]) => ({ playerId, action, method: this.methods.get(playerId) ?? null }));
    return { number, ...this.publicState(), actions };
  }
}
