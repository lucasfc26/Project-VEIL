# Protocolo de rede

Socket.IO, somente WebSocket no cliente. Os tipos e schemas em
[`protocol.ts`](../packages/shared/src/protocol.ts) e [`match.ts`](../packages/shared/src/match.ts), em `packages/shared/src`,
são a referência; esta página explica o uso.

Todo evento com payload passa por limite de frequência, validação de schema e autorização pela vaga que a conexão
ocupa. Os schemas são estritos: campos a mais invalidam a mensagem.

## Conexão

O cliente envia `auth: { protocol: PROTOCOL_VERSION }`. Um número diferente é recusado com `OUTDATED`, e a página se
recarrega para buscar a versão nova, no máximo uma vez por minuto. Aumente `PROTOCOL_VERSION` a cada mudança incompatível.

Cada endereço IP pode ter até 40 conexões e abrir 20 salas seguidas, depois uma a cada 5 segundos.

## Cliente para servidor

| Evento | Payload | Resposta | Limite por conexão |
|---|---|---|---|
| `room:quick` | `{ name, appearance, account }` | `Result<RoomSession>` | 6 seguidas, depois 1 a cada 2 s (somadas) |
| `room:create` | `{ name, appearance, account }` | `Result<RoomSession>` | idem |
| `room:join` | `{ code, name, appearance, account }` | `Result<RoomSession>` | idem |
| `room:resume` | `{ code, sessionToken }` | `Result<RoomSession>` | idem |
| `room:leave` | nenhum | nenhuma | sem limite; só age uma vez por entrada |
| `player:move` | `{ seq, dx, dy, run }` com `dx` e `dy` em -1, 0 ou 1 | nenhuma | 60 seguidas, 40 por segundo |
| `net:ping` | nenhum | confirmação | 4 seguidas, 1 por segundo |
| `room:ready` | `{ ready }` | `MatchReply` | 24 seguidas, 6 por segundo (somadas) |
| `room:configure` | `{ infiltrators, chatRange, environment, open }` | `MatchReply` | idem |
| `room:start` | nenhum | `MatchReply` | idem |
| `game:ready` | `{ step }` | `MatchReply` | idem |
| `team:propose` | `{ step, members, confirm }` | `MatchReply` | idem |
| `vote:cast` | `{ step, approve, pad }` | `MatchReply` | idem |
| `mission:solve` | `{ step, taskId, answer }`, com até 32 números de 0 a 255 | `MatchReply` | idem |
| `mission:action` | `{ step, action: 'success', pad }` ou `{ step, action: 'sabotage', method, pad }`, com `method` de 0 a 2 | `MatchReply` | idem |
| `player:interact` | `{ objectId }`; `null` larga o que está em uso | `WorldReply` | 8 seguidas, 4 por segundo |
| `player:emote` | `{ emote }` | `WorldReply` | 3 seguidas, depois 1 a cada 1,7 s |
| `chat:message` | `{ channel, text }` | `WorldReply` | 6 seguidas, 1 por segundo |
| `player:report` | `{ playerId, reason }` | `WorldReply` | 3 seguidas, depois 1 a cada 50 s |

Os limites ficam em [`rate-limiter.ts`](../apps/server/src/realtime/rate-limiter.ts).

`Result` é `{ ok: true, data }` ou `{ ok: false, error }`. Após 600 mensagens recusadas, a conexão é encerrada.

| Erro | Quando |
|---|---|
| `INVALID_PAYLOAD` | O formato não confere com o schema |
| `RATE_LIMITED` | Tentativas demais |
| `ROOM_NOT_FOUND` / `ROOM_FULL` / `NAME_TAKEN` | Entrada recusada pela sala |
| `SESSION_EXPIRED` | Token errado, vaga expirada ou sala encerrada; a resposta é igual nos três casos |
| `ALREADY_IN_ROOM` | A conexão já ocupa uma vaga |
| `MATCH_IN_PROGRESS` | A sala está no meio de uma partida |
| `SERVER_FULL` | Limite de salas do processo |
| `SERVER_RESTARTING` | O servidor está encerrando para uma atualização; vale também para começar partidas |
| `SIGN_IN_REQUIRED` / `ACCOUNT_UNAVAILABLE` | Pediu para entrar com a conta, mas a sessão não vale ou o banco não respondeu |
| `ITEM_LOCKED` / `NAME_NOT_ALLOWED` | Aparência com item não conquistado; nome recusado pelo filtro |

