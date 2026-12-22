#!/usr/bin/env bash
# Publica el Worker «ia-panel» con la API de Cloudflare. Nada secreto vive en el repo:
#   ~/.config/cloudflare/token, account_id   → acceso a la cuenta (Workers Scripts y Workers AI)
#   ~/.config/portafolio/ia-token            → la clave compartida con la app (se crea aquí la primera vez)
# La app la recibe como IA_PANEL_URL y IA_PANEL_TOKEN (.env → compose del servidor).
set -euo pipefail
AQUI=$(cd "$(dirname "$0")" && pwd)
CF="$HOME/.config/cloudflare"; PF="$HOME/.config/portafolio"
A=$(cat "$CF/account_id"); NOMBRE=ia-panel
API=https://api.cloudflare.com/client/v4/accounts/$A/workers
[ -s "$PF/ia-token" ] || (umask 077 && openssl rand -hex 32 | tr -d '\n' > "$PF/ia-token")
# Las claves van por archivos 0600 que se borran al salir: así no quedan en la lista de procesos.
umask 077; TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
printf 'Authorization: Bearer %s\n' "$(cat "$CF/token")" > "$TMP/cf"
printf 'Authorization: Bearer %s\n' "$(cat "$PF/ia-token")" > "$TMP/app"

META='{"main_module":"worker.mjs","compatibility_date":"2026-11-01","bindings":[{"type":"ai","name":"AI"},{"type":"ratelimit","name":"POR_MINUTO","namespace_id":"4811","simple":{"limit":30,"period":60}}]}'
curl -sf -X PUT "$API/scripts/$NOMBRE" -H @"$TMP/cf" -F "metadata=$META;type=application/json" \
  -F "worker.mjs=@$AQUI/worker.mjs;type=application/javascript+module" >/dev/null && echo "script subido"
python3 -I -c 'import json,sys;print(json.dumps({"name":"TOKEN","type":"secret_text","text":open(sys.argv[1]).read().strip()}))' "$PF/ia-token" \
  | curl -sf -X PUT "$API/scripts/$NOMBRE/secrets" -H @"$TMP/cf" -H "Content-Type: application/json" --data @- >/dev/null && echo "secreto puesto"
curl -sf -X POST "$API/scripts/$NOMBRE/subdomain" -H @"$TMP/cf" -H "Content-Type: application/json" --data '{"enabled":true,"previews_enabled":false}' >/dev/null && echo "workers.dev activo"
SUB=$(curl -sf "$API/subdomain" -H @"$TMP/cf" | python3 -I -c 'import json,sys;print(json.load(sys.stdin)["result"]["subdomain"])')
URL="https://$NOMBRE.$SUB.workers.dev"; printf '%s' "$URL" > "$PF/ia-url"; echo "URL en $PF/ia-url"

# Comprobación: sin clave 401, y con clave responde el modelo.
for _ in $(seq 1 12); do e=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$URL"); [ "$e" = 401 ] && break; sleep 3; done
[ "$e" = 401 ] || { echo "sin clave respondió $e, se esperaba 401"; exit 1; }
curl -s -m 40 -X POST "$URL" -H @"$TMP/app" -H 'Content-Type: application/json' --data '{"tarea":"corto","maximo":10,"mensajes":[{"rol":"usuario","texto":"Responde solo: listo"}]}' -w '\n%{http_code} en %{time_total}s\n'
