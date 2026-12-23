import { ACHIEVEMENT_GOALS, type AchievementKey, type Requirement, type TitleKey } from '@veil/game-config';
import type { LockedSlot } from '@veil/game-rules';
import type { ReportReason } from '@veil/shared';
import type { ApiError } from '../net/account-api';
import { optionLabels, slotLabels } from './strings';
import { emoteNames } from './strings-world';

export const titleNames: Record<TitleKey, string> = {
  recruit: 'Recruta',
  courier: 'Mensageiro',
  operative: 'Operativo',
  handler: 'Contato',
  legend: 'Lenda da célula',
  analyst: 'Analista',
  technician: 'Técnico',
  diplomat: 'Diplomata',
  veteran: 'Veterano',
};

export const achievementText: Record<AchievementKey, { readonly name: string; readonly goal: string }> = {
  first_operation: { name: 'Primeira operação', goal: 'Termine uma partida.' },
  free_cell: { name: 'Célula livre', goal: 'Vença pela Resistência.' },
  double_life: { name: 'Vida dupla', goal: 'Vença como infiltrado.' },
  clean_sweep: { name: 'Sem rastros', goal: 'Vença pela Resistência sem nenhuma missão fracassada.' },
  last_light: { name: 'Última luz', goal: 'Vença na quinta missão.' },
  gridlock: { name: 'Impasse', goal: 'Vença como infiltrado com cinco equipes rejeitadas seguidas.' },
  above_suspicion: { name: 'Acima de suspeita', goal: `Vença como infiltrado participando de ${ACHIEVEMENT_GOALS.missionsUnseen} missões.` },
  sharp_eye: { name: 'Olho clínico', goal: `Pela Resistência, rejeite toda equipe com infiltrado em uma partida com ao menos ${ACHIEVEMENT_GOALS.suspectTeams} delas.` },
  handy: { name: 'Mão na massa', goal: `Cumpra ${ACHIEVEMENT_GOALS.tasks} tarefas.` },
  regular: { name: 'Presença certa', goal: `Termine ${ACHIEVEMENT_GOALS.regular} partidas.` },
  veteran: { name: 'Veterano', goal: `Termine ${ACHIEVEMENT_GOALS.veteran} partidas.` },
  both_sides: { name: 'Os dois lados', goal: `Vença ${ACHIEVEMENT_GOALS.winsEachSide} vezes com cada facção.` },
};

export const requirementText = (requirement: Requirement): string =>
  'level' in requirement ? `nível ${requirement.level}` : `conquista “${achievementText[requirement.achievement].name}”`;

/** Nome de um item no formato de `itemId`. */
export function itemName(id: string): string {
  const [slot, key] = id.split('/') as [LockedSlot, string];
  if (slot === 'emote') return `Emote: ${(emoteNames as Record<string, string>)[key] ?? key}`;
  return `${slotLabels[slot]}: ${(optionLabels[slot] as Record<string, string>)[key] ?? key}`;
}

export const apiErrorText: Record<ApiError, string> = {
  INVALID_PAYLOAD: 'Confira os campos: há algo fora do formato.',
  RATE_LIMITED: 'Muitas tentativas. Aguarde alguns minutos.',
  ACCOUNTS_DISABLED: 'Este servidor está sem contas.',
  ACCOUNT_UNAVAILABLE: 'O servidor não conseguiu acessar as contas. Tente de novo em instantes.',
  EMAIL_TAKEN: 'Já existe uma conta com esse e-mail.',
  WRONG_CREDENTIALS: 'E-mail ou senha não conferem.',
  SIGN_IN_REQUIRED: 'Sua sessão terminou. Entre de novo.',
  ITEM_LOCKED: 'Esse item ainda não foi conquistado.',
  NAME_NOT_ALLOWED: 'Escolha outro codinome.',
  NOT_FOUND: 'Essa partida não foi encontrada.',
  UNREACHABLE: 'Não foi possível falar com o servidor.',
};

export const reportReasonNames: Record<ReportReason, string> = {
  offensive: 'Ofensa',
  harassment: 'Perseguição',
  cheating: 'Trapaça',
  sabotage_game: 'Atrapalhar de propósito',
  other: 'Outro',
};

const date = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
export const formatDate = (iso: string): string => date.format(new Date(iso));

export const accountStrings = {
  play: 'Jogar',
  playHint: 'Entra em uma sala aberta ou abre uma nova.',
  createHint: 'Sala fechada: só entra quem tem o código.',
  character: 'Personagem',
  profile: 'Perfil',
  visitor: 'visitante',
  level: (level: number) => `Nível ${level}`,
  levelShort: (level: number) => `nv. ${level}`,
  xp: (current: number, needed: number) => (needed === 0 ? 'Nível máximo' : `${current} de ${needed} XP`),
  back: 'Voltar',

  loading: 'Carregando…',
  unreachable: 'Sem resposta do servidor. Tentando de novo…',
  disabled: 'Este servidor está sem banco de dados: não há contas nem histórico. Você joga como visitante.',
  why: 'Com uma conta você guarda partidas, sobe de nível e libera itens de aparência. Nada disso muda as regras do jogo.',
  signIn: 'Entrar',
  signUp: 'Criar conta',
  haveAccount: 'Já tenho conta',
  noAccount: 'Ainda não tenho conta',
  email: 'E-mail',
  password: 'Senha',
  passwordHint: (min: number) => `Pelo menos ${min} caracteres. Uma frase serve bem.`,
  wrongPassword: 'A senha atual não confere.',
  noRecovery: 'Guarde a senha: ainda não há recuperação por e-mail.',
  signOut: 'Sair da conta',

  tabs: { stats: 'Estatísticas', achievements: 'Conquistas', history: 'Partidas', account: 'Conta' },
  title: 'Título',
  noTitle: 'Nenhum',
  played: 'Partidas',
  wins: 'Vitórias',
  winRate: 'Aproveitamento',
  total: 'Total',
  missionsJoined: 'Missões',
  tasksDone: 'Tarefas',
  abandoned: 'Abandonos',
  historyEmpty: 'Nenhuma partida ainda. As próximas aparecem aqui.',
  more: 'Mostrar mais',
  minutes: (ms: number) => `${Math.max(1, Math.round(ms / 60_000))} min`,
  players: (count: number) => `${count} jogadores`,
  won: 'Vitória',
  lost: 'Derrota',
  left: 'Abandonou',
  gained: (xp: number) => `+${xp} XP`,
  unlockedOn: (iso: string) => `Obtida em ${formatDate(iso)}`,

  changePassword: 'Trocar senha',
  currentPassword: 'Senha atual',
  newPassword: 'Senha nova',
  passwordChanged: 'Senha trocada. As outras sessões foram encerradas.',
  deleteAccount: 'Excluir conta',
  deleteWarning: 'Apaga a conta, o nível e os itens, sem volta. As partidas continuam no histórico dos outros, sem o seu nome.',
  deleteConfirm: 'Excluir para sempre',

  locked: (name: string, requirement: string) => `${name} exige ${requirement}. Só você está vendo.`,
  lockedVisitor: 'Itens trancados são conquistados jogando com uma conta.',

  rewardTitle: 'Para a sua conta',
  newAchievement: 'Conquista',
  newItem: 'Item liberado',

  muted: 'silenciado',
  mute: 'Silenciar',
  unmute: 'Voltar a ouvir',
  report: 'Denunciar',
  reportWhy: 'Motivo da denúncia',
  reportNote: 'As últimas mensagens que você leu vão junto.',
  roomOpen: 'Sala aberta',
  playerActions: (name: string) => `Opções sobre ${name}`,
} as const;
