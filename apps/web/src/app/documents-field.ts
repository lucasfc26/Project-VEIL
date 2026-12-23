import type { GameDocument } from './documents';

/** O que se encontra para ler nas instalações do Diretório. */
export const fieldDocuments: Readonly<Record<string, GameDocument>> = {
  'plant-shift': {
    title: 'Registro de turno',
    body: [
      '03h10. Oscilação no transformador 2. Chamado aberto pela nona vez.',
      '03h40. O supervisor mandou anotar que não houve oscilação.',
      '04h00. Não houve oscilação.',
    ],
  },
  'command-orders': {
    title: 'Ordem do dia',
    body: [
      'Todo visitante sem crachá é um exercício até prova em contrário.',
      'O alarme do arsenal toca sozinho desde quinta. Não reajam antes do terceiro toque.',
      'Assinado pelo coronel, que não estava aqui na quinta.',
    ],
  },
  'patrol-roster': {
    title: 'Escala de patrulha',
    body: [
      'Doca: dois soldados. Corredor: um. Casa de geradores: ninguém, por economia.',
      'Alteração a lápis: “corredor: ninguém”.',
      'A letra do lápis não é de ninguém do quartel.',
    ],
  },
  'relay-map': {
    title: 'Mapa de repetidoras',
    body: [
      'Quarenta e uma torres. Nove apagadas de propósito, para poupar energia.',
      'As nove apagadas formam uma linha reta até a fronteira.',
      'Quem desligou sabia o que estava desenhando.',
    ],
  },
  'numbers-station': {
    title: 'Rádio antigo',
    body: [
      '“...sete, sete, dois. Sete, sete, dois. Fim da mensagem.”',
      'A voz é de criança. A gravação tem trinta anos.',
      'Ninguém achou o botão que desliga.',
    ],
  },
  'station-log': {
    title: 'Diário da estação',
    body: [
      'Dia 212. O túnel inundou até o segundo degrau.',
      'Dia 213. Transmiti o hino às seis, como manda o regulamento. Sem microfone aberto, como mando eu.',
      'Dia 214. Se alguém vier, a chave do transmissor é a de sempre.',
    ],
  },
  'lab-board': {
    title: 'Quadro de fórmulas',
    body: [
      'VÉU, terceira versão: “o indivíduo repete a notícia como se fosse lembrança”.',
      'Dose por metro cúbico de ar, sublinhada duas vezes.',
      'No canto, em outra letra: “e quem respira do lado de cá do vidro?”',
    ],
  },
  'trial-report': {
    title: 'Relatório de ensaio',
    body: [
      'Grupo A recebeu a verdade. Grupo B recebeu o comunicado oficial.',
      'Depois de nove dias, os dois grupos contavam a mesma história.',
      'Conclusão: “eficaz”. Recomendação: “ampliar para a cidade”.',
    ],
  },
  'staff-notices': {
    title: 'Avisos internos',
    body: [
      'É proibido abrir as janelas. É proibido comentar que não há janelas.',
      'A festa de fim de ano está confirmada. Presença verificada na porta.',
      'Perdeu-se um crachá. Quem achar não deve usar.',
    ],
  },
};
