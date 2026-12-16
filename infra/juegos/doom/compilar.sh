#!/usr/bin/env bash
# Compila el motor de Freedoom (doom-wasm, una versión de Chocolate Doom para el navegador) con los parches de
# doom/parches/ y deja en dist/freedoom/ motor.js, motor.wasm y la página (index.html, juego.mjs y lo que usa).
#
#   doom/compilar.sh
#
# Siempre parte de una copia limpia del código fijado en versiones.env: los parches tocan configure.ac, así que
# autoreconf y configure se rehacen igual. Todo corre en la imagen de jaula.sh, con -j2.
set -euo pipefail
JUEGOS=$(cd "$(dirname "$0")/.." && pwd)
PROPIO="$JUEGOS/doom"
cd "$JUEGOS"
# shellcheck source=../versiones.env
source versiones.env

TRABAJO="$JUEGOS/.trabajo/doom"
CODIGO="$TRABAJO/codigo"
REGISTRO="$TRABAJO/compilar.log"
DIST="$JUEGOS/dist/freedoom"
mkdir -p "$TRABAJO" "$DIST"
: >"$REGISTRO"

fallo() {
  echo "Falló: $1. Últimas líneas de $REGISTRO:" >&2
  tail -n 30 "$REGISTRO" >&2
  exit 1
}

bash descargar.sh doomwasm
ORIGEN=$(find "$JUEGOS/.trabajo/fuentes/doomwasm/codigo" -mindepth 1 -maxdepth 1 -type d -print -quit)

echo "Copia limpia de doom-wasm ${DOOMWASM_COMMIT:0:7}"
rm -rf "$CODIGO"
cp -a "$ORIGEN" "$CODIGO"

for parche in "$PROPIO"/parches/*.patch; do
  echo "Parche $(basename "$parche")"
  (cd "$CODIGO" && bash "$JUEGOS/jaula.sh" emsdk patch -s -p1 -i "$parche") >>"$REGISTRO" 2>&1 \
    || fallo "el parche $(basename "$parche") no aplica"
done

echo "Compilando (Emscripten $EMSDK_VERSION)"
(cd "$CODIGO" && bash "$JUEGOS/jaula.sh" emsdk sh -c '
  set -e
  emconfigure autoreconf -fi
  emconfigure ./configure --host=none-none-none --without-libsamplerate --without-libpng \
    --disable-doc --disable-bash-completion --disable-fonts --disable-icons
  emmake make -j2
') >>"$REGISTRO" 2>&1 || fallo "la compilación"

WASM=$(find "$CODIGO/src" -maxdepth 1 -name '*.wasm' -print -quit)
[ -n "$WASM" ] || fallo "no se generó el .wasm"
cp "${WASM%.wasm}.js" "$DIST/motor.js"
cp "$WASM" "$DIST/motor.wasm"
for archivo in index.html juego.mjs juego.css inicio.mjs controles.mjs controles.css; do
  cmp -s "$PROPIO/$archivo" "$DIST/$archivo" || cp "$PROPIO/$archivo" "$DIST/$archivo"
done
printf '  %-11s %6s KiB\n' motor.js $(($(stat -c %s "$DIST/motor.js") / 1024)) motor.wasm $(($(stat -c %s "$DIST/motor.wasm") / 1024))
echo "  (el .js busca «$(basename "$WASM")»: la página lo redirige a motor.wasm con locateFile)"
