import type { ChatChannel, ChatRange, Emote, EnvironmentEvent, ObjectKindName } from '@veil/game-config';
import type { MapObject } from '@veil/shared';

const verbs: Record<ObjectKindName, string | Readonly<Record<string, string>>> = {
  Door: { closed: 'Abrir', open: 'Fechar' },
  Locker: { closed: 'Abrir', open: 'Fechar' },
  Chair: 'Sentar',
  Document: 'Ler',
  ComputerTerminal: 'Usar',
  CommunicationConsole: 'Usar',
  SecurityCamera: 'Ver',
  ElectricalPanel: 'Consertar',
  Generator: 'Ligar',
  Machine: 'Usar',
  Passage: 'Entrar',
  DecisionPoint: 'Decidir',
};

/** Texto da dica de um objeto, conforme o estado dele. */
export function objectAction({ kind, label, task }: MapObject, state: string | undefined): string {
  const verb = task === null ? verbs[kind] : 'Trabalhar';
  return `${typeof verb === 'string' ? verb : (verb[state ?? ''] ?? 'Usar')}: ${label}`;
}

export const releaseAction = ({ kind, task }: MapObject): string => (kind === 'Chair' ? 'Levantar' : task === null ? 'Fechar' : 'Largar');

export const channelNames: Record<ChatChannel, string> = { global: 'Todos', proximity: 'Perto', secret: 'Infiltrados' };

export const chatRangeNames: Record<ChatRange, string> = { near: 'Curto', normal: 'Normal', far: 'Longo' };

export const emoteNames: Record<Emote, string> = {
  agree: 'Concordo',
  disagree: 'Discordo',
  question: 'Dúvida',
  alert: 'Atenção',
  laugh: 'Risada',
  suspect: 'Suspeita',
  celebrate: 'Comemorar',
  defeat: 'Desânimo',
  salute: 'Continência',
  hush: 'Silêncio',
  dance: 'Dançar',
};

export const eventText: Record<EnvironmentEvent, { title: string; hint: string }> = {
  POWER_OUTAGE: { title: 'Queda de energia', hint: 'Ligue o gerador da oficina ou religue o quadro de força no corredor.' },
  SECURITY_ALERT: { title: 'Alerta de segurança', hint: 'Desligue o alarme no arsenal.' },
  VENTILATION_FAILURE: { title: 'Falha na ventilação', hint: 'Conserte a ventilação no laboratório.' },
  BACKUP_GENERATOR: { title: 'Gerador reserva ligado', hint: 'A energia normal volta em instantes.' },
};

/** Fora da base não há o que consertar: o evento faz parte da operação. */
export const fieldEventHint: Record<EnvironmentEvent, string> = {
  POWER_OUTAGE: 'A energia da instalação caiu. Continue no escuro.',
  SECURITY_ALERT: 'A instalação percebeu a intrusão. Termine o que puder.',
  VENTILATION_FAILURE: 'A ventilação parou. Trabalhe rápido.',
  BACKUP_GENERATOR: 'A estação está funcionando com a energia reserva.',
};

export const worldStrings = {
  chat: 'Conversa',
  chatPlaceholder: 'Mensagem (Enter envia)',
  chatHint: 'Enter para conversar',
  chatEmpty: 'Ninguém falou ainda.',
  chatChannel: 'Canal da mensagem',
  chatSwitch: 'Tab troca o canal',
  emotes: 'Emotes',
  cameras: 'Central de câmeras',
  close: 'Fechar',
  closeHint: 'E ou Esc para fechar',
  loading: 'Preparando o cenário…',
  loadingFailed: 'Não foi possível carregar o cenário. Recarregue a página.',
  settings: 'Regras da sala',
  infiltrators: 'Infiltrados',
  official: (count: number | null) => (count === null ? 'Oficial' : `Oficial (${count})`),
  chatRange: 'Alcance da voz',
  environment: 'Eventos na base',
  on: 'Sim',
  off: 'Não',
} as const;
