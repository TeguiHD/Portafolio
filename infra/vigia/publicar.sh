#!/usr/bin/env bash
# Publica el Worker «vigia» con la API de Cloudflare. Nada secreto vive en el repo:
#   ~/.config/cloudflare/token, account_id     → acceso a la cuenta
#   ~/.config/portafolio/aviso-destino          → la casilla verificada en Email Routing que recibe los avisos
#   ~/.config/portafolio/vigia-token            → la clave para leer el estado (se crea aquí la primera vez)
#
#   bash publicar.sh            publica y lo deja revisando cada dos minutos
#   bash publicar.sh ensayo     publica aparte «vigia-ensayo», que mira una dirección que no existe: tiene que llegar un correo
#   bash publicar.sh estado     cómo está el sitio y los últimos cortes
#   bash publicar.sh quitar [vigia|vigia-ensayo]
set -euo pipefail
QUE=${1:-publicar}; AQUI=$(cd "$(dirname "$0")" && pwd)
CF="$HOME/.config/cloudflare"; PF="$HOME/.config/portafolio"
A=$(cat "$CF/account_id"); API=https://api.cloudflare.com/client/v4/accounts/$A/workers
NOMBRE=vigia; URL=https://devnico.cl/api/health; ENSAYO=""; CRON='*/2 * * * *'
[ "$QUE" = ensayo ] && { NOMBRE=vigia-ensayo; URL=https://devnico.cl/api/no-existe; ENSAYO=1; CRON='* * * * *'; }
# Las claves y el correo van por archivos que viven en memoria y se borran al salir: así no quedan en la lista de procesos.
umask 077; D=$(mktemp -d -p "${XDG_RUNTIME_DIR:-/tmp}"); trap 'rm -r "$D"' EXIT
printf 'Authorization: Bearer %s\n' "$(cat "$CF/token")" > "$D/cf"
cf() { curl -sf -H @"$D/cf" "$@"; }
[ -s "$PF/vigia-token" ] || openssl rand -hex 32 | tr -d '\n' > "$PF/vigia-token"

case "$QUE" in
  estado) SUB=$(cf "$API/subdomain" | python3 -c 'import json,sys;print(json.load(sys.stdin)["result"]["subdomain"])')
    printf 'Authorization: Bearer %s\n' "$(cat "$PF/vigia-token")" > "$D/estado"; curl -sf -H @"$D/estado" "https://${2:-vigia}.$SUB.workers.dev/"; echo; exit 0;;
  quitar) cf -X DELETE "$API/scripts/${2:-vigia}?force=true" > /dev/null && echo "quitado: ${2:-vigia}"; exit 0;;
  publicar|ensayo) ;; *) echo "no conozco «$QUE»"; exit 1;;
esac

YA=$(cf "$API/scripts" | python3 -c 'import json,sys;print(any(s["id"]==sys.argv[1] for s in json.load(sys.stdin)["result"]))' "$NOMBRE")
python3 - "$PF" "$URL" "$ENSAYO" "$YA" > "$D/meta.json" <<'PY'
import json, sys
pf, url, ensayo, ya = sys.argv[1:]
leer = lambda n: open(f"{pf}/{n}").read().strip()
m = {"main_module": "worker.mjs", "compatibility_date": "2026-11-01", "bindings": [
    {"type": "send_email", "name": "AVISO", "destination_address": leer("aviso-destino")},
    {"type": "secret_text", "name": "PARA", "text": leer("aviso-destino")}, {"type": "plain_text", "name": "DE", "text": "avisos@devnico.cl"},
    {"type": "plain_text", "name": "URL", "text": url}, {"type": "plain_text", "name": "ENSAYO", "text": ensayo},
    {"type": "secret_text", "name": "TOKEN", "text": leer("vigia-token")},
    {"type": "durable_object_namespace", "name": "ESTADO", "class_name": "Estado"}]}
if ya != "True": m["migrations"] = {"new_tag": "v1", "new_sqlite_classes": ["Estado"]}
print(json.dumps(m))
PY
cf -X PUT "$API/scripts/$NOMBRE" -F "metadata=<$D/meta.json;type=application/json" \
  -F "worker.mjs=@$AQUI/worker.mjs;type=application/javascript+module" -F "logica.mjs=@$AQUI/logica.mjs;type=application/javascript+module" \
  -F "mime.mjs=@$AQUI/../aviso-contacto/mime.mjs;type=application/javascript+module" > /dev/null && echo "script subido: $NOMBRE"
cf -X PUT "$API/scripts/$NOMBRE/schedules" -H "Content-Type: application/json" --data "[{\"cron\":\"$CRON\"}]" > /dev/null && echo "revisa: $CRON"
cf -X POST "$API/scripts/$NOMBRE/subdomain" -H "Content-Type: application/json" --data '{"enabled":true}' > /dev/null && echo "estado disponible con su clave"
