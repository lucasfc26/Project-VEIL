# Roadmap

Uma etapa só começa com a anterior validada. Mudança arquitetural relevante espera aprovação.
Atualizado em 23/12/2026.

| Etapa | Situação |
|---|---|
| 0. Planejamento | Concluída |
| 1. Protótipo visual | Concluída |
| 2. Multiplayer | Concluída |
| 3. Regras | Concluída |
| 4. Base interativa | Concluída |
| 5. Missões | Concluída |
| 6. Produto | Concluída |
| 7. Lançamento | **Falta publicar**: depende de servidor, domínio e repositório |

## Etapa 0: Planejamento

- [x] Monorepo com pnpm e Turborepo, TypeScript estrito, lint, testes
- [x] Contratos de rede, de spritesheet e de mapa
- [x] Documentação e convenções
- [ ] Executar o CI: o workflow existe, mas nunca rodou, porque o projeto ainda não tem repositório Git

## Etapa 1: Protótipo visual

- [x] Mapa da base com 7 salas, em formato Tiled
- [x] Personagem em 8 direções, parado, andando e correndo, com 9 itens de aparência personalizáveis
- [x] Colisão com paredes e móveis, câmera, profundidade, iluminação
- [ ] Abrir e editar o mapa no aplicativo Tiled: não estava instalado; o arquivo só foi lido pelo parser do jogo

## Etapa 2: Multiplayer

- [x] Salas por código, até 10 jogadores
- [x] Servidor autoritativo a 30 Hz, snapshots a 15 Hz, predição e interpolação
- [x] Reconexão com vaga reservada por 30 s
- [x] Testes de integração com 5 e 10 clientes reais de Socket.IO
- [ ] Testar entre computadores e com latência real: até aqui, tudo rodou na mesma máquina

## Etapa 3: Regras

Entrega: partida completa, do início à vitória, ainda sem mapas de missão nem minigames.

- [x] Regras puras em `game-rules`, com os testes da seção 22 do documento de concepção
- [x] Máquina de estados no servidor, com temporizadores e validação de cada transição
- [x] Projeções pública e privada, com testes de privacidade
- [x] Sala de espera: pronto, anfitrião, início com 5 a 10 jogadores
- [x] Interface: identidade, equipe, votação, ação secreta, resultado, fim de partida e histórico público
- [x] Bots que jogam a partida
- [x] Partidas inteiras de 5 a 10 clientes nos testes de integração, e no navegador com 5 e 7 jogadores
- [ ] Partida entre pessoas, para balancear os tempos de fase: até aqui, só um navegador com bots

## Etapa 4: Base interativa

Entrega: ambiente social completo.

- [x] Mapa com os dez ambientes, portas e túnel de serviço
- [x] Objetos configurados por dados no mapa, com um só código para todos os exemplares de um tipo
- [x] Nove animações novas do personagem, em todas as camadas e direções
- [x] Chat global, de proximidade e secreto, com destinatários escolhidos no servidor; oito emotes
- [x] Quatro eventos ambientais sincronizados, com iluminação por circuito, fumaça e partículas
- [x] Sons e música originais, com quatro controles de volume
- [x] Regras da sala: infiltrados, alcance da voz e eventos
- [x] Testes de rede para objetos, portas, eventos e privacidade da conversa
- [ ] Ouvir e ajustar a mixagem: os sons foram conferidos só por medição (duração, volume e emenda), nunca de ouvido

## Etapa 5: Missões

Entrega: missões jogáveis.

- [x] Cinco mapas de operação, cada um com tileset e objetos próprios, no formato Tiled
- [x] Onze minigames, com regra pura em `game-rules`, conferência no servidor e tela própria
- [x] Duas tarefas por integrante, sorteadas sem olhar a facção, que não mudam o resultado
- [x] Ponto de decisão com a ação secreta e três formas de sabotagem por operação
- [x] Área restrita: quem fica na base não recebe nada do que acontece na operação
- [x] Evento ambiental próprio de cada operação, na metade das tarefas
- [x] Bots que fazem as tarefas e decidem
- [x] Testes de rede da missão e partidas inteiras de 5 a 10 clientes passando pelas operações
- [ ] Partida entre pessoas, para balancear os 150 s da missão e a dificuldade dos minigames

## Etapa 6: Produto

Entrega: versão beta.

- [x] PostgreSQL com Prisma: 17 modelos, migrations, catálogo sincronizado e conta de demonstração
- [x] Cadastro, entrada, troca de senha e exclusão de conta, com limites e proteção contra CSRF
- [x] Partidas gravadas ao fim, com histórico paginado e detalhe de votos
- [x] XP, níveis, doze conquistas, nove títulos, itens e emotes conquistáveis, conferidos no servidor
- [x] Dois grupos de itens novos (máscara e acessório), 13 peças novas e três animações de emote
- [x] Menu novo com o personagem animado, JOGAR com salas abertas, perfil e configurações
- [x] Filtro de termos, silenciar e denunciar
- [x] Visitantes continuam jogando, com ou sem banco
- [x] Suíte inteira (`pnpm check`) depois das mudanças desta etapa
- [x] Partida de 5 no navegador com a conta de demonstração: recompensa na tela final e partida gravada
- [x] Histórico, detalhe de partida, cadastro, troca de senha e exclusão conferidos no navegador
- [ ] Confirmação de e-mail e recuperação de senha: dependem de um serviço de envio

## Etapa 7: Lançamento

Entrega: versão 1.0. Tudo o que dava para fazer e testar nesta máquina está pronto; o que resta depende de servidor, de
contas externas ou de pessoas jogando.

- [x] Servidor observável: `/health`, `/metrics` e registros em JSON
- [x] Atualização sem derrubar partidas, e recarga automática de páginas de uma versão antiga
- [x] Salas abertas começam sozinhas, e quem fica parado perde a vaga
- [x] Limites por endereço e mensagens secretas de tamanho fixo
- [x] Teste de carga até 110 salas e 1100 jogadores; envio de snapshots refeito, com 40% menos CPU
- [x] Imagens Docker e Compose de produção no ar nesta máquina, por HTTPS
- [x] Publicação testada nesta máquina: atualizar com uma partida em curso, que terminou e foi gravada; versão quebrada, que
      voltou sozinha para a anterior; volta a uma versão mais antiga que o banco
- [x] Cópia e restauração do banco testadas, inclusive com cópia vazia, cortada e anterior à última migration
- [x] Prometheus coletando, com as sete regras de alerta aceitas; nenhum alerta foi disparado de propósito
- [x] Comandos para ler denúncias e medir o equilíbrio das partidas gravadas
- [x] Dependências sem vulnerabilidade conhecida (`pnpm audit`)
- [x] [Guia de operação](OPERATIONS.md)
- [ ] Publicar na VPS, com domínio, e emitir o certificado do Let's Encrypt: nunca feito
- [ ] Rodar os workflows do GitHub: nunca rodaram, porque o projeto ainda não tem repositório
- [ ] Medir a capacidade na VPS escolhida
- [ ] Balancear com pessoas jogando. Entre bots, que não conversam, a Resistência vence de 20% a 36% das partidas,
      conforme o tamanho da mesa; isso só mostra que nenhum lado vence sempre

## Pendências técnicas

| Item | Quando |
|---|---|
| Arte final para substituir a v1 procedural, começando pelos personagens | Contínuo |
