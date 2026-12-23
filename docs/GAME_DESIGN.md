# Game design

Regras que a implementação deve seguir. Mudou a regra, mudam este documento e os testes no mesmo commit.

**Implementado hoje:** a base completa, a partida inteira, da sala de espera à vitória, e as cinco operações, cada uma
com mapa, tarefas e minigames próprios.

## Premissa

O Diretório controla as cidades. Os jogadores formam uma célula da Resistência, mas alguns são agentes
infiltrados. Todos precisam executar operações juntos sem saber em quem confiar. Tensão, blefe e investigação
são o centro do jogo; a habilidade nos minigames nunca substitui a dedução.

## Facções

| | Resistência | Infiltrados |
|---|---|---|
| Objetivo | 3 missões bem-sucedidas | 3 missões fracassadas ou 5 equipes rejeitadas seguidas na mesma rodada |
| Sabe quem é quem? | Não | Conhece os outros infiltrados |
| Ação secreta | Só sucesso | Sucesso ou sabotagem |

Ninguém é eliminado. A aparência nunca indica facção: todos usam o mesmo catálogo cosmético.

## Tabelas

| Jogadores | Infiltrados | M1 | M2 | M3 | M4 | M5 | Sabotagens para a M4 falhar |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 5 | 2 | 2 | 3 | 2 | 3 | 3 | 1 |
| 6 | 2 | 2 | 3 | 4 | 3 | 4 | 1 |
| 7 | 3 | 2 | 3 | 3 | 4 | 4 | 2 |
| 8 | 3 | 3 | 4 | 4 | 5 | 5 | 2 |
| 9 | 3 | 3 | 4 | 4 | 5 | 5 | 2 |
| 10 | 4 | 3 | 4 | 4 | 5 | 5 | 2 |

Nas demais missões, uma sabotagem basta.

## Fases

```mermaid
stateDiagram-v2
  [*] --> WAITING
  WAITING --> PREPARATION: anfitrião inicia (5 a 10 jogadores)
  PREPARATION --> EXPLORATION: identidades entregues
  EXPLORATION --> TEAM_SELECTION
  TEAM_SELECTION --> DISCUSSION: líder propõe
  DISCUSSION --> VOTING
  VOTING --> MISSION: aprovada
  VOTING --> TEAM_SELECTION: rejeitada, próximo líder
  VOTING --> FINISHED: 5ª rejeição seguida
  MISSION --> RESULTS
  RESULTS --> EXPLORATION: ninguém venceu
  RESULTS --> FINISHED: 3 sucessos ou 3 fracassos
```

O servidor controla todas as transições. Cada uma valida estado atual, participantes, permissão, tempo e
condição de vitória.

| Fase | Tempo | Termina antes quando |
|---|---:|---|
| Preparação | 20 s | Todos se dizem prontos |
| Exploração | 60 s | Todos se dizem prontos |
| Escolha da equipe | 60 s | O líder confirma |
| Discussão | 120 s | Todos se dizem prontos |
| Votação | 30 s | Todos votam |
| Votos revelados | 10 s | Todos se dizem prontos |
| Missão | 150 s | A equipe inteira registra a ação secreta |
| Resultado | 20 s | Todos se dizem prontos |
| Fim da partida | 120 s | Todos se dizem prontos |

"Todos" são os jogadores presentes: quem caiu há mais de 30 s não é esperado. Os tempos ficam em `PHASE_MS`, em
`packages/game-config/src/match.ts`, e ainda não foram balanceados com jogadores reais.

**Sala de espera.** O anfitrião é o jogador mais antigo ainda conectado. Ele inicia com 5 a 10 jogadores, todos
conectados e prontos. A ordem da mesa, o primeiro líder e as identidades são sorteados a cada partida.

**Votação.** Secreta e simultânea. Aprova com maioria absoluta dos votos válidos; empate rejeita. A rejeição
passa a liderança ao próximo jogador. O contador de rejeições zera quando uma equipe é aprovada.

