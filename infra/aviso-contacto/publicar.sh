#!/usr/bin/env bash
# Publica el Worker «aviso-contacto» con la API de Cloudflare. Nada secreto vive en el repo:
#   ~/.config/cloudflare/token, account_id         → acceso a la cuenta
#   ~/.config/portafolio/aviso-destino              → la casilla verificada en Email Routing que recibe los avisos
#   ~/.config/portafolio/aviso-token                → la clave compartida con la app (se crea aquí la primera vez)
# La app la recibe como AVISO_CONTACTO_URL y AVISO_CONTACTO_TOKEN (DOCKER/.env → compose del servidor).
set -euo pipefail
AQUI=$(cd "$(dirname "$0")" && pwd)
CF="$HOME/.config/cloudflare"; PF="$HOME/.config/portafolio"
T=$(cat "$CF/token"); A=$(cat "$CF/account_id"); PARA=$(tr -d '\n' < "$PF/aviso-destino")
[ -s "$PF/aviso-token" ] || (umask 077 && openssl rand -hex 32 | tr -d '\n' > "$PF/aviso-token")
NOMBRE=aviso-contacto; DE=avisos@nicoholas.dev
API=https://api.cloudflare.com/client/v4/accounts/$A/workers

META=$(python3 -c 'import json,sys;print(json.dumps({"main_module":"worker.mjs","compatibility_date":"2026-11-01",
 "bindings":[{"type":"send_email","name":"AVISO","destination_address":sys.argv[1]},
             {"type":"plain_text","name":"DE","text":sys.argv[2]},{"type":"plain_text","name":"PARA","text":sys.argv[1]}]}))' "$PARA" "$DE")
curl -sf -X PUT "$API/scripts/$NOMBRE" -H "Authorization: Bearer $T" \
  -F "metadata=$META;type=application/json" \
  -F "worker.mjs=@$AQUI/worker.mjs;type=application/javascript+module" \
  -F "mime.mjs=@$AQUI/mime.mjs;type=application/javascript+module" >/dev/null && echo "script subido"
# La clave va como secreto (no queda visible en el panel ni en la metadata).
python3 -c 'import json,sys;print(json.dumps({"name":"TOKEN","type":"secret_text","text":open(sys.argv[1]).read().strip()}))' "$PF/aviso-token" \
  | curl -sf -X PUT "$API/scripts/$NOMBRE/secrets" -H "Authorization: Bearer $T" -H "Content-Type: application/json" --data @- >/dev/null && echo "secreto puesto"
curl -sf -X POST "$API/scripts/$NOMBRE/subdomain" -H "Authorization: Bearer $T" -H "Content-Type: application/json" --data '{"enabled":true}' >/dev/null && echo "workers.dev activo"
SUB=$(curl -sf "$API/subdomain" -H "Authorization: Bearer $T" | python3 -c 'import json,sys;print(json.load(sys.stdin)["result"]["subdomain"])')
echo "URL: https://$NOMBRE.$SUB.workers.dev"
