# Arquitetura técnica

## Visão geral

```mermaid
flowchart LR
  subgraph web[apps/web]
    kb[Teclado] --> pred[Predictor]
    pred --> scene[Cena Phaser]
    buf[SnapshotBuffer] --> scene
    store[Zustand] --> react[Menus e HUD em React]
  end
  subgraph server[apps/server]
    gw[GameGateway] --> room[GameRoom]
    mgw[MatchGateway] --> game[RoomGame e Match]
    wgw[WorldGateway] --> room
    room --- game
    room --- areas[Areas]
    areas --- world[RoomWorld e Environment, um por mapa]
    room --- chat[RoomChat]
    loop[RoomLoop 30 Hz] --> room
    room --> pub[RoomPublisher]
  end
  pred -- player:move --> gw
  pub -- world:snapshot 15 Hz --> buf
  pub -- world:snapshot 15 Hz --> pred
  pub -- room:roster e game:state --> store
  react -- comandos de partida --> mgw
```

| Pacote | Responsabilidade | Não pode depender de |
|---|---|---|
| `game-config` | Constantes e catálogos | Qualquer framework, Node, `shared` |
| `game-rules` | Regras puras e determinísticas | Phaser, NestJS, React, Socket.IO, Node, `shared` |
| `shared` | Protocolo, schemas, leitura de mapa, composição de personagem. Usa os tipos de enigma de `game-rules` | Phaser, NestJS |
| `ui` | Componentes React em pixel art | Estado do jogo |
| `apps/server` | Autoridade, salas, rede | `ui`, Phaser |
| `apps/web` | Renderização, entrada, interface | Código do servidor |

O ESLint impõe as duas primeiras linhas.

## Simulação

- **Passo fixo de 30 Hz**, igual no cliente e no servidor. Os dois executam a mesma função `stepBody`, e as
  posições são arredondadas em 1/32 px para chegarem ao mesmo valor.
- **O cliente envia intenção**, um comando por passo: `{ seq, dx, dy, run }`. Nunca posição nem velocidade.
- **O servidor aplica no ritmo real.** A `CommandQueue` dá um passo de crédito por tick, com reserva máxima de
  10 passos para absorver oscilação de rede. Enviar comandos demais não acelera ninguém.
- **Predição:** o próprio personagem responde na hora. A cada snapshot, o `Predictor` parte da posição
  confirmada, reaplica os comandos pendentes e dilui a diferença em alguns quadros.
- **Interpolação:** os outros jogadores aparecem cerca de 143 ms no passado, entre dois snapshots reais.
- **Um relógio para todas as salas** (`RoomLoop`), com correção de desvio. Se atrasar mais de cinco ticks, ele
  descarta o atraso e registra um aviso.

## Partida

- **`Match`** (`apps/server/src/match`) é a máquina de estados. Não conhece NestJS nem Socket.IO: recebe o relógio, o
  sorteio e quem está ausente, e por isso os testes percorrem partidas inteiras sem esperar o tempo real. As contas
  (equipe, votos, resultado, vitória) ficam em `game-rules`.
- **`RoomGame`** junta a sala de espera e a partida em andamento de uma sala.
- **Um só ponto de saída:** comandos apenas alteram a partida. A cada tick, o `RoomLoop` pergunta se algo mudou e o
  `RoomPublisher` envia a cada jogador a projeção pública e a privada dele.
- **No cliente**, a interface é função do último `game:state`. Só o rascunho da equipe e as escolhas ainda não
  confirmadas vivem na tela.

## Mundo interativo

- **Tipos em `OBJECT_KINDS`, exemplares no mapa.** O comportamento de "cadeira" ou "porta" é um dado em
  `game-config`; posição, texto e assento vêm das propriedades do objeto no Tiled. Um objeto novo não pede código.
- **`RoomWorld`** guarda o que muda em cada sala (portas, uso, evento). O mapa em si é imutável e compartilhado.
- **`GatedWorld`** soma as portas fechadas à colisão estática, nos dois lados da rede.
- **`Environment`** agenda os eventos com o mesmo relógio da sala. A aparência de cada um (`mood.ts`) é só do cliente.
- **Som** (`apps/web/src/audio`): Web Audio com quatro controles de volume, posição estéreo pela distância e som
  contínuo por ponto do mapa. Só reage ao que a tela também mostra, para não vazar informação.
- **Voz no futuro:** `chatAudience`, em `game-rules`, já responde quem ouve quem em cada canal.

## Operações

