import { fieldDocuments } from './documents-field';

export interface GameDocument {
  readonly title: string;
  /** Um item por parágrafo ou linha. */
  readonly body: readonly string[];
}

/** Textos do universo do jogo, por identificador usado na propriedade `document` do mapa. */
export const documents: Readonly<Record<string, GameDocument>> = {
  ...fieldDocuments,
  'dossier-blackout': {
    title: 'Operação Blackout',
    body: [
      'Alvo: a usina que alimenta o quartel do Diretório no distrito leste.',
      'Sem energia, as portas do quartel abrem no manual e as câmeras ficam cegas por onze minutos.',
      'A equipe precisa ser pequena. Uma única mão errada no quadro de força, e a rede volta antes da hora.',
    ],
  },
  'dossier-ghost-network': {
    title: 'Operação Ghost Network',
    body: [
      'Alvo: o centro de dados do governo.',
      'Queremos um fantasma dentro da rede deles: ler tudo, não tocar em nada.',
      'Se alguém plantar dados falsos na transmissão, passaremos meses acreditando neles.',
    ],
  },
  'dossier-eclipse': {
    title: 'Operação Eclipse',
    body: [
      'Alvo: o laboratório de pesquisa e o arquivo do terceiro andar.',
      'O Diretório testa um programa chamado VÉU. Não sabemos o que ele faz. Os relatórios sabem.',
      'Confiram cada pasta. Um relatório trocado vale mais para eles do que um guarda.',
    ],
  },
  'dossier-iron-veil': {
    title: 'Operação Iron Veil',
    body: [
      'Alvo: a instalação militar do vale.',
      'É a operação mais cara: muita gente, muito ferro, pouca margem.',
      'Com a célula grande, o plano aguenta uma sabotagem. Duas, não.',
    ],
  },
  'dossier-last-signal': {
    title: 'Operação Last Signal',
    body: [
      'Alvo: a estação subterrânea de transmissão.',
      'Uma mensagem, noventa segundos, todas as células do país ao mesmo tempo.',
      'Se chegarmos até aqui, é porque alguém nesta mesa mereceu confiança.',
    ],
  },
  manifesto: {
    title: 'Manifesto da célula',
    body: [
      'O Diretório não caiu do céu. Foi aceito, um carimbo de cada vez.',
      'Nós somos a parte que não assinou.',
      'Regra um: ninguém trabalha sozinho. Regra dois: ninguém é acusado em silêncio. Regra três: a dúvida se diz em voz alta, na mesa.',
    ],
  },
  'notice-board': {
    title: 'Mural do corredor',
    body: [
      'Quem usou a oficina ontem deixou o ferro de solda ligado. De novo.',
      'Faltam duas latas de café no depósito. Isto não é acusação. Ainda.',
      'Se a energia cair: gerador na oficina, quadro de força no fim do corredor.',
      'O túnel do dormitório sai no arsenal. Não contem para quem ronca.',
    ],
  },
  'duty-roster': {
    title: 'Quadro de tarefas',
    body: [
      'Segunda: ronda dos filtros de ar. Painel no laboratório.',
      'Quarta: teste das câmeras. Alguém girou a do depósito para a parede, e não fui eu.',
      'Sexta: contagem do arsenal. Os números precisam bater desta vez.',
    ],
  },
  'field-map': {
    title: 'Mapa da cidade',
    body: [
      'Os distritos em cinza estão sob toque de recolher às 21h.',
      'Linha pontilhada: túneis do metrô antigo, ainda secos.',
      'Cruz vermelha: postos do Diretório. Há três a mais do que na semana passada.',
    ],
  },
  'intercept-harbor': {
    title: 'Interceptação 0417, porto',
    body: [
      '“...carga confirmada para o cais seis. Repito, seis.”',
      '“E a célula do subsolo?”',
      '“Continua no lugar. Nossa gente está lá dentro.”',
      'Anotação à mão: “nossa gente”, no plural.',
    ],
  },
  'intercept-patrol': {
    title: 'Interceptação 0422, patrulha',
    body: [
      '“Patrulha três, nada nos túneis.”',
      '“Olhem de novo.”',
      '“Senhor, com todo o respeito, já olhamos. Só se alguém abrir a porta para nós.”',
    ],
  },
  'cipher-book': {
    title: 'Livro de cifras',
    body: [
      'A chave muda toda noite. A de hoje é a primeira palavra do manifesto.',
      'Nunca transmita duas vezes na mesma frequência.',
      'Se a resposta vier rápido demais, não é um dos nossos.',
    ],
  },
  diary: {
    title: 'Diário sem nome',
    body: [
      'Noite 40. Aprendi a dormir com o barulho do gerador.',
      'Hoje alguém perguntou de onde eu vim. Respondi o de sempre. Vi que não acreditou.',
      'Também não acredito em quem pergunta demais.',
    ],
  },
  'lab-notes': {
    title: 'Quadro do laboratório',
    body: [
      'As plantas crescem com a luz dos tanques: ar limpo para nove dias sem abrir a escotilha.',
      'Se a ventilação falhar, são quarenta minutos até a fumaça da oficina chegar aqui.',
      'Meta: doze dias.',
    ],
  },
  'lab-analysis': {
    title: 'Análises',
    body: [
      'Amostra 11: tinta de carimbo oficial, lote deste mês.',
      'Encontrada em uma caneca do refeitório.',
      'Conclusão: inconclusivo. Todo mundo usa a mesma caneca.',
    ],
  },
  'directory-intel': {
    title: 'Dados capturados do Diretório',
    body: [
      'Manual de infiltração, página 3: “Vote com a maioria até o momento em que isso importar.”',
      'Página 7: “Ajude nas duas primeiras missões. A confiança é a sua melhor ferramenta.”',
      'Página 12: arrancada.',
    ],
  },
};
