#!/usr/bin/env bash
# Baja una fuente fijada en versiones.env, comprueba su SHA-256 y la descomprime.
#
#   descargar.sh <nombre>    openttd | opengfx | opengfxsrc | opensfx | opensfxsrc | doomwasm | freedoom | freedoomwad
#
# Queda en .trabajo/fuentes/<nombre>/: el archivo tal como se bajó y, en codigo/, su contenido.
# Si el archivo ya está y la suma coincide, no se vuelve a bajar. Si la suma no coincide, se borra y el script falla.
# VERSIONES=<ruta> usa otro archivo de versiones (lo usan las pruebas).
set -euo pipefail
AQUI=$(cd "$(dirname "$0")" && pwd)
NOMBRE=${1:?uso: descargar.sh <nombre>}
# shellcheck source=versiones.env
source "${VERSIONES:-$AQUI/versiones.env}"

CLAVE=$(tr '[:lower:]' '[:upper:]' <<<"$NOMBRE")
URL_VAR="${CLAVE}_URL"; SUMA_VAR="${CLAVE}_SHA256"
URL=${!URL_VAR:-}; SUMA=${!SUMA_VAR:-}
[ -n "$URL" ] && [ -n "$SUMA" ] || { echo "No hay URL ni suma para «$NOMBRE» en versiones.env" >&2; exit 2; }

DESTINO="$AQUI/.trabajo/fuentes/$NOMBRE"
ARCHIVO="$DESTINO/$(basename "$URL")"
mkdir -p "$DESTINO"

if [ ! -f "$ARCHIVO" ] || ! sha256sum --quiet -c <<<"$SUMA  $ARCHIVO" >/dev/null 2>&1; then
  rm -rf "$DESTINO"; mkdir -p "$DESTINO"
  curl -fsSL --retry 3 -o "$ARCHIVO" "$URL"
fi
if ! sha256sum --quiet -c <<<"$SUMA  $ARCHIVO" >/dev/null 2>&1; then
  rm -rf "$DESTINO"
  echo "La suma de $(basename "$URL") no coincide con versiones.env: se descartó." >&2
  exit 1
fi

if [ ! -d "$DESTINO/codigo" ]; then
  mkdir -p "$DESTINO/codigo.tmp"
  case "$ARCHIVO" in
    *.zip) unzip -q "$ARCHIVO" -d "$DESTINO/codigo.tmp" ;;
    *.tar.gz | *.tar.xz) tar -xf "$ARCHIVO" -C "$DESTINO/codigo.tmp" ;;
    *) echo "Formato desconocido: $ARCHIVO" >&2; exit 2 ;;
  esac
  mv "$DESTINO/codigo.tmp" "$DESTINO/codigo"
fi
echo "$NOMBRE: suma comprobada ($(basename "$URL"))"
