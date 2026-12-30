#!/usr/bin/env bash
# Publica el Worker «cache-paginas» y sus rutas con la API de Cloudflare (token en ~/.config/cloudflare/).
#
#   bash publicar.sh activo    guarda las páginas públicas para todos los visitantes
#   bash publicar.sh prueba    solo actúa si la petición trae «x-cache-paginas-prueba: <clave>» (~/.config/portafolio/cache-paginas-prueba)
#   bash publicar.sh apagado   el Worker deja pasar todo al origen
#   bash publicar.sh quitar    borra las rutas: el sitio queda como si el Worker no existiera
#
# El token solo hace falta para publicar. El Worker funciona sin él y no hay nada que purgar en los despliegues.
# El Worker «espejo» (infra/espejo) tiene que existir antes: de ahí sale la copia cuando el sitio está caído.
set -euo pipefail
MODO=${1:?uso: publicar.sh activo|prueba|apagado|quitar}
AQUI=$(cd "$(dirname "$0")" && pwd)
CF="$HOME/.config/cloudflare"; PF="$HOME/.config/portafolio"
A=$(cat "$CF/account_id"); Z=$(cat "$CF/zone_devnico_cl")
NOMBRE=cache-paginas; DOMINIO=devnico.cl
API=https://api.cloudflare.com/client/v4
RUTAS=(/ '/blog*' '/herramientas*' '/servicios*' '/indice-web-chilena*' '/escritorio*' '/juegos*' '/ia*' /3d /sobre-mi /contacto /terminos /privacidad /como-se-hizo /decisiones /fallas
       '/investigacion*' /en '/en/*' /emergencia /emergencia/kit /novedades.xml /ar /llms.txt /robots.txt /sitemap.xml)
# Las claves van por archivos 0600 que se borran al salir: así no quedan en la lista de procesos.
umask 077; TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
printf 'Authorization: Bearer %s\n' "$(cat "$CF/token")" > "$TMP/cf"
cf() { curl -sf -H @"$TMP/cf" "$@"; }
rutas_puestas() { cf "$API/zones/$Z/workers/routes" | python3 -c 'import json,sys
for r in json.load(sys.stdin)["result"]:
    if r.get("script")==sys.argv[1]: print(r["id"],r["pattern"])' "$NOMBRE"; }

if [ "$MODO" = quitar ]; then
  rutas_puestas | while read -r id patron; do cf -X DELETE "$API/zones/$Z/workers/routes/$id" >/dev/null && echo "ruta quitada: $patron"; done
  exit 0
fi
case "$MODO" in activo|prueba|apagado) ;; *) echo "modo desconocido: $MODO"; exit 1;; esac
[ -s "$PF/cache-paginas-prueba" ] || openssl rand -hex 24 | tr -d '\n' > "$PF/cache-paginas-prueba"

python3 -c 'import json,sys;print(json.dumps({"main_module":"worker.mjs","compatibility_date":"2026-11-01",
 "bindings":[{"type":"plain_text","name":"MODO","text":sys.argv[1]},
             {"type":"secret_text","name":"CLAVE_PRUEBA","text":open(sys.argv[2]).read().strip()},
             {"type":"service","name":"ESPEJO","service":"espejo"}]}))' "$MODO" "$PF/cache-paginas-prueba" > "$TMP/meta.json"
cf -X PUT "$API/accounts/$A/workers/scripts/$NOMBRE" \
  -F "metadata=<$TMP/meta.json" \
  -F "worker.mjs=@$AQUI/worker.mjs;type=application/javascript+module" >/dev/null && echo "script subido (modo $MODO)"

PUESTAS=$(rutas_puestas | cut -d' ' -f2-)
for r in "${RUTAS[@]}"; do
  grep -qxF "$DOMINIO$r" <<<"$PUESTAS" && continue
  # Si se agota la cuota diaria del plan gratis, la petición va al origen como si no hubiera Worker.
  python3 -c 'import json,sys;print(json.dumps({"pattern":sys.argv[1],"script":sys.argv[2],"request_limit_fail_open":True}))' "$DOMINIO$r" "$NOMBRE" \
    | cf -X POST "$API/zones/$Z/workers/routes" -H "Content-Type: application/json" --data @- >/dev/null && echo "ruta puesta: $DOMINIO$r"
done
