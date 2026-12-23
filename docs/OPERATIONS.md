# Operação

Como publicar e manter o PROJECT VEIL em uma VPS. Os arquivos ficam em
[`infrastructure/deployment`](../infrastructure/deployment).

## O que roda

| Serviço | Papel | Exposto |
|---|---|---|
| `web` | Nginx: arquivos do jogo, HTTPS e repasse de `/api` e `/socket.io` | Portas 80 e 443 |
| `server` | Servidor do jogo, um processo só | Não |
| `migrate` | Aplica as migrations e termina; se falhar, o servidor não sobe | Não |
| `postgres` | Contas, partidas e denúncias | Não |
| `backup` | Uma cópia do banco por dia, em `backups/` | Não |
| `certbot` | Certificado do Let's Encrypt (perfil `tls`) | Não |
| `prometheus` | Métricas e alertas (perfil `monitoring`) | Só na própria máquina, porta 9090 |

As salas vivem na memória do `server`. Reiniciá-lo sem esperar, ou perdê-lo, encerra as partidas em curso sem gravá-las.

## Primeira publicação

Na VPS, com Linux, Docker Engine e o plugin Compose:

1. Crie o registro **A** do domínio apontando para a máquina. **Não crie o AAAA**: as portas são publicadas só em IPv4,
   para os limites por endereço enxergarem cada jogador.
2. Libere no firewall só as portas 22, 80 e 443. O Docker passa por cima do `ufw`; as demais portas do Compose não são
   publicadas para fora.
3. Copie o conteúdo de `infrastructure/deployment` para uma pasta, por exemplo `~/project-veil`.
4. Copie `.env.example` para `.env`, rode `chmod 600 .env` e preencha:

| Variável | Valor |
|---|---|
| `DOMAIN` | O domínio, sem `https://` |
| `POSTGRES_PASSWORD` | O resultado de `openssl rand -hex 24`. Vale desde a criação do banco: mudar aqui depois não muda no banco |
| `IMAGE_PREFIX` | `ghcr.io/conta/repositorio`, em minúsculas |
| `LETSENCRYPT_EMAIL` | Recebe os avisos do certificado |
| `COMPOSE_PROFILES` | `tls` ou `tls,monitoring` |

5. Se as imagens forem privadas, entre no registro com `docker login ghcr.io` e um token só de leitura.
6. Publique:

```bash
bash deploy.sh 1.0.0
```

O site sobe com um certificado provisório, que o navegador recusa. O do Let's Encrypt chega em um ou dois minutos e é
trocado sem reinício. Se não chegar, veja `docker compose logs certbot`: quase sempre é o domínio ainda não apontando
para a máquina ou a porta 80 fechada.

### Sem registro de imagens

Dá para construir na própria máquina, com `IMAGE_PREFIX=veil`, a partir da raiz do projeto:

```bash
docker build -f infrastructure/docker/Dockerfile --target server -t veil-server:1.0.0 .
docker build -f infrastructure/docker/Dockerfile --target web -t veil-web:1.0.0 .
```

O `deploy.sh` avisa que não achou as imagens em um registro e segue com as locais.

## Publicação pelo GitHub

[`deploy.yml`](../.github/workflows/deploy.yml) roda os testes, constrói as imagens e atualiza a VPS a cada tag `vX.Y.Z`. A primeira
publicação é manual, porque o `.env` nasce na VPS. No repositório, crie o ambiente `production` com:

| Nome | Tipo | Conteúdo |
|---|---|---|
| `VPS_HOST`, `VPS_USER` | Segredo | Endereço e usuário, que precisa pertencer ao grupo `docker` |
| `VPS_SSH_KEY` | Segredo | Chave privada feita só para isto |
| `VPS_KNOWN_HOSTS` | Segredo | Saída de `ssh-keyscan` conferida com a impressão digital mostrada no painel da VPS |
| `VPS_FOLDER` | Variável | A pasta, se não for `project-veil` |

Quem pertence ao grupo `docker` tem, na prática, poder de administrador. Configure revisores no ambiente para que cada
publicação peça aprovação.

## Atualizar

```bash
bash deploy.sh 1.0.1
```

1. Baixa as imagens e copia o banco.
2. O servidor antigo para de aceitar partidas novas, avisa quem está jogando e espera as partidas acabarem, por até 45
   minutos. Quem está em sala de espera volta ao menu.
3. Aplica as migrations e sobe a versão nova. O jogo fica fora do ar por cerca de 15 segundos.
4. Se a versão nova não ficar saudável em três minutos, volta a anterior e termina com erro.

