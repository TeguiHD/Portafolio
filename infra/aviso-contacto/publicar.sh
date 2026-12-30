#!/usr/bin/env bash
# Publica el Worker «aviso-contacto» con la API de Cloudflare. Nada secreto vive en el repo:
#   ~/.config/cloudflare/token, account_id         → acceso a la cuenta
#   ~/.config/portafolio/aviso-destino              → la casilla verificada en Email Routing que recibe los avisos
#   ~/.config/portafolio/aviso-token                → la clave compartida con la app (se crea aquí la primera vez)
# La app la recibe como AVISO_CONTACTO_URL y AVISO_CONTACTO_TOKEN (DOCKER/.env → compose del servidor).
set -euo pipefail
AQUI=$(cd "$(dirname "$0")" && pwd)
CF="$HOME/.config/cloudflare"; PF="$HOME/.config/portafolio"
A=$(cat "$CF/account_id")
# La llave de Cloudflare y el correo van por archivos 0600 que se borran al salir: así no quedan en la lista de procesos.
umask 077; TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
printf 'Authorization: Bearer %s\n' "$(cat "$CF/token")" > "$TMP/cf"
[ -s "$PF/aviso-token" ] || openssl rand -hex 32 | tr -d '\n' > "$PF/aviso-token"
NOMBRE=aviso-contacto; DE=avisos@devnico.cl
API=https://api.cloudflare.com/client/v4/accounts/$A/workers

python3 -c 'import json,sys;para=open(sys.argv[1]).read().strip();print(json.dumps({"main_module":"worker.mjs","compatibility_date":"2026-11-01",
 "bindings":[{"type":"send_email","name":"AVISO","destination_address":para},
             {"type":"plain_text","name":"DE","text":sys.argv[2]},{"type":"plain_text","name":"PARA","text":para}]}))' "$PF/aviso-destino" "$DE" > "$TMP/meta.json"
curl -sf -X PUT "$API/scripts/$NOMBRE" -H @"$TMP/cf" \
  -F "metadata=<$TMP/meta.json;type=application/json" \
  -F "worker.mjs=@$AQUI/worker.mjs;type=application/javascript+module" \
  -F "mime.mjs=@$AQUI/mime.mjs;type=application/javascript+module" >/dev/null && echo "script subido"
# La clave va como secreto (no queda visible en el panel ni en la metadata).
python3 -c 'import json,sys;print(json.dumps({"name":"TOKEN","type":"secret_text","text":open(sys.argv[1]).read().strip()}))' "$PF/aviso-token" \
  | curl -sf -X PUT "$API/scripts/$NOMBRE/secrets" -H @"$TMP/cf" -H "Content-Type: application/json" --data @- >/dev/null && echo "secreto puesto"
curl -sf -X POST "$API/scripts/$NOMBRE/subdomain" -H @"$TMP/cf" -H "Content-Type: application/json" --data '{"enabled":true}' >/dev/null && echo "workers.dev activo"
SUB=$(curl -sf "$API/subdomain" -H @"$TMP/cf" | python3 -c 'import json,sys;print(json.load(sys.stdin)["result"]["subdomain"])')
echo "URL: https://$NOMBRE.$SUB.workers.dev"
