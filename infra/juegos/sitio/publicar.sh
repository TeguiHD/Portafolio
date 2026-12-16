#!/usr/bin/env bash
# Publica dist/sitio y worker.mjs en juegos.devnico.cl con wrangler. Antes: bash armar.sh.
#
# El token y la cuenta se leen de ~/.config/cloudflare/ y pasan a wrangler por el entorno, sin imprimirse.
# El token necesita Workers Scripts (editar) en la cuenta y, en la zona devnico.cl, Workers Routes y DNS (editar)
# para el dominio propio. Wrangler va fijado a una versión y sin telemetría.
set -euo pipefail
AQUI=$(cd "$(dirname "$0")" && pwd)
CF="$HOME/.config/cloudflare"
WRANGLER_VERSION=4.173.1

[ -d "$AQUI/../dist/sitio" ] || { echo "Falta dist/sitio: corre antes sitio/armar.sh" >&2; exit 1; }
CLOUDFLARE_API_TOKEN=$(cat "$CF/token")
CLOUDFLARE_ACCOUNT_ID=$(cat "$CF/account_id")
export CLOUDFLARE_API_TOKEN CLOUDFLARE_ACCOUNT_ID
export WRANGLER_SEND_METRICS=false

cd "$AQUI"
exec bash ../jaula.sh npx -y "wrangler@$WRANGLER_VERSION" deploy