Para não esperar, rode `docker compose kill server` em outro terminal. **As partidas em curso se perdem.**

Páginas abertas desde antes da atualização se recarregam sozinhas quando o protocolo muda (`PROTOCOL_VERSION`).

### Voltar uma versão

Publique a anterior: `bash deploy.sh 1.0.0`. As migrations **não** são desfeitas. Por isso, uma migration que remove ou
renomeia algo deve sair uma versão depois do código que deixou de usá-lo.

## Cópias do banco

Uma por dia em `backups/`, por 14 dias (`BACKUP_KEEP_DAYS`), mais uma antes de cada publicação. Elas ficam **na mesma
máquina**: copie a pasta para outro lugar com regularidade, ou um disco perdido leva tudo. Elas contêm e-mails,
conversas denunciadas e resumos de senhas; guarde-as como o próprio banco.

```bash
docker compose exec backup /bin/sh /backup.sh
```

Para restaurar, com o jogo fora do ar durante o processo:

```bash
bash restore.sh backups/veil-AAAAMMDD-HHMMSS.dump
```

O script pede confirmação, guarda uma cópia do estado atual e restaura em uma transação só: se algo falhar, o banco
continua como estava. Teste uma restauração de vez em quando. Uma cópia nunca restaurada é só uma esperança.

## Acompanhar

```bash
docker compose ps
docker compose logs --tail 100 -f server
```

Em produção, cada linha do servidor é um JSON. Os registros são cortados em 5 arquivos de 10 MB por serviço.

O perfil `monitoring` liga o Prometheus, que só responde na própria máquina. Abra um túnel e acesse
<http://localhost:9090>:

```bash
ssh -L 9090:127.0.0.1:9090 usuario@servidor
```

| Alerta | Significa | O que fazer |
|---|---|---|
| `ServidorForaDoAr` | O processo não responde | `docker compose logs --tail 200 server` |
| `BancoForaDoAr` | Sem banco: partidas acabam sem ser gravadas e ninguém entra na conta | `docker compose logs postgres`; conferir o disco |
| `SimulacaoAtrasada` | O jogo perdeu tempo para todas as salas | Diminuir `MAX_ROOMS` ou usar uma máquina com CPU mais rápida |
| `SimulacaoNoLimite` | 1% dos passos leva mais de 20 dos 33 ms disponíveis | Idem, antes que vire atraso |
| `ErroNaSimulacao` | Uma sala está falhando; as demais seguem | Procurar "Falha ao simular a sala" nos registros |
| `SalasNoLimite` | Mais de 90% de `MAX_ROOMS` em uso | Aumentar, se a simulação tiver folga |
| `PartidasPerdidas` | Uma partida acabou e não pôde ser gravada | Ver `BancoForaDoAr` |

Os alertas aparecem no Prometheus. Para recebê-los por mensagem, falta ligar um Alertmanager ao canal escolhido.

## Capacidade

O jogo usa **um núcleo**: vale mais uma CPU rápida do que muitas. `MAX_ROOMS` é 50 por padrão, cerca de metade do que um
computador de mesa aguentou ([medições](TECHNICAL_ARCHITECTURE.md#escala)). Uma VPS barata costuma ser mais lenta. Antes
de aumentar, meça na própria máquina, com o repositório nela e o jogo parado:

```bash
pnpm install && pnpm build
pnpm --filter @veil/server load-test --rooms 50
```

## Denúncias e equilíbrio

Nenhuma punição é automática. Alguém precisa ler as denúncias:

```bash
docker compose exec server node dist/cli/reports.js
docker compose exec server node dist/cli/reports.js ID
docker compose exec server node dist/cli/reports.js ID resolver
```

Ainda não há comando para suspender uma conta.

Vitórias por tamanho de mesa, abandonos e tempo gasto em cada fase, nos últimos 30 dias:

```bash
docker compose exec server node dist/cli/balance.js 30
```

## Rotina

| Quando | O quê |
|---|---|
| Toda semana | Ler denúncias; copiar `backups/` para fora; conferir `docker compose ps` e o espaço em disco |
| Todo mês | Atualizar o sistema; `pnpm audit` e publicar com dependências novas; restaurar uma cópia em uma máquina de teste |

Uma versão nova do jogo também traz o Nginx e o Node.js corrigidos, porque as imagens partem das bases atualizadas. O
PostgreSQL se atualiza com `docker compose pull postgres backup` e `docker compose up -d`, sempre dentro da versão 16.
