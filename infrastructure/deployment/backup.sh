#!/bin/sh
# Cópia do banco. `loop` faz uma por dia; sem argumento, faz uma agora.
set -eu

backup() {
    name="/backups/veil-$(date -u +%Y%m%d-%H%M%S).dump"
    # O nome final só existe depois de a cópia terminar inteira.
    pg_dump --format=custom --file="$name.partial"
    mv "$name.partial" "$name"
    echo "Cópia gravada em $name ($(du -h "$name" | cut -f1))"
    find /backups -name 'veil-*.dump' -mtime "+${KEEP_DAYS:-14}" -delete
}

if [ "${1:-}" != loop ]; then
    backup
    exit
fi
trap 'exit 0' TERM INT
while :; do
    backup || echo "ERRO: a cópia do banco falhou" >&2
    sleep 86400 & wait $!
done
