# Infraestrutura

Como usar tudo isto está em [Operação](../docs/OPERATIONS.md).

| Pasta | Conteúdo |
|---|---|
| [`docker/`](docker) | `Dockerfile` das imagens `server` e `web`, configuração do Nginx e o PostgreSQL de desenvolvimento |
| [`deployment/`](deployment) | O que vai para a VPS: Compose de produção, publicação, cópia e restauração do banco, métricas e alertas |

A publicação por tag fica em [`deploy.yml`](../.github/workflows/deploy.yml).

Os scripts da VPS são testados nesta ordem quando mudam: subir do zero, publicar uma versão com uma partida em curso,
publicar uma versão quebrada (a anterior precisa voltar), copiar e restaurar o banco.
