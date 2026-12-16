#!/usr/bin/env bash
# Pruebas de descargar.sh: la suma y la firma se exigen de verdad.
#   bash descargar.test.sh
set -uo pipefail
AQUI=$(cd "$(dirname "$0")" && pwd)
cd "$AQUI"
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
fallas=0
esperar() { # esperar <descripción> <código esperado: 0 | no0> <comando…>
  local que=$1 esperado=$2; shift 2
  "$@" >"$TMP/salida" 2>&1; local codigo=$?
  if { [ "$esperado" = 0 ] && [ $codigo -eq 0 ]; } || { [ "$esperado" = no0 ] && [ $codigo -ne 0 ]; }; then echo "ok  $que"
  else echo "MAL $que (salió $codigo)"; sed 's/^/    /' "$TMP/salida" | tail -5; fallas=$((fallas + 1)); fi
}

esperar "freedoomwad: suma y firma de la versión publicada" 0 bash descargar.sh freedoomwad

sed 's/^FREEDOOMWAD_FIRMA_HUELLA=.*/FREEDOOMWAD_FIRMA_HUELLA=0000000000000000000000000000000000000000/' versiones.env >"$TMP/huella.env"
grep -q '^FREEDOOMWAD_FIRMA_HUELLA=0000' "$TMP/huella.env" || echo 'FREEDOOMWAD_FIRMA_HUELLA=0000000000000000000000000000000000000000' >>"$TMP/huella.env"
esperar "freedoomwad: una firma de otra clave se rechaza" no0 env VERSIONES="$TMP/huella.env" bash descargar.sh freedoomwad

sed 's|^FREEDOOMWAD_FIRMA_URL=.*|FREEDOOMWAD_FIRMA_URL=https://github.com/freedoom/freedoom/releases/download/v0.13.0/freedm-0.13.0.zip.sig|' versiones.env >"$TMP/otra.env"
grep -q '^FREEDOOMWAD_FIRMA_URL=.*freedm' "$TMP/otra.env" || echo 'FREEDOOMWAD_FIRMA_URL=https://github.com/freedoom/freedoom/releases/download/v0.13.0/freedm-0.13.0.zip.sig' >>"$TMP/otra.env"
esperar "freedoomwad: la firma de otro archivo se rechaza" no0 env VERSIONES="$TMP/otra.env" bash descargar.sh freedoomwad

[ $fallas -eq 0 ] && echo "todo en orden" || { echo "$fallas fallaron"; exit 1; }
