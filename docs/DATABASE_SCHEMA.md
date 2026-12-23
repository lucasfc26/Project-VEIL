# Banco de dados

PostgreSQL 16 com Prisma 7. A referência é o [`schema.prisma`](../apps/server/prisma/schema.prisma); esta página
explica as decisões.

**O banco é opcional.** Sem `DATABASE_URL` o servidor sobe só com visitantes: sem contas, histórico nem denúncias, e
avisa isso no log. Com a variável definida, ele se recusa a subir se o banco não responder, para a falta não passar
despercebida.

## Princípios

- Partida em andamento vive em memória. O banco só a conhece depois de encerrada, em uma única transação. Por isso
  nenhuma consulta revela algo de uma partida em curso.
- Posições e movimento nunca são gravados.
- Quem sabotou é segredo permanente. As ações ficam em `MissionAction`, uma tabela que nenhuma resposta da API lê.
- O banco guarda o resumo do token de sessão e o da senha, nunca os originais.

## Modelos

```mermaid
erDiagram
  User ||--|| PlayerProfile : tem
  User ||--o{ AuthSession : abre
  PlayerProfile ||--o{ PlayerCosmetic : possui
  CosmeticItem ||--o{ PlayerCosmetic : ""
  PlayerProfile ||--o{ PlayerAchievement : conquista
  Achievement ||--o{ PlayerAchievement : ""
  GameRoom ||--o{ Match : recebe
  Match ||--|{ MatchPlayer : ""
  PlayerProfile |o--o{ MatchPlayer : joga
  Match ||--|{ Mission : ""
  Mission ||--o| MissionResult : ""
  Mission ||--o{ MissionAction : ""
  Mission ||--o{ Ballot : ""
  Ballot ||--|{ Vote : ""
  MatchPlayer ||--o{ Vote : ""
  Match ||--o{ MatchEvent : ""
```

| Modelo | O que guarda | Observação |
|---|---|---|
| `User` | E-mail em minúsculas e resumo da senha | Só autenticação |
| `AuthSession` | Resumo SHA-256 do token e validade | 30 dias, renovados na metade do prazo |
| `PlayerProfile` | Nome, aparência, título e XP | O nível é calculado do XP por `levelOf` |
| `CosmeticItem`, `Achievement` | Espelho do que precisa ser conquistado em `game-config` | Gravado pelo seed e a cada subida do servidor |
| `PlayerCosmetic`, `PlayerAchievement` | O que cada perfil já conquistou, e quando | Um par não se repete |
| `GameRoom` | Código, abertura e fechamento | Só salas que tiveram partida |
| `Match` | Regras usadas, vencedor, motivo e horários | |
| `MatchPlayer` | Vaga, nome usado, facção, resultado, participação e XP | `profileId` nulo: visitante ou conta excluída |
| `Mission`, `MissionResult` | A operação e o que a mesa viu dela | |
| `MissionAction` | **Secreto:** a ação de cada integrante | Para auditoria manual |
| `Ballot`, `Vote` | Cada equipe proposta e o voto de cada um | Voto nulo é abstenção |
| `MatchEvent` | Diário: fases, quedas e tarefas | `visibility` separa o que é interno |
| `PlayerReport` | Denúncia e as últimas 30 mensagens que o denunciante podia ler | Lida por comando, que marca `reviewedAt`; ver [Operação](OPERATIONS.md#denúncias-e-equilíbrio) |

Três modelos além dos previstos na concepção: `AuthSession`, `Ballot` (o voto pertence a uma proposta, não à missão) e
`MissionAction` (separa o segredo do resultado público).

Estatísticas são contadas em `MatchPlayer` a cada consulta. Um agregado só entra se a medição pedir.

## Gravação de uma partida

`MatchArchive` recebe o registro quando a partida acaba e faz tudo em uma transação: partida, votos, diário, XP,
conquistas e itens. Se o banco falhar, ele tenta de novo algumas vezes; se ainda assim não der, registra o erro no log
com os dados da partida. Duas partidas da mesma conta terminando juntas não repetem conquista nem perdem XP.

**Limite conhecido:** uma partida em andamento se perde se o processo cair, e com ela a recompensa.

## Uso

| Comando | O que faz |
|---|---|
| `pnpm db:up` / `pnpm db:down` | Liga e desliga o PostgreSQL de desenvolvimento, em `127.0.0.1:55432` |
| `pnpm db:migrate` | Aplica as migrations pendentes |
| `pnpm --filter @veil/server db:new-migration NOME` | Cria uma migration depois de editar o schema |
| `pnpm --filter @veil/server db:seed` | Grava o catálogo e, só em banco local, recria a conta de demonstração |

A conta de demonstração, já com nível e itens, está em
[`demo-account.ts`](../apps/server/prisma/demo-account.ts).

Os testes criam um banco próprio (`veil_test_…`) no mesmo servidor e o apagam no fim. Sem PostgreSQL eles pulam os
casos de conta e avisam; no CI, a falta do banco é erro.