- **`Areas`** guarda os mundos de uma sala: a base, sempre, e o mapa da operação enquanto há equipe em missão. A cada
  tick ela compara a equipe em campo com o mapa de cada jogador e faz as viagens. Tudo o que o `RoomPublisher` envia
  sobre o mundo é separado por mapa.
- **`TaskBoard`** sorteia as tarefas entre os pontos do mapa, guarda os enigmas e confere as soluções.
- **Minigames em `game-rules`.** Cada tipo é um objeto com `create`, `check` e `solve`. O servidor cria e confere; o
  cliente desenha e usa as mesmas funções para mostrar o andamento; testes e bots usam `solve`.
- **No cliente**, cada tipo tem um componente em `screens/mission/minigames`. A cena do mundo recomeça a cada troca de
  mapa e carrega só o que falta: arquivo do mapa, tileset e imagens.
- **Operação nova:** entrada em `OPERATION_SPECS`, mapa com pontos dos três minigames e um ponto de decisão, tema do
  tileset e textos em `strings-mission.ts`. Os testes de `assets.test.ts` conferem se o mapa serve.

## Contas e arquivo de partidas

- **`Accounts`** e **`Sessions`** cuidam de cadastro, entrada e perfil, por HTTP. O jogo continua todo no Socket.IO: a
  conexão traz o mesmo cookie, e a conta vira o `SeatOwner` da vaga.
- **`MatchArchive`** recebe o registro quando a partida acaba e o grava em uma transação, fora do tick. A sala não espera
  o banco; a recompensa chega por `match:reward` quando ficar pronta.
- **Regras de progressão são puras** (`game-rules/progression.ts`): XP, níveis, conquistas e o que cada um pode usar. O
  cliente usa as mesmas funções para mostrar o que falta; quem decide é o servidor.
- **`Database` é opcional.** Sem `DATABASE_URL` tudo isso fica desligado e o jogo segue com visitantes.
- **No cliente**, `useIdentity` junta conta e visitante: as telas não precisam saber qual dos dois está jogando.

## Sessão e reconexão

Ao entrar, o jogador recebe um token aleatório guardado em `sessionStorage`, um por aba. Se a conexão cai, a
vaga fica reservada por 30 s e `room:resume` devolve posição e numeração. Abrir o mesmo token em outra conexão
encerra a anterior. Durante uma partida, a vaga dura até o fim dela.

As salas vivem na memória do processo. Ao receber o sinal de encerrar, o servidor recusa partidas novas e espera as
atuais por até `DRAIN_TIMEOUT_S`. Se ele cair, as salas somem, e o cliente volta ao menu com o aviso de vaga expirada.

## Renderização

- Resolução lógica próxima de 640x360, com zoom inteiro em pixels físicos (`computeViewport`). O campo de visão
  varia entre 540x300 e 760x428, para um monitor grande não dar vantagem.
- Personagens e objetos são ordenados pela linha de base; vergas de porta ficam na camada `AbovePlayer`.
- A iluminação soma as luzes visíveis em uma textura do tamanho da tela, multiplicada sobre a cena. O custo
  depende só das luzes em vista.
- O navegador congela páginas ocultas. O personagem para no servidor, e a cena continua quando a aba volta. Uma
  página recarregada em segundo plano só termina de carregar o cenário ao ser exibida.

## Decisões

