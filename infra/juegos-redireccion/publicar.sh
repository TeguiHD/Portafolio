#!/usr/bin/env bash
# Publica la redirección de juegos.devnico.cl con wrangler y comprueba que responda.
#
# El token y la cuenta se leen de ~/.config/cloudflare/ y pasan a wrangler por el entorno, sin imprimirse.
# El token necesita Workers Scripts (editar) en la cuenta y, en la zona devnico.cl, Workers Routes y DNS (editar).
set -euo pipefail
AQUI=$(cd "$(dirname "$0")" && pwd)
CF="$HOME/.config/cloudflare"
WRANGLER_VERSION=4.173.1

node --test "$AQUI/worker.test.mjs"
CLOUDFLARE_API_TOKEN=$(cat "$CF/token")
CLOUDFLARE_ACCOUNT_ID=$(cat "$CF/account_id")
export CLOUDFLARE_API_TOKEN CLOUDFLARE_ACCOUNT_ID
export WRANGLER_SEND_METRICS=false
# wrangler corre con el token a la vista: sin scripts de instalación y sin dependencias publicadas después de su propia versión.
export npm_config_ignore_scripts=true npm_config_before=2026-12-20

cd "$AQUI"
systemd-run --user --scope -q -p MemoryMax=1500M -p MemorySwapMax=0 -- nice -n 15 npx -y "wrangler@$WRANGLER_VERSION" deploy
sleep 5
# Falla (y el script con él) si la respuesta no es un 301 exacto a https://devnico.cl/juegos.
node "$AQUI/comprobar.mjs" https://juegos.devnico.cl/openttd/
