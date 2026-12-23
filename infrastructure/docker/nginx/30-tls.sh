#!/bin/sh
# Escolhe o certificado antes de o Nginx subir e recarrega quando ele muda.
# Sem um emitido pelo Let's Encrypt, cria um provisório: o Nginx precisa estar no ar para que o primeiro seja emitido.
set -eu

live="/etc/letsencrypt/live/${DOMAIN}"
tls=/etc/nginx/tls
mkdir -p "$tls"

install_certificate() {
    if [ -s "$live/fullchain.pem" ] && [ -s "$live/privkey.pem" ]; then
        cp -L "$live/fullchain.pem" "$tls/fullchain.pem"
        cp -L "$live/privkey.pem" "$tls/privkey.pem"
    elif [ ! -s "$tls/fullchain.pem" ]; then
        echo "TLS: sem certificado para ${DOMAIN}; usando um provisório, que o navegador recusa"
        openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -days 30 \
            -subj "/CN=${DOMAIN}" -addext "subjectAltName=DNS:${DOMAIN}" \
            -keyout "$tls/privkey.pem" -out "$tls/fullchain.pem" 2>/dev/null
    fi
    chmod 600 "$tls/privkey.pem"
}

install_certificate

(
    while sleep 60; do
        if [ -s "$live/fullchain.pem" ] && ! cmp -s "$live/fullchain.pem" "$tls/fullchain.pem"; then
            install_certificate
            nginx -t -q && nginx -s reload && echo "TLS: certificado atualizado"
        fi
    done
) &