| # | Decisão | Motivo |
|---|---|---|
| 1 | Phaser 3.90, não 4 | O documento de concepção pede Phaser 3 |
| 2 | `@Inject()` explícito em todo construtor NestJS | `tsx` e `vitest` não emitem metadados de decorators. Sem isso, a injeção falha só em execução |
| 3 | ESM em todo o monorepo | Um único formato de módulo entre cliente, servidor e ferramentas |
| 4 | Jogadores não colidem entre si | Evita bloqueio de portas por má-fé e divergência na predição |
| 5 | Tilesets embutidos no `.tmj`, colisão gravada no tile | O mapa é um arquivo só, e mover um móvel no Tiled move a colisão junto |
| 6 | `assets/` é a pasta pública do Vite | Uma cópia só da arte, usada por cliente, servidor (mapas) e ferramentas |
| 7 | Arte v1 gerada por código | Mantém proporção, paleta e alinhamento entre todas as camadas, 8 direções e 66 quadros. Cada arquivo pode ser trocado por arte final |
| 8 | React fora do laço do jogo | Snapshots vão direto à cena. Só estado de interface passa pelo Zustand |
| 9 | PostgreSQL com Prisma para contas e partidas encerradas; sem Redis | O estado das salas é de um processo só. Redis só se paga com mais de um |
| 10 | Versões com menos de um dia são recusadas (`minimumReleaseAgeStrict`) | Reduz o risco de pacote comprometido recém-publicado |
| 11 | TypeScript 5.9 | O `typescript-eslint` 8 exige versão menor que 6.1 |
| 12 | Um único evento `game:state` com o estado inteiro | Reconexão sem caso especial e nenhum resultado fora de ordem. Só sai quando algo muda. Medido em 6,4 KB com 10 jogadores, três missões e quatro rejeições em cada; o pior caso fica perto de 10 KB |
| 13 | A partida avança pelo tick da sala, sem `setTimeout` | Um só relógio, transições testáveis e nenhum temporizador órfão quando a sala fecha |
| 14 | Conteúdo dos documentos fica no cliente (`documents.ts`) | É ambientação, igual para todos. O mapa guarda só o identificador |
| 15 | Sons gerados por código, em WAV mono de 22 kHz | Originais do projeto, sem licença de terceiros e substituíveis arquivo a arquivo, como a arte |
| 16 | As tarefas da missão não afetam o resultado | O documento de concepção proíbe que o minigame decida ou denuncie. Elas criam comportamento observável, que é a matéria-prima da discussão |
| 17 | A troca de mapa é decidida pelo servidor, sem pedido do cliente | Elimina uma forma de atrasar a missão e um caso de autorização |
| 18 | Sessão em cookie com token opaco, sem JWT | Pode ser encerrada na hora, e nenhum script da página a lê |
| 19 | Banco opcional | Quem clona o projeto joga sem instalar nada, e uma mesa local não depende de Docker |
| 20 | Partida gravada só no fim, inteira | Nada em andamento é consultável, e não há estado pela metade no banco. O preço: se o processo cair, a partida se perde |
| 21 | Uma partida por ação, em tabelas, e não um JSON | Permite estatística, balanceamento e histórico com consultas comuns |
| 22 | Servidor de desenvolvimento com `node --watch`, não `tsx watch` | O `tsx` lê a entrada padrão; no Windows, isso trava o servidor quando ela é um pipe aberto |
| 23 | Snapshot igual para todos do mapa, com o `seq` de cada jogador | Uma serialização e um envio por mapa em vez de um por jogador: 40% menos CPU e metade da memória com 60 salas |
| 24 | `player:move` ligado direto ao socket, fora do NestJS | É de longe a mensagem mais frequente, e o caminho de RxJS do Nest custava mais que a simulação. Passa pelo mesmo limite e pelo mesmo schema |
| 25 | A atualização espera as partidas acabarem | As salas vivem na memória. Parar o servidor antes do Nginx mantém as conexões de quem ainda joga |
| 26 | Uma imagem só para servidor e migrations | Pesa mais, por levar o Prisma, mas a versão que migra é sempre a que roda |
| 27 | Prometheus opcional e só na própria máquina | Mede sem expor nada; o jogo não depende dele |

## Escala

Um processo usa um núcleo e atende até `MAX_ROOMS` salas (padrão 50). Medido em 23/12/2026 em um computador de mesa com
Windows, com clientes e servidor na mesma máquina, salas de 10, todos andando sem parar e partidas em curso:

| Salas | Jogadores | CPU (100% = um núcleo) | Memória | Intervalo entre snapshots, 99% em até | Passos perdidos |
|---:|---:|---:|---:|---:|---:|
| 20 | 200 | 36% | 239 MB | 80 ms | 0 |
| 60 | 600 | 72% | 353 MB | 83 ms | 0 |
| 80 | 800 | 99% | 386 MB | 79 ms | 0 |
| 110 | 1100 | 105% | 451 MB | 116 ms | 0 |

O intervalo ideal é 67 ms. A partir de 80 salas não sobra folga, e o padrão fica em cerca de metade do que aguentou.
Uma VPS pode render bem menos: meça com `pnpm --filter @veil/server load-test`.

Para mais de um processo será preciso rotear cada sala a um único dono; o adaptador Redis do Socket.IO sozinho não basta,
porque o estado da sala continuaria local.

## Convenções

- TypeScript `strict`, sem `any`; arquivos com no máximo 400 linhas úteis.
- Código em inglês; comentários, mensagens e documentação em português. Texto da interface fica em
  `apps/web/src/app/strings*.ts`.
- Dado externo (rede, mapa, ambiente) passa por schema zod na entrada.
- Regra de jogo nova nasce em `game-rules`, com teste, antes de chegar ao servidor.
