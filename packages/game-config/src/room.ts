export const ROOM = {
  minPlayersToStart: 5,
  maxPlayers: 10,
  codeLength: 5,
  /** Sem 0/O, 1/I/L: o código é ditado por voz entre jogadores. */
  codeAlphabet: 'ABCDEFGHJKMNPQRSTUVWXYZ23456789',
  defaultMapId: 'headquarters',
} as const;

export const PLAYER_NAME = { minLength: 2, maxLength: 16 } as const;

/** Sala de espera. Em uma sala aberta, de desconhecidos, ninguém parado pode segurar os demais. */
export const LOBBY = {
  /** Contagem de uma sala aberta, a partir da mesa mínima. */
  autoStartMs: 60_000,
  /** Contagem com todos prontos: basta para alguém mudar de ideia. */
  autoStartReadyMs: 10_000,
  /** Quem acabou de entrar tem ao menos este tempo antes do começo. */
  autoStartAfterJoinMs: 20_000,
  /** Sem mexer em nada por este tempo, o jogador perde a vaga. */
  idleOpenMs: 180_000,
  /** Em sala fechada o anfitrião pode estar esperando os amigos: só sai quem esqueceu a página aberta. */
  idleClosedMs: 1_800_000,
} as const;