**`account: true`** pede para ocupar a vaga com a conta da sessão. A sessão vem do cookie enviado na abertura da
conexão, e o nome passa a ser o do perfil: o do pedido é ignorado. Se a conta já ocupa uma vaga na mesma sala, a nova
conexão a retoma. Com `false`, quem entra é visitante, mesmo tendo sessão.

**`room:quick`** entra na sala aberta mais cheia que ainda não começou e, se não houver, cria uma.

## Servidor para cliente

| Evento | Conteúdo | Frequência |
|---|---|---|
| `room:roster` | Lista pública: `id`, `name`, `appearance`, `connected`, `level`, `title` | Quando muda |
| `game:state` | `GameView`: `{ settings, state, self, pad }`: regras da sala, a parte pública e a do próprio destinatário | Quando muda |
| `world:enter` | `{ mapId, self, lastSeq, objects, environment }`, só a quem mudou de mapa | Na ida e na volta de uma operação |
| `world:objects` | `{ states, busy }`: estado de portas e armários, e o que está em uso | Quando muda |
| `world:event` | `{ event, remainingMs }`: evento ambiental em curso, ou `null` | Quando muda |
| `player:emote` | `{ playerId, emote }` | A cada emote |
| `chat:message` | `{ id, channel, from, name, text }`, só a quem pode ouvir | A cada mensagem |
| `world:snapshot` | `{ tick, players: [{ id, seq, x, y, facing, motion, activity? }] }` | 15 por segundo, `volatile` |
| `match:reward` | `{ matchId, xpGained, xp, achievements, items }`, só ao dono da conta | Quando a partida é gravada |
| `session:replaced` | nenhum | A sessão foi aberta em outra conexão |
| `room:removed` | nenhum | O jogador perdeu a vaga por ficar parado na sala de espera |
| `server:restarting` | nenhum | O servidor vai encerrar. A partida em curso continua até o fim |

`seq` é o último comando daquele jogador já aplicado; cada cliente usa o seu, e assim a mesma mensagem serve para o mapa
inteiro. O snapshot sai antes das outras mensagens do mesmo passo: por ser `volatile`, seria descartado se houvesse fila.

`sessionToken` só aparece na resposta ao
próprio dono; há um teste de integração para isso.

## Partida

`MatchReply` é `{ ok: true }` ou `{ ok: false, error }`. Ele só diz se o comando foi aceito: o novo estado chega por
`game:state`, a todos no mesmo tick.

| Erro | Quando |
|---|---|
| `NOT_ALLOWED` | A fase, o papel ou a facção não permitem a ação |
| `STALE` | O comando é de um passo anterior |
| `ALREADY_DONE` | Voto, ação ou pronto repetido |
| `NOT_AT_POINT` | O personagem não está usando o ponto da tarefa ou o de decisão |
| `WRONG_ANSWER` | A solução do minigame não confere |
| `INVALID_TEAM` | Tamanho errado, integrante repetido ou de fora da mesa |
| `NOT_ENOUGH_PLAYERS` / `PLAYERS_NOT_READY` | A partida ainda não pode começar |
| `NOT_IN_ROOM`, `INVALID_PAYLOAD`, `RATE_LIMITED` | Como nos demais eventos |

- **`step`** aumenta a cada troca de fase. Todo comando leva o passo em que foi decidido, para um clique atrasado não
  valer na fase seguinte.
- **`game:state` traz o estado inteiro**, e não a diferença. Quem reconecta ou perde uma mensagem fica em dia com a
  próxima, e `RoomSession.game` já entrega o estado na entrada.
- **Não há `game:phase`, `vote:result` nem `mission:result`**, sugeridos no documento de concepção. Fase, votos e
  resultado fazem parte do mesmo estado; eventos separados poderiam chegar em ordem diferente e contradizê-lo.
