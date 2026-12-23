#!/usr/bin/env bash
# Substitui TODO o conteúdo do banco pelo de uma cópia: ./restore.sh backups/veil-AAAAMMDD-HHMMSS.dump
set -euo pipefail
cd "$(dirname "$0")"

file="${1:?informe o arquivo da cópia}"
[ -s "$file" ] || { echo "Arquivo não encontrado: $file" >&2; exit 1; }

# Uma cópia vazia ou truncada apagaria tudo sem pôr nada no lugar.
docker compose exec -T postgres pg_restore --list < "$file" | grep 'TABLE DATA public User ' > /dev/null || {
    echo "Isto não é uma cópia do banco do jogo: $file" >&2
    exit 1
}

read -rp "Isto apaga o banco atual e restaura $file. Digite RESTAURAR para continuar: " answer
[ "$answer" = RESTAURAR ] || { echo "Nada foi alterado."; exit 1; }

docker compose stop server
docker compose exec -T backup /bin/sh /backup.sh < /dev/null
# Tudo em uma transação, que só se confirma com a cópia lida até o fim. O esquema é refeito do zero: tabelas criadas
# depois da cópia não podem sobrar, ou as migrations falhariam ao recriá-las.
docker compose exec -T postgres sh -c '
    set -o pipefail
    {
        echo "SET client_min_messages = warning; BEGIN; DROP SCHEMA public CASCADE; CREATE SCHEMA public;" &&
        pg_restore --no-owner --file=- &&
        echo "COMMIT;"
    } | psql --username=veil --dbname=veil --quiet --output=/dev/null --set=ON_ERROR_STOP=1
' < "$file" || {
    echo "A restauração falhou e o banco continua como estava. Religando o servidor." >&2
    docker compose up -d --wait server
    exit 1
}
docker compose up -d --wait server
echo "Banco restaurado. O estado anterior ficou em backups/, na cópia mais recente."
