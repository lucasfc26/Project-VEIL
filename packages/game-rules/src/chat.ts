import { type ChatChannel, type Faction, type MatchPhase } from '@veil/game-config';

/** Reuniões: a mesa toda conversa junta. Fora delas, só se ouve quem está perto. */
const MEETINGS: ReadonlySet<MatchPhase> = new Set(['WAITING', 'TEAM_SELECTION', 'DISCUSSION', 'VOTING', 'RESULTS', 'FINISHED']);

/** Canais em que este jogador pode falar agora. */
export function openChannels(phase: MatchPhase, faction: Faction | null): ChatChannel[] {
  const channels: ChatChannel[] = MEETINGS.has(phase) ? ['global', 'proximity'] : ['proximity'];
  // Com a partida encerrada as identidades são públicas e o canal secreto perde a razão de ser.
  if (faction === 'infiltrator' && phase !== 'FINISHED') channels.push('secret');
  return channels;
}

export interface Listener<Id> {
  readonly id: Id;
  /** Mapa em que está: a voz não chega de um a outro. */
  readonly mapId: string;
  readonly x: number;
  readonly y: number;
  readonly faction: Faction | null;
}

/** Quem recebe uma mensagem, incluindo o autor. Serve igualmente para uma futura conversa por voz. */
export function chatAudience<Id>(channel: ChatChannel, author: Listener<Id>, everyone: readonly Listener<Id>[], range: number): Id[] {
  const hears = (listener: Listener<Id>): boolean => {
    if (listener.id === author.id || channel === 'global') return true;
    if (channel === 'secret') return listener.faction === 'infiltrator';
    return listener.mapId === author.mapId && Math.hypot(listener.x - author.x, listener.y - author.y) <= range;
  };
  return everyone.filter(hears).map(({ id }) => id);
}
