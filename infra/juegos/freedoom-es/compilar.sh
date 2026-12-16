#!/usr/bin/env bash
# Compila Freedoom en español y deja freedoom1.wad y freedoom2.wad en dist/freedoom/.
#
#   freedoom-es/compilar.sh
#
# Parte de una copia limpia del código fijado en versiones.env y le suma lo de esta carpeta: el DEHACKED traducido
# (pasado a Latin-1, la codificación que lee el motor), el parche de textos gráficos, las letras nuevas de glifos/ y la
# barra de estado de stbar/. El Makefile de Freedoom rehace con eso todos los gráficos con texto. Todo corre en la
# imagen de jaula.sh.
set -euo pipefail
JUEGOS=$(cd "$(dirname "$0")/.." && pwd)
PROPIO="$JUEGOS/freedoom-es"
cd "$JUEGOS"
# shellcheck source=../versiones.env
source versiones.env

TRABAJO="$JUEGOS/.trabajo/freedoom-es"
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

bash descargar.sh freedoom
ORIGEN="$JUEGOS/.trabajo/fuentes/freedoom/codigo/freedoom-$FREEDOOM_VERSION"

echo "Copia limpia de Freedoom $FREEDOOM_VERSION"
rm -rf "$CODIGO"
cp -a "$ORIGEN" "$CODIGO"

echo "Textos, letras y barra de estado en español"
(cd "$CODIGO" && bash "$JUEGOS/jaula.sh" emsdk patch -s -p1 -i "$PROPIO/textos-graficos.patch") >>"$REGISTRO" 2>&1 \
  || fallo "el parche de textos gráficos no aplica"
iconv -f UTF-8 -t LATIN1 "$PROPIO/dehacked-es.txt" >"$CODIGO/lumps/dehacked/dehacked.txt" \
  || fallo "dehacked-es.txt tiene caracteres fuera de Latin-1"
cp "$PROPIO"/glifos/grande/*.png "$CODIGO/graphics/text/fontchars/"
cp "$PROPIO"/glifos/chica/*.png "$PROPIO"/stbar/*.png "$CODIGO/graphics/"

# Sin VERSION, el Makefile la pide a git, y la copia no es un repositorio. Va en la portada y en el lump FREEDOOM.
echo "Compilando las dos fases"
(cd "$CODIGO" && bash "$JUEGOS/jaula.sh" emsdk \
  make VERSION="v$FREEDOOM_VERSION-es" wads/freedoom1.wad wads/freedoom2.wad) >>"$REGISTRO" 2>&1 \
  || fallo "la compilación"

for fase in freedoom1 freedoom2; do
  cp "$CODIGO/wads/$fase.wad" "$DIST/$fase.wad"
  printf '  %-13s %6s KiB\n' "$fase.wad" $(($(stat -c %s "$DIST/$fase.wad") / 1024))
done

# Índice que lee la página: el tamaño de cada WAD (para el avance de la descarga) y sus partes. Aquí va entero;
# la publicación lo parte si pasa del límite de Cloudflare.
{
  printf '{\n'
  printf '  "freedoom1.wad": { "bytes": %s, "partes": ["freedoom1.wad"] },\n' "$(stat -c %s "$DIST/freedoom1.wad")"
  printf '  "freedoom2.wad": { "bytes": %s, "partes": ["freedoom2.wad"] }\n' "$(stat -c %s "$DIST/freedoom2.wad")"
  printf '}\n'
} >"$DIST/wads.json"
