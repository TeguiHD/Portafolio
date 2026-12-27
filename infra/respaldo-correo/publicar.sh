#!/usr/bin/env bash
# Publica el Worker «respaldo-correo» con la API de Cloudflare. Nada secreto vive en el repo:
#   ~/.config/cloudflare/token, account_id   → acceso a la cuenta (Workers Scripts); solo hace falta para publicar
#   ~/.config/portafolio/aviso-destino       → la casilla verificada en Email Routing
#   ~/.config/portafolio/respaldo-token      → la clave compartida con el servidor (se crea aquí la primera vez)
# El servidor la recibe en /opt/portafolio/correo.env como CORREO_URL y CORREO_TOKEN.
set -euo pipefail
AQUI=$(cd "$(dirname "$0")" && pwd)
CF="$HOME/.config/cloudflare"; PF="$HOME/.config/portafolio"
A=$(cat "$CF/account_id"); NOMBRE=respaldo-correo; DE=respaldos@devnico.cl
API=https://api.cloudflare.com/client/v4/accounts/$A/workers
umask 077
[ -s "$PF/respaldo-token" ] || openssl rand -hex 32 | tr -d '\n' > "$PF/respaldo-token"
# La llave de Cloudflare va por un archivo 0600 que se borra al salir: así no queda en la lista de procesos.
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
printf 'Authorization: Bearer %s\n' "$(cat "$CF/token")" > "$TMP/cf"
python3 -I - "$PF/aviso-destino" "$DE" > "$TMP/meta.json" <<'PY'
import json, sys
para = open(sys.argv[1]).read().strip()
print(json.dumps({"main_module": "worker.mjs", "compatibility_date": "2026-11-01", "bindings": [
    {"type": "send_email", "name": "CORREO", "destination_address": para},
    {"type": "plain_text", "name": "DE", "text": sys.argv[2]}, {"type": "plain_text", "name": "PARA", "text": para}]}))
PY
curl -sf -X PUT "$API/scripts/$NOMBRE" -H @"$TMP/cf" -F "metadata=<$TMP/meta.json;type=application/json" \
  -F "worker.mjs=@$AQUI/worker.mjs;type=application/javascript+module" >/dev/null && echo "script subido"
python3 -I -c 'import json,sys;print(json.dumps({"name":"TOKEN","type":"secret_text","text":open(sys.argv[1]).read().strip()}))' "$PF/respaldo-token" \
  | curl -sf -X PUT "$API/scripts/$NOMBRE/secrets" -H @"$TMP/cf" -H "Content-Type: application/json" --data @- >/dev/null && echo "secreto puesto"
curl -sf -X POST "$API/scripts/$NOMBRE/subdomain" -H @"$TMP/cf" -H "Content-Type: application/json" --data '{"enabled":true,"previews_enabled":false}' >/dev/null && echo "workers.dev activo"
SUB=$(curl -sf "$API/subdomain" -H @"$TMP/cf" | python3 -I -c 'import json,sys;print(json.load(sys.stdin)["result"]["subdomain"])')
URL="https://$NOMBRE.$SUB.workers.dev"; printf '%s' "$URL" > "$PF/respaldo-url"
for _ in $(seq 1 12); do e=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$URL"); [ "$e" = 401 ] && break; sleep 3; done
[ "$e" = 401 ] || { echo "sin clave respondió $e, se esperaba 401"; exit 1; }
echo "sin clave responde 401; URL en $PF/respaldo-url"
