import { MISSION } from '@veil/game-config';
import { assignTasks, checkAnswer, createPuzzle, type Answer, type Puzzle, type RandomInt, type TaskStation } from '@veil/game-rules';
import type { MatchError, MissionBriefing, PlayerId, TaskProgress } from '@veil/shared';

interface Task {
  readonly id: string;
  readonly puzzle: Puzzle;
  done: boolean;
}

/** Tarefas individuais de uma operação. Não sabe de facções e não influi no resultado da missão. */
export class TaskBoard {
  private readonly tasks: ReadonlyMap<PlayerId, readonly Task[]>;

  constructor(team: readonly PlayerId[], stations: readonly TaskStation[], random: RandomInt) {
    const assigned = assignTasks(team, stations, MISSION.tasksPerMember, random);
    this.tasks = new Map([...assigned].map(([player, own]) => [player, own.map(({ id, minigame }) => ({ id, puzzle: createPuzzle(minigame, random), done: false }))]));
  }

  get progress(): TaskProgress {
    const all = [...this.tasks.values()].flat();
    return { done: all.filter(({ done }) => done).length, total: all.length };
  }

  isPending(player: PlayerId, taskId: string): boolean {
    return this.tasks.get(player)?.some(({ id, done }) => id === taskId && !done) ?? false;
  }

  solve(player: PlayerId, taskId: string, answer: Answer): MatchError | null {
    const task = this.tasks.get(player)?.find(({ id }) => id === taskId);
    if (!task) return 'NOT_ALLOWED';
    if (task.done) return 'ALREADY_DONE';
    if (!checkAnswer(task.puzzle, answer)) return 'WRONG_ANSWER';
    task.done = true;
    return null;
  }

  /** Só as tarefas da própria pessoa, e o andamento da equipe em números. */
  viewFor(player: PlayerId): MissionBriefing | null {
    const own = this.tasks.get(player);
    return own ? { tasks: own.map(({ id, puzzle, done }) => ({ id, puzzle, done })), team: this.progress } : null;
  }
}
