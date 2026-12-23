import type { Faction, MatchPhase, Operation } from '@veil/game-config';
import type { MatchOutcome } from '@veil/shared';
import type { Notice } from '../state/session.store';

const plural = (count: number, one: string, many: string): string => `${count} ${count === 1 ? one : many}`;

export const phaseNames: Record<MatchPhase, string> = {
  WAITING: 'Sala de espera',
  PREPARATION: 'Preparação',
  EXPLORATION: 'Exploração',
  TEAM_SELECTION: 'Escolha da equipe',
  DISCUSSION: 'Discussão',
  VOTING: 'Votação',
  MISSION: 'Missão',
  RESULTS: 'Resultado',
  FINISHED: 'Fim da partida',
};

export const operationNames: Record<Operation, string> = {
  BLACKOUT: 'Blackout',
  GHOST_NETWORK: 'Ghost Network',
  ECLIPSE: 'Eclipse',
  IRON_VEIL: 'Iron Veil',
  LAST_SIGNAL: 'Last Signal',
};

export const factionText: Record<Faction, { name: string; goal: string }> = {
  resistance: {
    name: 'Resistência',
    goal: 'Complete três missões. Há infiltrados na célula: observe, discuta e descubra quem são.',
  },
  infiltrator: {
    name: 'Infiltrado',
    goal: 'Faça três missões fracassarem, ou cinco equipes seguidas serem rejeitadas. Não seja descoberto.',
  },
};

export const outcomeText: Record<Faction, Record<MatchOutcome['reason'], string>> = {
  resistance: { missions: 'Três operações concluídas. A célula sobreviveu ao véu.', rejections: '' },
  infiltrator: {
    missions: 'Três operações sabotadas. O Diretório desmontou a célula.',
    rejections: 'Cinco equipes rejeitadas seguidas. A célula se desfez sozinha.',
  },
};

export const noticeText: Record<Notice, string> = {
  INVALID_PAYLOAD: 'O servidor não entendeu o comando.',
  RATE_LIMITED: 'Calma: comandos demais em pouco tempo.',
  NOT_IN_ROOM: 'Você não está mais nesta sala.',
  NOT_ALLOWED: 'Isso não é permitido agora.',
  STALE: 'Tarde demais: a fase já mudou.',
  ALREADY_DONE: 'Sua escolha já estava registrada.',
  INVALID_TEAM: 'Essa equipe não é válida.',
  NOT_ENOUGH_PLAYERS: 'Faltam jogadores para começar.',
  PLAYERS_NOT_READY: 'Nem todos estão prontos.',
  INVALID_SETTINGS: 'Essa configuração não vale para o número atual de jogadores.',
  OUT_OF_REACH: 'Chegue mais perto.',
  BUSY: 'Alguém já está usando.',
  BLOCKED: 'Há alguém no caminho.',
  UNAVAILABLE: 'Não há o que fazer aqui agora.',
  NOT_AT_POINT: 'Você precisa estar usando o ponto certo.',
  WRONG_ANSWER: 'Ainda não está certo.',
  REPORT_SENT: 'Denúncia enviada. Obrigado por avisar.',
  NO_REPLY: 'O servidor não respondeu. Tente de novo.',
  SERVER_RESTARTING: 'O servidor vai reiniciar. A partida em andamento segue até o fim.',
};

export const matchStrings = {
  ready: 'Estou pronto',
  notReady: 'Cancelar pronto',
  start: 'Iniciar partida',
  host: 'anfitrião',
  hostWaits: (name: string) => `Aguardando ${name} iniciar a partida.`,
  needPlayers: (missing: number) => `Faltam ${plural(missing, 'jogador', 'jogadores')} para começar.`,
  needReady: (missing: number) => `Aguardando ${plural(missing, 'jogador ficar pronto', 'jogadores ficarem prontos')}.`,
  invalidRules: (players: number) => `A quantidade de infiltrados escolhida não vale para ${players} jogadores.`,
  canStart: 'Todos prontos. Comece quando quiser.',
  startsIn: (seconds: number) => `A partida começa sozinha em ${seconds} s.`,
  restarting: 'O servidor vai reiniciar para uma atualização. Nenhuma partida nova começa agora.',

  mission: (number: number) => `Missão ${number}`,
  teamOf: (size: number) => `Equipe de ${size}`,
  needsTwo: 'Só fracassa com 2 sabotagens',
  rejections: (count: number, max: number) => `Rejeições seguidas: ${count} de ${max}`,
  leader: 'Líder',
  nextLeader: 'Próximo líder',

  yourIdentity: 'Sua identidade secreta',
  allies: 'Outros infiltrados',
  understood: 'Entendi',

  explore: 'Circule pela base. A próxima escolha de equipe começa quando todos estiverem prontos.',
  chooseTeam: (size: number) => `Escolha ${plural(size, 'integrante', 'integrantes')} para a missão.`,
  isChoosing: (name: string) => `${name} está escolhendo a equipe.`,
  propose: 'Propor equipe',
  proposedBy: (name: string) => `Equipe proposta por ${name}:`,
  discuss: 'Discutam a proposta. A votação abre quando todos estiverem prontos.',
  toVote: 'Pronto para votar',

  question: 'Esta equipe deve ir à missão?',
  approve: 'Aprovar',
  reject: 'Rejeitar',
  confirmVote: 'Confirmar voto',
  voteSaved: 'Voto registrado.',
  waitingVotes: (missing: number) => (missing === 0 ? 'Apurando…' : `Faltam ${plural(missing, 'voto', 'votos')}.`),
  approved: 'Equipe aprovada',
  rejected: 'Equipe rejeitada',

  yourAction: 'Escolha sua ação secreta. O resultado mostra quantas sabotagens houve e quais, nunca de quem.',
  succeed: 'Cumprir a missão',
  sabotage: 'Sabotar',
  confirmAction: 'Confirmar ação',
  loyalCannotSabotage: 'A Resistência não sabota a própria causa. Escolha cumprir a missão.',
  actionSaved: 'Ação registrada. Aguarde a equipe.',
  onMission: 'Em missão:',
  meanwhile: 'Enquanto isso, a base é de vocês. Bom momento para conversar com quem ficou.',
  actedCount: (acted: number, size: number) => `${acted} de ${size} já agiram.`,

  missionSuccess: 'Missão cumprida',
  missionFailure: 'Missão fracassada',
  sabotages: (count: number) => (count === 0 ? 'Nenhuma sabotagem.' : `${plural(count, 'sabotagem', 'sabotagens')} na equipe.`),
  methods: (names: readonly string[]) => `Sabotagem: ${names.join('; ')}.`,
  tasksDone: (done: number, total: number) => `Tarefas concluídas pela equipe: ${done} de ${total}.`,
  score: 'Placar',
  successes: 'Sucessos',
  failures: 'Fracassos',
  continue: 'Continuar',
  waitingReady: (ready: number, total: number) => `${ready} de ${total} prontos`,

  victory: 'Vitória',
  defeat: 'Derrota',
  winner: { resistance: 'A Resistência venceu', infiltrator: 'Os infiltrados venceram' },
  infiltratorsWere: 'Os infiltrados eram',
  backToLobby: 'Voltar à sala de espera',

  history: 'Histórico público',
  historyEmpty: 'Nenhuma votação ainda.',
  historyKey: 'Integrante da equipe proposta',
  abstained: 'não votou',
  onTeam: 'Na equipe',
  done: 'Já respondeu',
  seconds: (value: number) => `${value} s`,
} as const;
