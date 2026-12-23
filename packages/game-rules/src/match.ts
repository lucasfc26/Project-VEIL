import { MATCH, OPERATIONS, RULES_BY_PLAYER_COUNT, type Faction, type MissionAction, type Operation } from '@veil/game-config';

/** Inteiro uniforme em [0, max). Vem de fora para as regras continuarem determinísticas nos testes. */
export type RandomInt = (max: number) => number;

export interface MissionPlan {
  readonly operation: Operation;
  readonly teamSize: number;
  readonly sabotagesToFail: number;
}

function rulesFor(playerCount: number) {
  const rules = RULES_BY_PLAYER_COUNT[playerCount];
  if (!rules) throw new RangeError(`Não há regras para ${playerCount} jogadores`);
  return rules;
}

export function infiltratorCount(playerCount: number): number {
  return rulesFor(playerCount).infiltrators;
}

/**
 * Quantidades aceitas em uma sala configurada. Infiltrados são sempre minoria e, onde a quarta missão
 * exige duas sabotagens, são pelo menos dois: com um só ela não poderia fracassar.
 */
export function infiltratorRange(playerCount: number): { min: number; max: number } {
  return { min: playerCount >= MATCH.doubleSabotageFrom ? 2 : 1, max: Math.floor((playerCount - 1) / 2) };
}

export function isValidInfiltratorCount(infiltrators: number, playerCount: number): boolean {
  const { min, max } = infiltratorRange(playerCount);
  return Number.isInteger(infiltrators) && infiltrators >= min && infiltrators <= max;
}

export function planMissions(playerCount: number): MissionPlan[] {
  const { teamSizes } = rulesFor(playerCount);
  return OPERATIONS.map((operation, index) => ({
    operation,
    teamSize: teamSizes[index] ?? 0,
    sabotagesToFail: index + 1 === MATCH.doubleSabotageMission && playerCount >= MATCH.doubleSabotageFrom ? 2 : 1,
  }));
}

export function shuffled<T>(items: readonly T[], random: RandomInt): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [result[i], result[j]] = [result[j] as T, result[i] as T];
  }
  return result;
}

export function assignFactions<T>(players: readonly T[], random: RandomInt, count = infiltratorCount(players.length)): Map<T, Faction> {
  const infiltrators = new Set(shuffled(players, random).slice(0, count));
  return new Map(players.map((player) => [player, infiltrators.has(player) ? 'infiltrator' : 'resistance']));
}

/** Equipe parcial é válida enquanto o líder escolhe; a proposta final precisa estar completa. */
export function isValidTeam<T>(team: readonly T[], players: readonly T[], size: number, complete: boolean): boolean {
  const unique = new Set(team);
  if (unique.size !== team.length || !team.every((member) => players.includes(member))) return false;
  return complete ? team.length === size : team.length <= size;
}

/** Preenche as vagas restantes por sorteio, quando o líder não conclui a proposta a tempo. */
export function completeTeam<T>(team: readonly T[], players: readonly T[], size: number, random: RandomInt): T[] {
  const others = shuffled(players.filter((player) => !team.includes(player)), random);
  return [...team, ...others].slice(0, size);
}

/** Próximo líder elegível na ordem da mesa. Sem ninguém elegível, a liderança não muda. */
export function nextLeader<T>(order: readonly T[], current: T, isEligible: (player: T) => boolean): T {
  const start = order.indexOf(current);
  for (let i = 1; i <= order.length; i++) {
    const candidate = order[(start + i) % order.length] as T;
    if (isEligible(candidate)) return candidate;
  }
  return current;
}

export interface Tally {
  readonly approve: number;
  readonly reject: number;
  readonly approved: boolean;
}

/** `null` é abstenção: não conta como voto válido. Empate, ou nenhum voto válido, rejeita. */
export function tallyVotes(votes: Iterable<boolean | null>): Tally {
  let approve = 0;
  let reject = 0;
  for (const vote of votes) {
    if (vote === true) approve++;
    else if (vote === false) reject++;
  }
  return { approve, reject, approved: approve > reject };
}

export function isActionAllowed(faction: Faction, action: MissionAction): boolean {
  return action === 'success' || faction === 'infiltrator';
}

/** `null` é quem não agiu a tempo, e conta como sucesso. */
export function resolveMission(actions: Iterable<MissionAction | null>, sabotagesToFail: number): { sabotages: number; success: boolean } {
  let sabotages = 0;
  for (const action of actions) if (action === 'sabotage') sabotages++;
  return { sabotages, success: sabotages < sabotagesToFail };
}

export interface Victory {
  readonly winner: Faction;
  readonly reason: 'missions' | 'rejections';
}

export function victoryOf(score: { successes: number; failures: number; rejections: number }): Victory | null {
  if (score.successes >= MATCH.missionsToWin) return { winner: 'resistance', reason: 'missions' };
  if (score.failures >= MATCH.missionsToWin) return { winner: 'infiltrator', reason: 'missions' };
  if (score.rejections >= MATCH.maxRejections) return { winner: 'infiltrator', reason: 'rejections' };
  return null;
}
