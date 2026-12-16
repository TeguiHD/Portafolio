#!/usr/bin/env bash
# Compila OpenTTD para el navegador, en español, y deja openttd.js, openttd.wasm y openttd.data en dist/openttd/.
#
#   openttd/compilar.sh
#
# Pasos (según os/emscripten/README.md de OpenTTD, dentro de la imagen de jaula.sh y con -j2):
#   1. copia de trabajo del código fijado en versiones.env, con los parches de openttd/parches/;
#   2. spanish_MX completado con spanish (fusionar-lang.py);
#   3. herramientas del anfitrión (strgen, settingsgen) y luego el juego con Emscripten;
#   4. OpenGFX y OpenSFX dentro del paquete precargado.
# openttd/pre.js reemplaza al de OpenTTD (sonido, sin red, configuración inicial). La página es openttd/index.html con
# juego.mjs; la plantilla HTML de Emscripten no se usa, porque la CSP del sitio no admite scripts en línea.
# Las compilaciones siguientes reutilizan lo ya compilado: solo se rehace lo que cambió.
set -euo pipefail
JUEGOS=$(cd "$(dirname "$0")/.." && pwd)
PROPIO="$JUEGOS/openttd"
cd "$JUEGOS"
# shellcheck source=../versiones.env
source versiones.env

TOPE_BYTES=$((25 * 1024 * 1024))   # límite por archivo de Cloudflare Workers
TRABAJO="$JUEGOS/.trabajo/openttd"
CODIGO="$TRABAJO/codigo"
ANFITRION="$TRABAJO/build-host"
JUEGO="$TRABAJO/build"
REGISTRO="$TRABAJO/compilar.log"
DIST="$JUEGOS/dist/openttd"
mkdir -p "$TRABAJO" "$ANFITRION" "$JUEGO" "$DIST"
: >"$REGISTRO"

for nombre in openttd opengfx opensfx; do bash descargar.sh "$nombre"; done
ORIGEN="$JUEGOS/.trabajo/fuentes/openttd/codigo/openttd-$OPENTTD_VERSION"
OPENGFX_TAR=$(find "$JUEGOS/.trabajo/fuentes/opengfx/codigo" -name '*.tar' -print -quit)
OPENSFX_TAR=$(find "$JUEGOS/.trabajo/fuentes/opensfx/codigo" -name '*.tar' -print -quit)

# Copia un archivo solo si cambió, para no forzar recompilaciones.
instalar() { cmp -s "$1" "$2" || cp "$1" "$2"; }

paso() { printf '%s\n' "$*"; printf '\n== %s\n' "$*" >>"$REGISTRO"; }

fallo() {
  echo "Falló: $1. Últimas líneas de $REGISTRO:" >&2
  tail -n 30 "$REGISTRO" >&2
  exit 1
}

paso "Copia de trabajo de OpenTTD $OPENTTD_VERSION"
rsync -a --delete \
  --exclude /CMakeLists.txt --exclude /src/lang/spanish_MX.txt \
  --exclude /os/emscripten/shell.html --exclude /os/emscripten/pre.js \
  "$ORIGEN/" "$CODIGO/"

PARCHADO="$TRABAJO/parchado"
rm -rf "$PARCHADO"; mkdir -p "$PARCHADO"
cp "$ORIGEN/CMakeLists.txt" "$PARCHADO/"
for parche in "$PROPIO"/parches/*.patch; do
  (cd "$PARCHADO" && bash "$JUEGOS/jaula.sh" emsdk patch -s -p1 -i "$parche") >>"$REGISTRO" 2>&1 \
    || fallo "el parche $(basename "$parche") no aplica"
done
instalar "$PARCHADO/CMakeLists.txt" "$CODIGO/CMakeLists.txt"

instalar "$PROPIO/pre.js" "$CODIGO/os/emscripten/pre.js"
instalar "$ORIGEN/os/emscripten/shell.html" "$CODIGO/os/emscripten/shell.html"

paso "Español: spanish_MX completado con spanish"
LANG_ORIGEN="$ORIGEN/src/lang"
python3 -I "$PROPIO/fusionar-lang.py" "$LANG_ORIGEN/english.txt" "$LANG_ORIGEN/spanish_MX.txt" "$LANG_ORIGEN/spanish.txt" \
  "$TRABAJO/spanish_MX.txt"
instalar "$TRABAJO/spanish_MX.txt" "$CODIGO/src/lang/spanish_MX.txt"

paso "Herramientas del anfitrión"
(cd "$ANFITRION" && bash "$JUEGOS/jaula.sh" emsdk sh -c \
  "cmake '$CODIGO' -DOPTION_TOOLS_ONLY=ON && make -j2 tools") >>"$REGISTRO" 2>&1 \
  || fallo "las herramientas del anfitrión"

paso "Juego (Emscripten $EMSDK_VERSION)"
mkdir -p "$JUEGO/baseset"
instalar "$OPENGFX_TAR" "$JUEGO/baseset/$(basename "$OPENGFX_TAR")"
instalar "$OPENSFX_TAR" "$JUEGO/baseset/$(basename "$OPENSFX_TAR")"
(cd "$JUEGO" && bash "$JUEGOS/jaula.sh" emsdk sh -c \
  "emcmake cmake '$CODIGO' -DHOST_BINARY_DIR='$ANFITRION' -DCMAKE_BUILD_TYPE=Release -DOPTION_USE_ASSERTS=OFF && emmake make -j2") \
  >>"$REGISTRO" 2>&1 || fallo "la compilación del juego"

paso "Paquete en dist/openttd"
for archivo in index.html juego.mjs juego.css cfg-inicial.mjs; do instalar "$PROPIO/$archivo" "$DIST/$archivo"; done
for archivo in openttd.js openttd.wasm openttd.data; do
  [ -f "$JUEGO/$archivo" ] || fallo "no se generó $archivo"
  instalar "$JUEGO/$archivo" "$DIST/$archivo"
  peso=$(stat -c %s "$DIST/$archivo")
  if [ "$peso" -gt "$TOPE_BYTES" ]; then
    echo "$archivo pesa $((peso / 1024 / 1024)) MiB: pasa el límite de 25 MiB por archivo." >&2
    exit 1
  fi
  printf '  %-13s %6s KiB\n' "$archivo" $((peso / 1024))
done
