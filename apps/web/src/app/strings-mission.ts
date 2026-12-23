import type { MinigameKind, Operation } from '@veil/game-config';

interface Sabotage {
  /** Como aparece para quem escolhe, depois de “Sabotar:”. */
  readonly action: string;
  /** Como aparece no resultado. */
  readonly trace: string;
}

interface OperationText {
  readonly goal: string;
  /** Na ordem de `SABOTAGE_METHODS`. */
  readonly sabotages: readonly Sabotage[];
}

export const operationText: Record<Operation, OperationText> = {
  BLACKOUT: {
    goal: 'Derrube a energia do quartel leste.',
    sabotages: [
      { action: 'alterar o circuito', trace: 'circuito alterado' },
      { action: 'interromper o equipamento', trace: 'equipamento interrompido' },
      { action: 'inserir uma falha', trace: 'falha inserida' },
    ],
  },
  GHOST_NETWORK: {
    goal: 'Entre na rede do Diretório sem deixar rastro.',
    sabotages: [
      { action: 'introduzir dados falsos', trace: 'dados falsos introduzidos' },
      { action: 'interromper a transmissão', trace: 'transmissão interrompida' },
      { action: 'alterar a configuração', trace: 'configuração alterada' },
    ],
  },
  ECLIPSE: {
    goal: 'Descubra o que é o programa VÉU.',
    sabotages: [
      { action: 'falsificar o relatório', trace: 'relatório falsificado' },
      { action: 'substituir o documento', trace: 'documento substituído' },
      { action: 'desviar a informação', trace: 'informação desviada' },
    ],
  },
  IRON_VEIL: {
    goal: 'Deixe a instalação militar fora de combate.',
    sabotages: [
      { action: 'rearmar o sistema', trace: 'sistema rearmado' },
      { action: 'trocar os controles', trace: 'controles trocados' },
      { action: 'danificar o equipamento', trace: 'equipamento danificado' },
    ],
  },
  LAST_SIGNAL: {
    goal: 'Ponha a mensagem no ar para todas as células.',
    sabotages: [
      { action: 'desviar a frequência', trace: 'frequência desviada' },
      { action: 'atrasar um canal', trace: 'canal atrasado' },
      { action: 'corromper a mensagem', trace: 'mensagem corrompida' },
    ],
  },
};

export const minigameText: Record<MinigameKind, { readonly name: string; readonly how: string }> = {
  circuit: { name: 'Conectar circuito', how: 'Gire as peças até a energia sair do outro lado.' },
  breakers: { name: 'Equilibrar a carga', how: 'Ligue as chaves que somam exatamente a carga pedida.' },
  panel: { name: 'Reconfigurar painel', how: 'Cada botão inverte a própria luz e as vizinhas. Acenda todas.' },
  cipher: { name: 'Decifrar código', how: 'Troque cada símbolo pelo número da tabela e some a chave. Passou de 9, fica só o último algarismo.' },
  sequence: { name: 'Ordenar pacotes', how: 'Toque nos pacotes do menor para o maior.' },
  search: { name: 'Localizar documento', how: 'Encontre a pasta que confere com o pedido em tudo.' },
  audit: { name: 'Analisar arquivo', how: 'Entrada menos saída dá o saldo. Marque a linha adulterada.' },
  compare: { name: 'Comparar registros', how: 'Marque as linhas em que a cópia difere do original.' },
  shutdown: { name: 'Desativar sistema', how: 'Observe a ordem das luzes e repita.' },
  tuning: { name: 'Ajustar frequência', how: 'Deixe a sua onda igual à recebida.' },
  sync: { name: 'Sincronizar sinais', how: 'Alinhe os pulsos dos três canais na marca central.' },
};

export const missionStrings = {
  operation: (name: string) => `Operação ${name}`,
  tasks: 'Suas tarefas',
  team: (done: number, total: number) => `Equipe: ${done} de ${total}`,
  toDecision: (room: string) => `Registre sua decisão no transmissor da célula: ${room}. A tarefa feita não decide por você.`,
  decideNow: 'Últimos segundos: decida daqui mesmo.',
  sabotage: (action: string) => `Sabotar: ${action}`,
  decisionTitle: 'Transmissor da célula',
  confirm: 'Conferir',
  wrong: 'Ainda não está certo. Tente de novo.',
  leave: 'Largar',
  leaveHint: 'E ou Esc para largar',
  clear: 'Limpar',

  input: 'Entrada',
  output: 'Saída',
  piece: (index: number) => `Peça ${index + 1}`,
  load: (value: number) => `${value} kW`,
  target: (sum: number, target: number) => `${sum} de ${target} kW`,
  light: (index: number) => `Luz ${index + 1}`,
  key: (shift: number) => `Chave: +${shift}`,
  message: 'Mensagem',
  packet: (value: number) => `Pacote ${value}`,
  replay: 'Ver de novo',
  watch: 'Observe…',
  yourTurn: 'Sua vez.',
  button: (index: number) => `Botão ${index + 1}`,
  wanted: 'Pedido',
  sector: (index: number) => `Setor ${'ABCD'[index] ?? '?'}`,
  year: (index: number) => String([1984, 1987, 1991, 1996][index] ?? '?'),
  seal: (index: number) => ['carimbo vermelho', 'carimbo âmbar', 'carimbo verde', 'carimbo azul'][index] ?? '?',
  received: 'Entrada',
  used: 'Saída',
  balance: 'Saldo',
  row: (index: number) => `Linha ${index + 1}`,
  original: 'Original',
  copy: 'Cópia',
  frequency: 'Frequência',
  amplitude: 'Amplitude',
  channel: (index: number) => `Canal ${index + 1}`,
} as const;
