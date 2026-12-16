#!/usr/bin/env bash
# Comprueba lo publicado en juegos.devnico.cl (o en otra base) desde fuera, como lo vería un visitante:
#
#   comprobar.sh <url-base>            por ejemplo https://juegos.devnico.cl
#   comprobar.sh <url-base> fuentes    solo /fuentes/
#
# Sale con 0 solo si cada respuesta trae la CSP exacta y las demás cabeceras de seguridad, ninguna trae cookies ni
# scripts de otro origen (como la analítica que Cloudflare inyecta), los archivos con huella se guardan un año y el
# resto no, los WAD llegan tal cual en gzip, ningún archivo pasa de 25 MiB y /fuentes/ tiene cada archivo esperado con
# la suma que anuncia su sha256.txt.
set -uo pipefail
# shellcheck source=../versiones.env
source "$(cd "$(dirname "$0")" && pwd)/../versiones.env"
BASE=${1:?uso: comprobar.sh <url-base> [fuentes]}
SOLO=${2:-}
BASE=${BASE%/}
CSP="default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; img-src 'self' data: blob:; style-src 'self'; frame-ancestors 'self' https://devnico.cl; base-uri 'none'; form-action 'none'; object-src 'none'"
INMUTABLE="public, max-age=31536000, immutable"
TOPE_BYTES=$((25 * 1024 * 1024))
fallas=0

mal() { echo "  ✗ $*"; fallas=$((fallas + 1)); }
cabecera() { grep -i "^$1:" <<<"$2" | head -1 | cut -d: -f2- | sed 's/^ *//; s/\r$//'; }

revisar() { # revisar <ruta> <inmutable|revalidar>
  local ruta=$1 cache=$2 h
  h=$(curl -sS -o /dev/null -D - --compressed "$BASE$ruta") || { mal "$ruta: no responde"; return; }
  local estado; estado=$(head -1 <<<"$h" | awk '{print $2}')
  [ "$estado" = 200 ] || { mal "$ruta: estado $estado"; return; }
  [ "$(cabecera content-security-policy "$h")" = "$CSP" ] || mal "$ruta: la CSP no es la del diseño"
  grep -q "frame-ancestors 'self' https://devnico.cl" <<<"$(cabecera content-security-policy "$h")" \
    || mal "$ruta: frame-ancestors no incluye https://devnico.cl"
  [ "$(cabecera x-content-type-options "$h")" = nosniff ] || mal "$ruta: falta X-Content-Type-Options"
  [ "$(cabecera referrer-policy "$h")" = no-referrer ] || mal "$ruta: Referrer-Policy no es no-referrer"
  [ "$(cabecera cross-origin-resource-policy "$h")" = same-site ] || mal "$ruta: Cross-Origin-Resource-Policy no es same-site"
  grep -q "fullscreen=(self), gamepad=(self)" <<<"$(cabecera permissions-policy "$h")" || mal "$ruta: falta la Permissions-Policy"
  grep -qi '^set-cookie:' <<<"$h" && mal "$ruta: trae Set-Cookie"
  local cc; cc=$(cabecera cache-control "$h")
  if [ "$cache" = inmutable ]; then
    [ "$cc" = "$INMUTABLE" ] || mal "$ruta: lleva huella y su caché es «$cc»"
  else
    grep -q immutable <<<"$cc" && mal "$ruta: no lleva huella y quedó inmutable"
  fi
  echo "  ✓ $ruta"
}

peso() { # peso <ruta>: bytes que se transfieren sin compresión
  curl -sS -o /dev/null -w '%{size_download}' "$BASE$1"
}

