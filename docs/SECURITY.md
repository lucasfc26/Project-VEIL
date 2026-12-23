# Segurança

Princípio: o cliente é uma tela com teclado. Ele pede; o servidor decide.

## Em vigor

| Ameaça | Proteção | Teste |
|---|---|---|
| Teleporte e velocidade alterada | O cliente envia só direção; a `CommandQueue` limita ao tempo real | `rooms.test.ts`, `command-queue.test.ts` |
| Posição ou campos forjados | Schemas estritos recusam campos a mais | `rooms.test.ts` |
| Repetição de comandos | `seq` crescente; repetidos são ignorados | `command-queue.test.ts` |
| Inundação de mensagens | Limite por conexão e grupo de eventos; desconexão após 600 recusas; mensagem de até 4 KB | `rooms.test.ts` |
| Site de terceiros abrindo conexão | A origem é conferida no handshake, porque CORS não cobre WebSocket | `rooms.test.ts` |
| Roubo de vaga | Token UUID aleatório, entregue só ao dono e nunca presente em roster ou snapshot | `rooms.test.ts` |
| Adivinhação de token ou sala | Resposta igual para sala inexistente e token errado em `room:resume` | `rooms.test.ts` |
| Nome com caracteres invisíveis | Lista de caracteres permitidos, normalização e tamanho máximo | `protocol.test.ts` |
| Usar objeto de longe, ocupado ou inexistente | Distância medida pela posição do servidor; um usuário por vez | `world.test.ts`, `room-world.test.ts` |
| Atravessar porta fechada | A porta faz parte da colisão do servidor | `world.test.ts` |
| Ler conversa alheia | O servidor escolhe os destinatários um a um, inclusive no histórico de quem reconecta | `chat.test.ts` |
| Falar no canal secreto sem ser infiltrado | Recusado e registrado no log | `chat.test.ts` |
| Texto com caracteres invisíveis ou inversores | Removidos antes de publicar; React escreve texto puro, sem HTML | `chat.test.ts` |
| Espiar a operação de fora da equipe | Snapshots, objetos, eventos, emotes e conversa são separados por mapa; quem está na base não recebe nada de lá | `mission.test.ts` |
| Resolver tarefa de outro, de longe ou sem resolver | O servidor sorteia o enigma, confere dono, posição e resposta | `mission.test.ts`, `match.test.ts` |
| Muitas conexões ou salas do mesmo endereço | Até 40 conexões por IP, no Nginx e no servidor; 20 salas seguidas, depois uma a cada 5 s | `operations.test.ts` |
| Escutar a rede entre o jogador e o servidor | HTTPS obrigatório em produção, com HSTS; HTTP só redireciona | Conferido à mão |
| Página de outro site ou script injetado | CSP sem scripts de fora, e o jogo não abre dentro de outra página | Conferido à mão |
| Invasão do processo do jogo | Contêiner sem root, somente leitura e sem privilégios; banco em rede sem saída para a internet | Conferido à mão |
| Dependência comprometida | Lockfile, scripts de instalação só para `esbuild` e recusa de versões com menos de um dia | nenhum |

## Contas

| Ameaça | Proteção | Teste |
|---|---|---|
| Vazamento do banco | Senha com scrypt (N=2¹⁵, r=8, p=3) e sal próprio; do token de sessão só fica o resumo | `accounts.test.ts` |
| Roubo de sessão por script | Cookie `HttpOnly`, `SameSite=Lax` e, em produção, `Secure` com prefixo `__Host-` | `accounts.test.ts` |
| Outro site agindo em nome do jogador (CSRF) | Toda escrita exige `Origin` autorizado, além do `SameSite` | `accounts.test.ts` |
| Adivinhar senhas | Limite por endereço e por conta; a conta segue protegida mesmo com muitos endereços | `accounts.test.ts` |
| Descobrir quem tem conta | A entrada dá a mesma resposta, no mesmo tempo, para e-mail inexistente e senha errada | `accounts.test.ts` |
| Forjar o endereço para escapar do limite | `X-Forwarded-For` só vale a partir dos proxies declarados em `TRUST_PROXY` | `client-ip.test.ts`, `accounts.test.ts` |
| Usar item, emote ou título não conquistado | O servidor confere contra o banco na edição, na entrada e em cada emote | `accounts.test.ts` |
| Fingir ser outra conta na sala | O nome vem do banco, não do pedido | `accounts.test.ts` |
| Ver a partida de outra pessoa | O histórico só responde a quem jogou, e nunca diz quem sabotou | `archive.test.ts` |

