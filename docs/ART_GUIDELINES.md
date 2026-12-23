# Direção de arte

Pixel art vista de cima, em ângulo de três quartos: o topo e a frente dos objetos aparecem. Base subterrânea fria e
industrial, com ilhas de luz. A referência é um jogo indie acabado, não um protótipo.

## Paleta

| Uso | Cor |
|---|---|
| Azul petróleo | `#142C3A` |
| Azul escuro | `#101B2A` |
| Cinza industrial | `#46515A` |
| Cinza claro | `#A6B0B7` |
| Verde tecnológico: equipamento da Resistência | `#55B88A` |
| Vermelho: **só** alerta, perigo e Diretório | `#D94C4C` |
| Âmbar: luz quente e avisos | `#D7A65B` |
| Preto profundo | `#090E14` |

Cada material usa uma rampa de cinco tons, da sombra ao brilho, definida em
[`palette.ts`](../tools/asset-pipeline/src/palette.ts). As rampas de pele, cabelo e roupa ficam em
[`cosmetic-palettes.ts`](../packages/game-config/src/cosmetic-palettes.ts). A sombra puxa para o frio.

Roupas e acessórios não usam vermelho de alerta nem emblemas de facção: a aparência nunca revela a identidade.

## Regras gerais

- Tile de 32x32. Objetos em múltiplos de 16 ou 32 na base.
- Luz principal vinda do alto, à esquerda. Contorno externo escuro de 1 px (`#0B0F18` nos personagens).
- Pixels totalmente opacos ou totalmente transparentes. A exceção são as texturas em `effects/`.
- Sem interpolação, rotação ou escala fracionária.

## Personagens

O contrato vale para arte gerada ou desenhada à mão e é conferido por teste.

| Item | Valor |
|---|---|
| Quadro | 32x48 |
| Ponto dos pés | x 16, y 42 |
| Spritesheet | 2112x384: 66 colunas e 8 linhas |
| Linhas | S, SE, L, NE, N, NO, O, SO (`s, se, e, ne, n, nw, w, sw`) |
| Colunas 0 a 3 | Parado, 3 quadros por segundo |
| Colunas 4 a 11 | Andando, 11 quadros por segundo |
| Colunas 12 a 19 | Correndo, 15 quadros por segundo |
| Colunas 20 a 53 | Sentar (2), interagir, computador, ler, consertar, comemorar, derrota, suspeita e falar (4 cada) |
| Colunas 54 a 65 | Continência, silêncio e dança (4 cada) |
| Margem | 1 px livre em volta do quadro, para o contorno |

### Camadas

De baixo para cima: `body`, `shoes`, `pants`, `top`, `accessory`, `face`, `hair`, `headgear`, `backpack`. Cada arquivo em
`assets/characters/<camada>/<opção>.png` traz só os pixels da camada, já recortados onde o corpo a esconde. Por isso
uma mochila vista de frente contém apenas as alças. O jogo aplica o contorno depois de juntar tudo.

### Cores-chave

Pixels magenta são trocados pela rampa escolhida pelo jogador:

| Sombra | Escuro | Médio | Claro | Brilho |
|---|---|---|---|---|
| `#370037` | `#690069` | `#9B009B` | `#CD00CD` | `#FF00FF` |

Qualquer outra cor permanece como foi desenhada. `accessory`, `face`, `headgear` e `backpack` não têm cor configurável.

**Nenhum item pode sugerir facção:** nada de vermelho do Diretório nem do verde da Resistência em peças de roupa.

### Novo cosmético

1. Acrescente a opção em [`cosmetics.ts`](../packages/game-config/src/cosmetics.ts) e o nome em `strings.ts`.
   Se ela precisar ser conquistada, acrescente a exigência em [`progression.ts`](../packages/game-config/src/progression.ts).
2. Crie a spritesheet, pelo gerador ou à mão.
3. Rode `pnpm test`: ele acusa arquivo ausente, tamanho errado e margem invadida.

## Trocar arte gerada por arte final

Toda a arte atual é a **v1 procedural**, produzida por `pnpm assets:generate`. Ela é original do projeto e
substituível arquivo a arquivo:

1. Salve o novo PNG no mesmo caminho e com as mesmas medidas.
2. Inclua o caminho em `assets/hand-made.json`, por exemplo `"objects/couch.png"`.

A partir daí o gerador não toca mais no arquivo.

## Mapas no Tiled

Os seis arquivos de `assets/maps/*.tmj` são a fonte da verdade, no formato do Tiled 1.10 ou mais novo. `pnpm map:bootstrap`
só serviu para criá-los; usar `--force` apaga edições manuais.