**Missão.** Só a equipe entra na área operacional; o servidor a leva para lá e a traz de volta. Cada integrante
registra uma ação secreta, separada do desempenho nos minigames. O servidor calcula e divulga o resultado coletivo,
sem dizer quem fez o quê. Veja [Operações](#operações).

## Operações

A partida tem sempre cinco missões, nesta ordem. Cada operação tem mapa próprio.

| Operação | Objetivo | Mapa | Minigames | Evento na metade das tarefas |
|---|---|---|---|---|
| BLACKOUT | Cortar a energia do quartel | Usina: controle, geradores, subestação, transformadores | Circuito, carga, painel | `POWER_OUTAGE` |
| GHOST NETWORK | Entrar na rede do Diretório | Centro de dados: servidores, controle de rede, arquivo de fitas | Código, circuito, pacotes | `SECURITY_ALERT` |
| ECLIPSE | Descobrir o programa VÉU | Laboratório, arquivo, segurança, escritório | Documento, análise, comparação | `VENTILATION_FAILURE` |
| IRON VEIL | Tirar a base militar de combate | Arsenal, centro de controle, vigilância, geradores | Desativação, painel, carga | `SECURITY_ALERT` |
| LAST SIGNAL | Transmitir às outras células | Transmissão, antenas, comunicações | Frequência, sincronia, pacotes | `BACKUP_GENERATOR` |

### Durante a missão

1. **Tarefas.** Cada integrante recebe duas, de tipos diferentes, em pontos do mapa. Só ele vê quais são as suas e só
   ele pode abri-las. Errar não custa nada além de tempo: 1,5 s e o minigame recomeça.
2. **Decisão.** No transmissor da célula, um em cada mapa, o integrante escolhe entre cumprir e sabotar. Nos últimos
   20 s a escolha pode ser feita de qualquer lugar, para ninguém perdê-la por estar longe.
3. **Fim.** A missão termina quando todos decidiram ou quando o tempo acaba.

### O que as tarefas fazem, e o que não fazem

- **Não mudam o resultado.** Só a ação secreta decide. Quem terminou tudo pode sabotar; quem não terminou nada pode
  cumprir. O formulário é o mesmo para as duas facções.
- **Servem à dedução.** O resultado mostra quantas a equipe concluiu. Dentro do mapa, todos se veem: quem ficou parado,
  quem esteve longe do transmissor, quem decidiu cedo demais. Isso é assunto para a discussão, não prova.
- **O infiltrado resolve as mesmas tarefas.** Deixar de fazê-las é escolha dele, e um risco.

### Sabotagem

Quem sabota escolhe uma de três formas, próprias de cada operação (na BLACKOUT: alterar o circuito, interromper o
equipamento, inserir uma falha). Todas valem o mesmo. O resultado mostra as formas usadas, fora da ordem em que
aconteceram e sem autor.

### Quem ficou na base

Continua com a base inteira e a conversa por proximidade. Não recebe posições, objetos, eventos nem mensagens da área
da operação; sabe só quantos já decidiram. Eventos ambientais podem acontecer na base durante a missão.

## Base da Resistência

Dez ambientes: Operações, Comunicações, Oficina, Laboratório, Arsenal, Corredor Central, Dormitórios, Refeitório,
Entrada Subterrânea e Depósito. Um túnel de serviço liga os Dormitórios ao Arsenal.

### Objetos

`E`, ou um clique, usa o objeto ao alcance (28 px). Um objeto só pode ser usado por uma pessoa de cada vez.

| Tipo | Efeito | Duração |
|---|---|---|
| Porta, armário | Alterna entre aberto e fechado. A porta não fecha com alguém no vão | Instantâneo |
| Cadeira, banco, sofá | Senta; andar levanta | Até se mexer |
| Documento, terminal, console | Abre um texto | Até se mexer |
| Central de câmeras | Mostra outras salas | Até se mexer |
| Quadro de força, gerador, ventilação, alarme | Resolve o evento correspondente | 4 a 5 s sem se mexer |
| Máquina | Só animação | 2 s |
| Passagem | Leva à outra ponta do túnel | 0,7 s |

### Eventos ambientais

Na base, acontecem sozinhos na sala de espera, na exploração e durante as missões, um por vez, com 35 a 80 s de intervalo. São iguais para todos e
**nenhum muda uma regra da partida**. O anfitrião pode desligá-los.

| Evento | Aparência | Como resolver | Dura no máximo |
|---|---|---|---:|
| `POWER_OUTAGE` | Só a luz de emergência | Quadro de força, ou ligar o gerador da oficina | 45 s |
| `BACKUP_GENERATOR` | Luz auxiliar âmbar | Só começa quando alguém liga o gerador no apagão | 30 s |
| `SECURITY_ALERT` | Giroflex vermelho e sirene | Painel de alarme | 25 s |
| `VENTILATION_FAILURE` | Fumaça | Painel da ventilação | 40 s |

## Comunicação

| Canal | Quem ouve | Quando |
|---|---|---|
| `global` (Todos) | A mesa | Sala de espera, escolha da equipe, discussão, votação, resultado e fim |
| `proximity` (Perto) | Quem está a até 160 px; o anfitrião pode mudar para 96 ou 256 | Sempre |
| `secret` (Infiltrados) | Só infiltrados | Durante a partida, até o fim dela |

Mensagens têm até 160 caracteres. Falar em voz alta faz o personagem gesticular; falar no canal secreto não deixa
nenhum sinal. Há onze emotes (`Q`), vistos por todos; três precisam ser
conquistados. Termos ofensivos saem cobertos do chat, e qualquer jogador pode ser silenciado ou denunciado pela lista da
célula.

## Regras da sala

O anfitrião pode mudar, na sala de espera:

| Regra | Padrão | Opções |
|---|---|---|
| Infiltrados | A quantidade oficial | De 1 (2 com sete ou mais jogadores) até a maior minoria possível |
| Alcance da voz | Normal | Curto, normal, longo |
| Eventos na base | Sim | Sim, não |
| Sala aberta | Não | Sim: o JOGAR de outras pessoas pode trazê-las para cá |

Mudar uma regra desfaz os "prontos": ninguém começa sob regras que não viu. Com sete ou mais jogadores o mínimo é
de dois infiltrados, porque a quarta missão exige duas sabotagens.

## Contas e progressão

Dá para jogar sem conta. Com ela, o servidor guarda partidas, estatísticas, nível e itens. **Nada disso muda uma regra, um
tempo ou uma informação da partida, e nenhum item indica facção.**

| XP | Quanto |
|---|---:|
| Terminar uma partida | 100 |
| Vencer | 50 |
| Cada missão de que participou | 10 |
| Conquista | 50 a 250, uma vez |

O XP não depende das tarefas feitas nem da ação secreta: se dependesse, a recompensa diria aos outros como jogar. Quem
abandona fica com a partida no histórico e sem XP. O nível 2 pede 200 XP, cada nível seguinte pede 50 a mais, e o último
é o 50.

As doze conquistas, os itens e o que cada um exige estão em
[`progression.ts`](../packages/game-config/src/progression.ts). O editor deixa provar um item trancado, só na própria
tela, e diz o que falta.

## Menu e salas

- **Jogar** leva à sala aberta mais cheia que ainda não começou, ou abre uma.
- **Criar sala** abre uma fechada: só entra quem tem o código.
- **Sala aberta começa sozinha**: com cinco ou mais jogadores, em 60 segundos, ou em 10 se todos estiverem prontos. Quem
  acaba de entrar tem ao menos 20 segundos. Assim, um anfitrião parado não segura uma mesa de desconhecidos.
- **Quem fica parado** na sala de espera perde a vaga: em 3 minutos na sala aberta, em 30 na fechada.
- O histórico de uma conta mostra facções, equipes e votos das partidas que ela jogou. Quem sabotou continua em segredo.

## Casos que o documento de concepção não define

Adotados na Etapa 3. Mudar qualquer um exige mudar o teste correspondente.

| Situação | Regra |
|---|---|
| Jogador não vota a tempo | Abstenção: não conta como voto válido. Sem nenhum voto válido, a equipe é rejeitada |
| Líder não propõe a tempo | O servidor mantém quem o líder já escolheu e completa por sorteio. Pular a vez permitiria forçar rejeições por inércia |
| Tarefas não concluídas | Não têm efeito no resultado; aparecem só na contagem da equipe |
| Integrante cai no meio da missão | Volta ao mesmo lugar da operação se reconectar; se não, vale a regra de quem não age a tempo |
| Integrante não age na missão a tempo | Conta como sucesso, e ninguém é informado de que houve omissão |
| Jogador cai durante a partida | A vaga fica reservada até o fim da partida. Depois de 30 s, a mesa deixa de esperar por ele e pula sua liderança |
| Jogador sai pelo menu durante a partida | A cadeira continua na mesa, porque a quantidade de infiltrados e as equipes já estão definidas, mas ele não pode voltar |
| Alguém tenta entrar com a partida em andamento | Entrada recusada |
| Quantidade de sabotagens no resultado | O número é divulgado, como no jogo de mesa. É a principal pista da Resistência |
| Voto individual após a votação | Todos veem quem votou o quê, também como no jogo de mesa |
| O servidor vai ser atualizado | Quem joga recebe um aviso e termina a partida; ninguém começa outra até a versão nova subir |
| Botão de sabotagem para a Resistência | A tela é a mesma para todos e só a confirmação é bloqueada, para não denunciar a facção a quem olha o monitor |