O cadastro revela se um e-mail já tem conta. Esconder isso exige confirmar o cadastro por e-mail, que ainda não existe.

## Convivência

- Nomes ofensivos são recusados e termos ofensivos saem cobertos do chat, inclusive para quem escreveu. O
  [filtro](../apps/server/src/moderation/term-filter.ts) é uma primeira barreira: não entende contexto.
- Silenciar vale na hora, só para quem silencia, e o servidor não avisa ninguém.
- A denúncia guarda as últimas mensagens que **o denunciante** podia ler. O canal secreto dos infiltrados não vai junto
  quando quem denuncia é da Resistência. Nenhuma punição é automática.

Conexões sem cabeçalho `Origin`, como as dos bots, são aceitas: esse cabeçalho protege usuários de navegador, não
autentica clientes.

## Segredos da partida

| Tipo | Destino |
|---|---|
| `Match` (estado interno) | Só o servidor. Fica em `apps/server`, fora de `shared`, para o cliente nem conseguir importá-lo |
| `PublicMatchState` | Todos da sala |
| `PrivatePlayerState` | Só aquele jogador: facção, aliados se for infiltrado, o próprio voto e a própria ação |

- `RoomPublisher` é o único ponto de saída, e as projeções são montadas campo a campo. Nada de espalhar o objeto
  interno com `...`.
- Votos e ações ficam no servidor até todos responderem ou o tempo acabar. A mesa vê *quem* já votou, nunca *o quê*;
  nas missões, vê só *quantos* já agiram.
- Só o próprio jogador recebe suas tarefas e enigmas. As tarefas são sorteadas sem olhar a facção.
- A forma da sabotagem aparece no resultado em ordem fixa, sem relação com a ordem ou o autor das ações.
- Sabotagem enviada por membro da Resistência é recusada no servidor e registrada no log.
- O registro completo da partida (`MatchAudit`) só é escrito depois do fim. Quem hospeda e joga na mesma máquina não
  descobre identidades lendo o console.

| Ameaça | Teste |
|---|---|
| Descobrir infiltrados pelo que o servidor envia | `match.privacy.test.ts` compara mesas com infiltrados diferentes: para a Resistência, são idênticas |
| Descobrir votos antes da revelação | `match.privacy.test.ts` compara mesas com votos diferentes |
| Agir por outro, fora de hora, duas vezes ou depois do fim | `match.test.ts` (unidade e integração) |
| Declarar a própria facção ou sabotar pela Resistência | `match.test.ts` em `shared` e no servidor |

**Respostas erradas não são punidas.** Um programa pode resolver as tarefas sozinho. Isso não dá vantagem: tarefas não
mudam o resultado, e a frequência é limitada como a dos demais comandos.

**O tamanho também é segredo.** O HTTPS esconde o conteúdo, mas quem captura o tráfego *de outro jogador* na mesma rede
ainda vê o comprimento de cada mensagem. Voto, ação secreta e parte privada do estado são completados até um tamanho
fixo ([`padding.ts`](../packages/shared/src/padding.ts)).

**Limite conhecido:** as mensagens do canal secreto só chegam aos infiltrados. Quem observasse a rede de dois jogadores
ao mesmo tempo poderia notar que ambos receberam algo quando os outros não receberam. Esconder isso exigiria enviar
mensagens falsas a todos; fica registrado, sem correção prevista.

## Lacunas conhecidas

O que ainda falta, e quando.

| Lacuna | Quando |
|---|---|
| Não há confirmação de e-mail nem recuperação de senha: dependem de um serviço de envio | Depois da 1.0 |
| Não há comando para suspender uma conta denunciada | Depois da 1.0 |
| Um ataque distribuído, com muitos endereços, ainda pode esgotar `MAX_ROOMS` | Depende de proteção do provedor |
| Ninguém de fora revisou a segurança | Antes de divulgar o jogo amplamente |
