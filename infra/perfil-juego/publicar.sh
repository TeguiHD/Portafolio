#!/usr/bin/env bash
# Publica el Worker «perfil-juego» (el cuatro en línea del perfil de GitHub) y comprueba que un robot no mueva fichas.
#
# El token y la cuenta se leen de ~/.config/cloudflare/ y pasan a wrangler por el entorno, sin imprimirse.
set -euo pipefail
AQUI=$(cd "$(dirname "$0")" && pwd)
CF="$HOME/.config/cloudflare"
WRANGLER_VERSION=4.173.1

node --test "$AQUI/worker.test.mjs" >/dev/null
CLOUDFLARE_API_TOKEN=$(cat "$CF/token")
CLOUDFLARE_ACCOUNT_ID=$(cat "$CF/account_id")
export CLOUDFLARE_API_TOKEN CLOUDFLARE_ACCOUNT_ID
export WRANGLER_SEND_METRICS=false
# wrangler corre con el token a la vista: sin scripts de instalación y sin dependencias publicadas después de su propia versión.
export npm_config_ignore_scripts=true npm_config_before=2026-12-20

cd "$AQUI"
systemd-run --user --scope -q -p MemoryMax=1500M -p MemorySwapMax=0 -- nice -n 15 npx -y "wrangler@$WRANGLER_VERSION" deploy
sleep 8
tablero() { for c in 0 1 2 3 4 5 6; do curl -sf "https://devnico.cl/gh/columna/$c/claro.svg"; done | sha256sum; }
antes=$(tablero)
[ "$(curl -s -o /dev/null -w '%{http_code}' https://devnico.cl/gh/jugar/3)" = 303 ] || { echo "jugar no devolvió al perfil"; exit 1; }
[ "$antes" = "$(tablero)" ] || { echo "un pedido sin persona movió una ficha"; exit 1; }
echo "publicado: el tablero responde y un robot no lo mueve"