- **`remainingMs`** é o tempo restante no envio. O cliente conta a partir dele, sem depender de relógios iguais.
- **`pad`** são espaços que igualam o tamanho das mensagens secretas. O HTTPS esconde o conteúdo, não o comprimento.
  O cliente usa `sealVote` e `sealAction`. É proteção de quem envia: o servidor não confere o tamanho.
- **`startsInMs`**, na sala de espera, é o tempo até uma sala aberta começar sozinha, ou `null`.
- **`team:propose` com `confirm: false`** mostra à mesa a escolha em andamento.

## Movimento

```mermaid
sequenceDiagram
  participant C as Cliente
  participant S as Servidor
  C->>C: aplica o passo 41 na hora
  C->>S: player:move seq 41
  Note over S: próximo tick: aplica se houver crédito
  S-->>C: world:snapshot seq 41
  C->>C: parte da posição confirmada e reaplica 42 em diante
```

`seq` cresce sempre. Repetidos e fora de ordem são ignorados. Ao retomar a sessão, o cliente continua de `lastSeq`.

## Mundo

`WorldReply` é `{ ok: true }` ou `{ ok: false, error }`.

| Erro | Quando |
|---|---|
| `NOT_ALLOWED` | O canal está fechado para este jogador nesta fase |
| `OUT_OF_REACH` | Longe demais do objeto, pela posição do servidor |
| `BUSY` | Outra pessoa está usando o objeto |
| `BLOCKED` | Há alguém no vão da porta |
| `UNAVAILABLE` | O objeto não existe, só funciona durante outro evento ou é um ponto de operação sem nada a fazer |
| `NOT_IN_ROOM`, `INVALID_PAYLOAD`, `RATE_LIMITED` | Como nos demais eventos |

- **Usar um objeto** descarta os passos ainda não aplicados. O próprio jogador só se levanta quando o servidor confirma.
- **Portas** mudam a colisão. Cliente e servidor calculam os bloqueios com a mesma função, `closedGates`.
- **Mensagens** são enviadas conexão por conexão. Quem não pode ouvir não recebe nem o aviso de que houve conversa.
- **`RoomSession`** traz objetos, evento em curso e as mensagens que aquele jogador já podia ter lido.

- **Cada mapa é um mundo à parte.** Snapshot, objetos, evento, emotes e conversa por proximidade vão só a quem está no
  mesmo mapa.

## Operação

1. Aprovada a equipe, cada integrante recebe `world:enter` com o mapa da operação e, em seguida, `game:state` na fase
   `MISSION`. A parte privada dele, `self.mission`, traz as próprias tarefas com o enigma de cada uma e o andamento da equipe.
2. `player:interact` no ponto da tarefa abre o minigame. `mission:solve` entrega a solução, que o servidor confere.
3. `player:interact` no ponto de decisão e `mission:action` registram a ação secreta.
4. Com o resultado, chega outro `world:enter`, de volta à base.

A numeração de `player:move` continua entre os mapas: ao receber `world:enter`, o cliente segue do maior número entre
`lastSeq` e o último que enviou, porque comandos podem estar a caminho.

**Não há `mission:join`**, sugerido no documento de concepção. O servidor leva a equipe aprovada; um pedido do cliente só
acrescentaria um jeito de atrasar a missão ou de tentar entrar sem ter sido escolhido.

## API de contas

HTTP em `/api`, com JSON de até 8 KB. A sessão viaja em um cookie que scripts não leem, e toda escrita exige `Origin`
autorizado. Erros chegam como `{ error }`, com um dos códigos de
[`account.ts`](../packages/shared/src/account.ts).

| Rota | O que faz |
|---|---|
| `GET /api/session` | Diz se o servidor tem contas e quem está conectado |
| `POST /api/auth/register` | Cria a conta e já entra |
| `POST /api/auth/login`, `POST /api/auth/logout` | Entra e sai |
| `PATCH /api/me` | Muda nome, aparência ou título |
| `POST /api/me/password` | Troca a senha e encerra as outras sessões |
| `DELETE /api/me` | Exclui a conta, com a senha |
| `GET /api/me/stats` | Estatísticas |
| `GET /api/me/matches?before=ID` | Histórico, do mais recente ao mais antigo |
| `GET /api/me/matches/ID` | Uma partida em que a conta jogou |
