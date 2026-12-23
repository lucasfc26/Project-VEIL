import type { MissionAction, RoomSettings } from '@veil/game-config';
import type { MissionPlan, Victory } from '@veil/game-rules';
import type { PlayerId, PublicMission } from '@veil/shared';

/** Fato da partida, com o tempo desde o início. `internal` contém segredo ou só interessa à operação do jogo. */
export interface JournalEntry {
  readonly atMs: number;
  readonly type: 'phase' | 'connection' | 'task' | 'action';
  readonly payload: Readonly<Record<string, string | number | boolean>>;
  readonly visibility: 'public' | 'internal';
}

export interface MissionRecord extends MissionPlan {
  readonly number: number;
  readonly ballots: PublicMission['ballots'];
  readonly result: PublicMission['result'];
  readonly actions: readonly { readonly playerId: PlayerId; readonly action: MissionAction; readonly method: number | null }[];
}

/** Partida encerrada, com todos os segredos. Só o arquivo e a auditoria a recebem. */
export interface MatchRecord {
  readonly startedAt: number;
  readonly endedAt: number;
  readonly order: readonly PlayerId[];
  readonly infiltrators: readonly PlayerId[];
  readonly victory: Victory;
  /** Só as missões que chegaram a ter uma equipe votada. */
  readonly missions: readonly MissionRecord[];
  readonly tasksDone: Readonly<Record<PlayerId, number>>;
  readonly journal: readonly JournalEntry[];
}

export interface RecordedSeat {
  readonly id: PlayerId;
  readonly name: string;
  readonly profileId: string | null;
  readonly abandoned: boolean;
}

export interface FinishedMatch {
  readonly room: { readonly id: string; readonly code: string; readonly createdAt: number };
  readonly settings: RoomSettings;
  readonly record: MatchRecord;
  readonly seats: readonly RecordedSeat[];
}
