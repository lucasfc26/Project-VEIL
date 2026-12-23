# PROJECT VEIL

Jogo multiplayer 2D de dedução social e espionagem, em pixel art, para 5 a 10 jogadores.

**Estado atual:** partida completa para 5 a 10 jogadores, com uma base subterrânea de dez ambientes e cinco operações, cada
uma com mapa, tarefas e minigames próprios, contas, perfil e histórico. Pronto para publicar em uma VPS, mas ainda não publicado nem
jogado entre pessoas. O que falta está no [roadmap](docs/DEVELOPMENT_ROADMAP.md).

## Rodar

Requisitos: Node.js 22.12 ou mais novo e pnpm 11. Assim o jogo roda só com visitantes; para ter contas, veja
[Contas e histórico](#contas-e-histórico).

```powershell
pnpm install
```

```powershell
pnpm dev
```

Abra <http://localhost:5173>, crie uma sala e passe o código de cinco letras para os outros jogadores.
O anfitrião escolhe as regras e inicia quando houver pelo menos cinco, todos prontos.

Para jogar sozinho, preencha a mesa com jogadores simulados, que circulam, conversam, propõem, votam, fazem tarefas e sabotam:

```powershell
pnpm bots --room CODIGO --count 9
```

Sem `--room`, os bots abrem uma sala e jogam entre si; o JOGAR do menu leva você a ela enquanto a partida não começa.

### Contas e histórico

Precisam de PostgreSQL. Com Docker ligado, copie `apps/server/.env.example` para `apps/server/.env` e prepare o banco:

```powershell
pnpm db:up
```

```powershell
pnpm db:migrate
```

Com o `.env` no lugar, o servidor exige o banco: se o Docker estiver desligado, ele para e diz por quê. Para voltar a jogar
sem contas, apague a linha `DATABASE_URL`.

`pnpm --filter @veil/server db:seed` cria uma conta de demonstração já avançada, só em banco local.

## Controles

`WASD` ou setas andam, `Shift` corre, `E` ou clique usa o objeto próximo, `Q` abre os emotes, `Enter` abre a
conversa, `Tab` abre o histórico de votos, `I` (segurando) mostra sua identidade secreta, `Esc` abre o menu e os volumes.

## Comandos

| Comando | O que faz |
|---|---|
| `pnpm dev` | Servidor (3001) e cliente (5173) com recarga automática |
| `pnpm check` | Tipos, testes, build e lint: o mesmo que o CI executa |
| `pnpm db:up` / `pnpm db:down` / `pnpm db:migrate` | Liga, desliga e atualiza o PostgreSQL de desenvolvimento |
| `pnpm test` / `pnpm typecheck` / `pnpm lint` / `pnpm build` | Cada verificação isolada |
| `pnpm --filter @veil/server load-test --rooms 50` | Teste de carga contra o servidor compilado (`pnpm build` antes) |
| `pnpm --filter @veil/server balance` | Vitórias, abandonos e tempo de cada fase nas partidas gravadas |
| `pnpm --filter @veil/server balance:bots` | Milhares de partidas simuladas, para flagrar uma regra quebrada |
| `pnpm --filter @veil/server reports` | Lê as denúncias; em produção, veja [Operação](docs/OPERATIONS.md) |
| `pnpm assets:generate` | Regera a arte procedural, preservando o que está em `assets/hand-made.json` |
| `pnpm assets:preview` | Folhas de contato em `tools/asset-pipeline/preview/`, para revisão visual |
| `pnpm map:bootstrap NOME` | Cria um mapa a partir do rascunho em `tools/asset-pipeline/src/map`; recusa sobrescrever um existente sem `--force` |

Configuração opcional: copie `apps/server/.env.example` e `apps/web/.env.example` para `.env` nas mesmas pastas.

## Estrutura

```
apps/server            NestJS + Socket.IO: autoridade sobre salas, movimento, partidas e contas
apps/web               Phaser 3 (mundo) + React (menus e HUD)
packages/game-config   Constantes: velocidades, rede, salas, partida, cosméticos, animação
packages/game-rules    Regras puras, sem framework: partida, movimento, colisão e progressão
packages/shared        Protocolo, schemas, leitura de mapas do Tiled, composição de personagem
packages/ui            Componentes de interface em pixel art
tools/asset-pipeline   Gerador da arte, dos sons e do mapa inicial
infrastructure/        Imagens Docker, Nginx e tudo o que vai para a VPS
assets/                Arte, sons e mapas servidos ao jogo
docs/                  Documentação
```

## Documentação

- [Game design](docs/GAME_DESIGN.md): regras, fases e decisões
- [Arquitetura](docs/TECHNICAL_ARCHITECTURE.md): módulos, simulação e registro de decisões
- [Protocolo de rede](docs/NETWORK_PROTOCOL.md): eventos implementados e planejados
- [Direção de arte](docs/ART_GUIDELINES.md): paleta, contrato das spritesheets e mapas no Tiled
- [Operação](docs/OPERATIONS.md): publicar, atualizar, copiar o banco, alertas e denúncias
- [Segurança](docs/SECURITY.md) · [Banco de dados](docs/DATABASE_SCHEMA.md) · [Roadmap](docs/DEVELOPMENT_ROADMAP.md)
