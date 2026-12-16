#!/usr/bin/env bash
# Baja una fuente fijada en versiones.env, comprueba su SHA-256 y la descomprime.
#
#   descargar.sh <nombre>    openttd | opengfx | opengfxsrc | opensfx | opensfxsrc | doomwasm | freedoom | freedoomwad
#
# Queda en .trabajo/fuentes/<nombre>/: el archivo tal como se bajó y, en codigo/, su contenido.
# Si el archivo ya está y la suma coincide, no se vuelve a bajar. Si la suma no coincide, se borra y el script falla.
# Si versiones.env da <NOMBRE>_FIRMA_URL, además se comprueba la firma con la clave <NOMBRE>_FIRMA_CLAVE y se exige
# que sea de la huella <NOMBRE>_FIRMA_HUELLA.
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

FIRMA_VAR="${CLAVE}_FIRMA_URL"; FIRMA_URL=${!FIRMA_VAR:-}
if [ -n "$FIRMA_URL" ]; then
  CLAVE_VAR="${CLAVE}_FIRMA_CLAVE"; HUELLA_VAR="${CLAVE}_FIRMA_HUELLA"
  LLAVE="$AQUI/${!CLAVE_VAR:?falta ${CLAVE}_FIRMA_CLAVE en versiones.env}"; HUELLA=${!HUELLA_VAR:?falta ${CLAVE}_FIRMA_HUELLA en versiones.env}
  FIRMA="$DESTINO/$(basename "$FIRMA_URL")"
  [ -f "$FIRMA" ] || curl -fsSL --retry 3 -o "$FIRMA" "$FIRMA_URL"
  LLAVERO=$(mktemp -d); trap 'rm -rf "$LLAVERO"' EXIT
  gpg --batch --quiet --homedir "$LLAVERO" --dearmor -o "$LLAVERO/llavero.gpg" "$LLAVE"
  if ! gpgv --keyring "$LLAVERO/llavero.gpg" --status-fd 1 "$FIRMA" "$ARCHIVO" 2>/dev/null | grep -q "^\[GNUPG:\] VALIDSIG .* $HUELLA\$"; then
    rm -f "$FIRMA"
    echo "La firma de $(basename "$URL") no es válida o no es de la clave $HUELLA." >&2
    exit 1
  fi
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
if [ -n "$FIRMA_URL" ]; then echo "$NOMBRE: suma y firma comprobadas ($(basename "$URL"))"; else echo "$NOMBRE: suma comprobada ($(basename "$URL"))"; fi
