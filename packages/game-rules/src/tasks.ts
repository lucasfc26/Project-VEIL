import type { MinigameKind } from '@veil/game-config';
import { shuffled, type RandomInt } from './match.js';

/** Ponto do mapa em que uma tarefa pode ser feita. */
export interface TaskStation {
  readonly id: string;
  readonly minigame: MinigameKind;
}

/** Sorteios refeitos quando alguém fica com dois minigames iguais. */
const ATTEMPTS = 40;

/**
 * Sorteia os pontos de cada integrante. Nenhum ponto se repete, e cada pessoa recebe minigames diferentes
 * se o mapa permitir. A distribuição não olha facção: a lista de tarefas de um infiltrado é como a de qualquer um.
 */
export function assignTasks<Id>(members: readonly Id[], stations: readonly TaskStation[], perMember: number, random: RandomInt): Map<Id, TaskStation[]> {
  if (stations.length < members.length * perMember) throw new RangeError(`São ${stations.length} pontos para ${members.length * perMember} tarefas`);
  let hands: TaskStation[][] = [];
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    hands = deal(members.length, stations, perMember, random);
    if (hands.every((hand) => new Set(hand.map(({ minigame }) => minigame)).size === hand.length)) break;
  }
  return new Map(members.map((member, i) => [member, hands[i] ?? []]));
}

/** Uma rodada por tarefa; cada pessoa pega o próximo ponto de um minigame que ainda não tem. */
function deal(people: number, stations: readonly TaskStation[], perMember: number, random: RandomInt): TaskStation[][] {
  const free = shuffled(stations, random);
  const hands: TaskStation[][] = Array.from({ length: people }, () => []);
  for (let round = 0; round < perMember; round++) {
    for (const hand of hands) {
      const fresh = free.findIndex(({ minigame }) => !hand.some((task) => task.minigame === minigame));
      hand.push(...free.splice(Math.max(0, fresh), 1));
    }
  }
  return hands;
}
