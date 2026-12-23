import { SABOTAGE_METHODS } from '@veil/game-config';
import { solvePuzzle } from '@veil/game-rules';
import { sealAction, type GameMap, type GameView, type MapObject, type MissionChoice, type MissionTask, type PlayerId } from '@veil/shared';
import { SABOTAGE_CHANCE, type BotSocket } from './bot-brain.js';

const REPLY_MS = 2000;

/** O que um integrante da equipe tem a fazer em um ponto da operação. */
export interface Errand {
  readonly object: MapObject;
  /** Quanto fica trabalhando antes de entregar. */
  readonly workMs: number;
  finish(socket: BotSocket): Promise<unknown>;
}

const between = (min: number, max: number): number => min + Math.random() * (max - min);

/** Próxima tarefa pendente ou, sem nenhuma, a ação secreta. `null` para quem não está em missão. */
export function nextErrand(map: GameMap, { state, self }: GameView, me: PlayerId): Errand | null {
  if (state.phase !== 'MISSION' || !self?.mission || self.action !== null || !state.team.includes(me)) return null;
  const { step } = state;
  const objectOf = ({ id }: MissionTask): MapObject | undefined => map.objects.find((object) => object.id === id);
  const task = self.mission.tasks.find(({ done }) => !done);
  const station = task && objectOf(task);
  if (task && station) {
    const answer = [...solvePuzzle(task.puzzle)];
    return { object: station, workMs: between(4000, 11_000), finish: (socket) => socket.timeout(REPLY_MS).emitWithAck('mission:solve', { step, taskId: task.id, answer }) };
  }
  const point = map.objects.find(({ kind }) => kind === 'DecisionPoint');
  if (!point) return null;
  const choice: MissionChoice =
    self.faction === 'infiltrator' && Math.random() < SABOTAGE_CHANCE ? { step, action: 'sabotage', method: Math.floor(Math.random() * SABOTAGE_METHODS) } : { step, action: 'success' };
  return { object: point, workMs: between(1200, 4000), finish: (socket) => socket.timeout(REPLY_MS).emitWithAck('mission:action', sealAction(choice)) };
}
