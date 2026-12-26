#!/usr/bin/env bash
# Publica el Worker «ia-lapiz» (lectura de /ia/lapiz) con wrangler y comprueba que responda como se espera.
#
# El token y la cuenta se leen de ~/.config/cloudflare/ y pasan a wrangler por el entorno, sin imprimirse.
# El token necesita, en la cuenta, Workers Scripts y Workers AI; y en la zona devnico.cl, Workers Routes.
set -euo pipefail
AQUI=$(cd "$(dirname "$0")" && pwd)
CF="$HOME/.config/cloudflare"
WRANGLER_VERSION=4.173.1

CLOUDFLARE_API_TOKEN=$(cat "$CF/token")
CLOUDFLARE_ACCOUNT_ID=$(cat "$CF/account_id")
export CLOUDFLARE_API_TOKEN CLOUDFLARE_ACCOUNT_ID
export WRANGLER_SEND_METRICS=false
# wrangler corre con el token a la vista: sin scripts de instalación y sin dependencias publicadas después de su propia versión.
export npm_config_ignore_scripts=true npm_config_before=2026-12-20

cd "$AQUI"
systemd-run --user --scope -q -p MemoryMax=1500M -p MemorySwapMax=0 -- nice -n 15 npx -y "wrangler@$WRANGLER_VERSION" deploy
sleep 20
# Un GET responde 405 desde el Worker (si respondiera el sitio, sería otra cosa): falla si no.
estado=$(curl -s -o /dev/null -w '%{http_code}' https://devnico.cl/api/ia/leer)
[ "$estado" = 405 ] || { echo "https://devnico.cl/api/ia/leer respondió $estado, se esperaba 405"; exit 1; }
echo "https://devnico.cl/api/ia/leer → 405 en GET (el Worker atiende)"