# El código que exige la GPL: cada archivo que se compiló, con estado 200 y la suma que dice sha256.txt.
revisar_fuentes() {
  echo "Fuentes"
  local paquetes=("openttd-$OPENTTD_VERSION-source.tar.xz" "opengfx-$OPENGFX_VERSION-source.tar.gz"
    "opensfx-$OPENSFX_VERSION-source.tar.xz" "freedoom-$FREEDOOM_VERSION-source.tar.gz"
    "doom-wasm-${DOOMWASM_COMMIT:0:7}-source.tar.gz" parches.tar.gz scripts.tar.gz)
  local archivo estado bytes sumas esperada
  for archivo in "${paquetes[@]}" sha256.txt licencias/openttd.txt licencias/opengfx.txt licencias/opensfx.txt \
    licencias/freedoom.txt licencias/chocolate-doom.txt; do
    read -r estado bytes < <(curl -sS -o /dev/null -w '%{http_code} %{size_download}' "$BASE/fuentes/$archivo")
    if [ "$estado" = 200 ] && [ "$bytes" -gt 0 ] && [ "$bytes" -le "$TOPE_BYTES" ]; then echo "  ✓ /fuentes/$archivo"
    else mal "/fuentes/$archivo: estado $estado, $bytes bytes"; fi
  done
  sumas=$(curl -fsS "$BASE/fuentes/sha256.txt") || { mal "/fuentes/sha256.txt no se pudo leer"; return; }
  for archivo in "${paquetes[@]}"; do
    esperada=$(awk -v a="$archivo" '$2 == a {print $1}' <<<"$sumas")
    [ -n "$esperada" ] || { mal "sha256.txt no trae $archivo"; continue; }
    if [ "$(curl -fsS "$BASE/fuentes/$archivo" | sha256sum | cut -d' ' -f1)" = "$esperada" ]; then echo "  ✓ suma de $archivo"
    else mal "$archivo no coincide con sha256.txt"; fi
  done
}

if [ "$SOLO" = fuentes ]; then
  revisar_fuentes
  if [ "$fallas" -gt 0 ]; then echo "$fallas fallas"; exit 1; fi
  echo "Todo en orden"
  exit 0
fi

echo "Páginas"
for ruta in /openttd/ /freedoom/ /fuentes/ /marco/marco.mjs /marco/marco.css /freedoom/wads.json /favicon.svg; do
  revisar "$ruta" revalidar
done
for ruta in /openttd/ /freedoom/ /fuentes/; do
  curl -sS "$BASE$ruta" | grep -qiE '<script[^>]+src="(https?:)?//' && mal "$ruta: trae un script de otro origen"
done
raiz=$(curl -sS -o /dev/null -w '%{http_code} %{redirect_url}' "$BASE/")
[ "$raiz" = "302 https://devnico.cl/juegos" ] || mal "/: debía llevar a https://devnico.cl/juegos y respondió «$raiz»"

echo "Archivos con huella"
huellas=$( {
  curl -sS "$BASE/openttd/juego.mjs"; curl -sS "$BASE/freedoom/juego.mjs"; curl -sS "$BASE/freedoom/wads.json"
} | grep -o '"[a-z0-9]*\.[0-9a-f]\{16\}\.[a-z0-9.]*"' | tr -d '"' | sort -u)
[ "$(wc -l <<<"$huellas")" -ge 7 ] || mal "se esperaban 7 archivos con huella y hay $(wc -l <<<"$huellas")"
for archivo in $huellas; do
  case "$archivo" in openttd.*) ruta=/openttd/$archivo ;; *) ruta=/freedoom/$archivo ;; esac
  revisar "$ruta" inmutable
  bytes=$(peso "$ruta")
  [ "$bytes" -le "$TOPE_BYTES" ] || mal "$ruta: pesa $bytes bytes, más de 25 MiB"
  if [[ $archivo == *.wad.gz ]]; then
    h=$(curl -sS -o /dev/null -D - -H 'accept-encoding: gzip, br' "$BASE$ruta")
    [ -z "$(cabecera content-encoding "$h")" ] || mal "$ruta: llega con Content-Encoding y la página lo descomprimiría dos veces"
    [ "$(curl -sS "$BASE$ruta" 2>/dev/null | head -c 2 | od -An -tx1 | tr -d ' \n')" = 1f8b ] || mal "$ruta: no es gzip"
  fi
done

revisar_fuentes

if [ "$fallas" -gt 0 ]; then echo "$fallas fallas"; exit 1; fi
echo "Todo en orden"