Cada mapa tem o próprio tileset, `assets/environments/<mapa>.png`, com os mesmos tiles nas mesmas posições. O que muda é o
tema: tom do concreto, pintura das paredes, cor das faixas e um piso especial, definidos em
[`themes.ts`](../tools/asset-pipeline/src/environment/themes.ts).

| Mapa | Lugar | Caráter |
|---|---|---|
| `headquarters` | Base da Resistência | Petróleo e madeira, luz verde |
| `power-plant` | Usina | Concreto quente, faixas âmbar, grade metálica |
| `data-center` | Centro de dados | Azul frio, piso elevado perfurado |
| `research-lab` | Laboratório | Claro e limpo, azulejo |
| `military-facility` | Base militar | Aço esverdeado, chapa reforçada |
| `transmission-station` | Estação subterrânea | Pedra úmida, dormentes de trilho |

Estandartes e telas do Diretório são vermelhos e só aparecem fora da base.

| Camada | Tipo | Conteúdo |
|---|---|---|
| `Ground` | tiles | Piso e paredes |
| `GroundDecoration` | tiles | Manchas, cabos, faixas, papéis |
| `Objects` | objetos-tile | Móveis e máquinas; a colisão vem do próprio tile |
| `AbovePlayer` | tiles | O que cobre o personagem, como vergas de porta |
| `Collision` | retângulos sem rotação | Paredes |
| `Interaction` | retângulos | Salas: tipo `Room` e propriedade `label`. Também objetos sem imagem própria, com o tipo e as propriedades abaixo |
| `SpawnPoints` | pontos | Ao menos 10 |
| `Lighting` | pontos | Propriedades `color`, `radius`, `intensity` (0 a 1), `effect` (`steady`, `flicker`, `pulse`) e `circuit` (`main`, `emergency`, `auxiliary`) |

Nos tiles de objeto, `flat` (booleano) marca o que fica no chão, como tapetes, e `sortOffset` ajusta a linha de base.

### Objetos interativos

O tipo do tile, ou do retângulo, é um dos `OBJECT_KINDS`. As propriedades podem ficar no tile (valem para todos os
exemplares) ou no objeto (só para ele).

| Propriedade | Uso |
|---|---|
| `id` | Identificador usado no servidor. Sem ela, vale tipo e número |
| `label` | Nome mostrado na dica |
| `state` | Estado inicial de porta ou armário |
| `seats` | `x,y,direção` por lugar, separados por `;`, a partir do canto superior esquerdo da imagem |
| `document` | Texto em `documents.ts`. Obrigatória em documento, terminal e console |
| `views` | Salas mostradas por uma central de câmeras, separadas por vírgula |
| `target` | Outra ponta de uma passagem |
| `task` | Minigame feito neste ponto, um dos `MINIGAMES`. Só responde a quem recebeu a tarefa |
| `requires`, `triggers` | Evento em que o objeto funciona, e o que o uso completo provoca (`NONE` restabelece a normalidade) |

Uma imagem com estados declara em `states` o quadro de cada um.

Todo mapa de operação precisa de um `DecisionPoint` e de pontos dos três minigames da operação, em número suficiente para
cinco integrantes com duas tarefas cada.

Os testes conferem se todas as imagens existem, se há 10 spawns livres, se todas as salas e objetos são alcançáveis a pé
e se todo evento ambiental tem como ser resolvido.

## Som

`assets/audio/<nome>.wav`, com os nomes em [`audio.ts`](../packages/game-config/src/audio.ts): 16 bits, mono, 22,05 kHz.
Os que começam com `loop-` e `music-` precisam emendar o fim no começo. Trocar um som segue a mesma regra da arte.

## Interface

Títulos em Silkscreen e textos em VT323, ambas sob licença SIL OFL 1.1 e instaladas pelo pacote `@fontsource`.
Painéis, botões e campos usam as imagens de `assets/ui/` como moldura de nove partes.

| Arquivos | Tamanho | Uso |
|---|---|---|
| `icon-*.png` | 16x16 | Líder, equipe e votos, na interface e sobre os personagens |
| `emote-*.png`, `key-interact.png`, `marker.png` | 21x23, 13x14 e 11x8 | Balões, tecla e seta sobre o mundo |
| `objective-*.png` | 13x13 | Losangos sobre a tarefa pendente (âmbar) e o ponto de decisão (verde) |
| `mission-*.png` | 28x28 | Medalhas das cinco missões: pendente, atual, sucesso e fracasso |
| `faction-*.png` | 48x48 | Brasões, só no cartão de identidade e no fim da partida |

Os minigames são desenhados em pixels de arte por `PixelCanvas`, ampliados em número inteiro, com as cores de `TONE`. O que
uma cor indica também precisa estar em texto ou forma.

Vermelho nas telas de partida significa fracasso ou Diretório. Rejeitar uma equipe é uma escolha legítima e usa âmbar.
