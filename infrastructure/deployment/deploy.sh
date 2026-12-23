#!/usr/bin/env bash
# Publica uma versão na VPS: ./deploy.sh 1.0.0. Se ela não ficar saudável, volta para a anterior.
set -euo pipefail
cd "$(dirname "$0")"

version="${1:?informe a versão}"
[[ "$version" =~ ^[A-Za-z0-9._-]+$ ]] || { echo "Versão inválida: $version" >&2; exit 1; }
[ -f .env ] || { echo "Falta o .env: copie de .env.example e preencha" >&2; exit 1; }
previous="$(sed -n 's/^VERSION=//p' .env)"

use_version() {
    sed -i "s/^VERSION=.*/VERSION=$1/" .env
}

start() {
    # Primeiro só o servidor: ele recusa partidas novas e espera as atuais acabarem, por até 45 minutos. Trocar tudo
    # de uma vez derrubaria o Nginx, e com ele as conexões de quem ainda joga. As migrations também esperam.
    docker compose stop server
    docker compose up -d --wait --wait-timeout 180 --remove-orphans
}

# Tudo o que pode falhar sem consequências vem antes de trocar a versão.
# Imagens que só existem nesta máquina não vêm de um registro.
VERSION="$version" docker compose pull --quiet --ignore-pull-failures server web
if [ -n "$(docker compose ps --quiet backup)" ]; then
    docker compose exec -T backup /bin/sh /backup.sh
fi

use_version "$version"
if start; then
    echo "Versão $version no ar."
    docker image prune --force --filter "until=720h" > /dev/null
    exit 0
fi

echo "A versão $version não ficou saudável. Últimas linhas do servidor:" >&2
docker compose logs --tail 40 migrate server web >&2
use_version "$previous"
start
echo "A versão $previous voltou. As migrations da $version NÃO foram desfeitas: ver docs/OPERATIONS.md." >&2
exit 1
