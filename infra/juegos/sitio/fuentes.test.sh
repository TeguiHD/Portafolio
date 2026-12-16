#!/usr/bin/env bash
# Pruebas de /fuentes/: comprobar.sh exige cada archivo con su suma, y armar.sh solo empaqueta lo que está en git.
#   bash sitio/fuentes.test.sh
set -uo pipefail
AQUI=$(cd "$(dirname "$0")" && pwd)
JUEGOS=$(dirname "$AQUI")
source "$JUEGOS/versiones.env"
TMP=$(mktemp -d)
PUERTO=4199
servidor=""
trap '[ -n "$servidor" ] && kill "$servidor" 2>/dev/null; rm -f "$JUEGOS/nota-sin-commit.txt"; rm -rf "$TMP"' EXIT
fallas=0
esperar() { # esperar <descripción> <0 | no0> <comando…>
  local que=$1 esperado=$2; shift 2
  "$@" >"$TMP/salida" 2>&1; local codigo=$?
  if { [ "$esperado" = 0 ] && [ $codigo -eq 0 ]; } || { [ "$esperado" = no0 ] && [ $codigo -ne 0 ]; }; then echo "ok  $que"
  else echo "MAL $que (salió $codigo)"; sed 's/^/    /' "$TMP/salida" | tail -6; fallas=$((fallas + 1)); fi
}

# Un /fuentes/ completo y chico, servido en local.
F="$TMP/sitio/fuentes"; mkdir -p "$F/licencias"
for archivo in "openttd-$OPENTTD_VERSION-source.tar.xz" "opengfx-$OPENGFX_VERSION-source.tar.gz" \
  "opensfx-$OPENSFX_VERSION-source.tar.xz" "freedoom-$FREEDOOM_VERSION-source.tar.gz" \
  "doom-wasm-${DOOMWASM_COMMIT:0:7}-source.tar.gz" parches.tar.gz scripts.tar.gz; do
  echo "contenido de $archivo" >"$F/$archivo"
done
for l in openttd opengfx opensfx freedoom chocolate-doom; do echo "licencia $l" >"$F/licencias/$l.txt"; done
(cd "$F" && sha256sum -- *.tar.* >sha256.txt)
echo '<!DOCTYPE html><title>fuentes</title>' >"$F/index.html"
(cd "$TMP/sitio" && exec python3 -m http.server "$PUERTO" --bind 127.0.0.1 >/dev/null 2>&1) & servidor=$!
for _ in $(seq 1 30); do curl -s -o /dev/null "http://127.0.0.1:$PUERTO/" && break; sleep 0.2; done

esperar "comprobar: /fuentes/ completo y con sus sumas" 0 bash "$AQUI/comprobar.sh" "http://127.0.0.1:$PUERTO" fuentes
mv "$F/parches.tar.gz" "$TMP/parches.tar.gz"
esperar "comprobar: falta un archivo (404 con cuerpo)" no0 bash "$AQUI/comprobar.sh" "http://127.0.0.1:$PUERTO" fuentes
mv "$TMP/parches.tar.gz" "$F/parches.tar.gz"
echo "otro" >"$F/scripts.tar.gz"
esperar "comprobar: un archivo que no coincide con sha256.txt" no0 bash "$AQUI/comprobar.sh" "http://127.0.0.1:$PUERTO" fuentes

echo "nota local" >"$JUEGOS/nota-sin-commit.txt"
esperar "armar: con cambios sin commit en infra/juegos, no arma" no0 timeout 30 bash "$AQUI/armar.sh"

[ $fallas -eq 0 ] && echo "todo en orden" || { echo "$fallas fallaron"; exit 1; }
