#!/usr/bin/env bash
# Arma dist/sitio/, la carpeta que se publica en juegos.devnico.cl:
#
#   openttd/, freedoom/   los juegos tal como quedan en dist/, con la huella del contenido en el nombre de los
#                         archivos pesados (sitio/huellas.mjs) y los WAD en gzip (la página los descomprime)
#   marco/                lo común a los dos juegos
#   fuentes/              el código original que se compiló, nuestros parches y scripts, y las licencias
#
# Necesita dist/openttd y dist/freedoom (openttd/compilar.sh, doom/compilar.sh y freedoom-es/compilar.sh) y las
# fuentes en .trabajo/fuentes (descargar.sh). Falla si algún archivo pasa de 25 MiB, el límite de Cloudflare.
set -euo pipefail
AQUI=$(cd "$(dirname "$0")" && pwd)
JUEGOS=$(dirname "$AQUI")
# shellcheck source=../versiones.env
source "$JUEGOS/versiones.env"
DIST="$JUEGOS/dist"
FUENTES="$JUEGOS/.trabajo/fuentes"
SITIO="$DIST/sitio"
NUEVO="$DIST/sitio.nuevo"
TOPE_BYTES=$((25 * 1024 * 1024))

fallo() { echo "armar.sh: $*" >&2; exit 1; }

# /fuentes/ tiene que corresponder a un commit: nada sin commit (ni archivos nuevos sueltos) entra en los paquetes.
CAMBIOS=$(cd "$JUEGOS" && git status --porcelain --untracked-files=all -- .)
[ -z "$CAMBIOS" ] || fallo "hay cambios sin commit en infra/juegos; haz commit antes de armar:
$CAMBIOS"
copiar() { # copiar <carpeta origen> <carpeta destino> <archivo…>
  local de=$1 a=$2; shift 2
  mkdir -p "$a"
  for archivo in "$@"; do
    [ -f "$de/$archivo" ] || fallo "falta $de/$archivo"
    cp "$de/$archivo" "$a/$archivo"
  done
}

rm -rf "$NUEVO"
mkdir -p "$NUEVO"
cp "$JUEGOS/favicon.svg" "$NUEVO/"

echo "Juegos"
copiar "$DIST/openttd" "$NUEVO/openttd" index.html juego.mjs juego.css cfg-inicial.mjs openttd.js openttd.wasm openttd.data
copiar "$DIST/freedoom" "$NUEVO/freedoom" index.html juego.mjs juego.css inicio.mjs controles.mjs controles.css \
  motor.js motor.wasm wads.json
copiar "$JUEGOS/marco" "$NUEVO/marco" marco.mjs marco.css textos.mjs gestos.mjs almacen.mjs

# Cada WAD va entero en gzip: pesa un tercio y queda bajo el límite sin partirlo.
for fase in freedoom1 freedoom2; do
  [ -f "$DIST/freedoom/$fase.wad" ] || fallo "falta $DIST/freedoom/$fase.wad"
  gzip -9 -n -c "$DIST/freedoom/$fase.wad" >"$NUEVO/freedoom/$fase.wad.gz"
done
python3 - "$NUEVO/freedoom/wads.json" <<'PY'
import json, sys
ruta = sys.argv[1]
indice = json.load(open(ruta, encoding="utf-8"))
for nombre, info in indice.items():
    info["partes"] = [f"{nombre}.gz"]
with open(ruta, "w", encoding="utf-8") as f:
    json.dump(indice, f, ensure_ascii=False, indent=2)
    f.write("\n")
PY
node "$AQUI/huellas.mjs" "$NUEVO"

echo "Fuentes"
F="$NUEVO/fuentes"
mkdir -p "$F/licencias"
cp "$FUENTES/openttd/openttd-$OPENTTD_VERSION-source.tar.xz" "$F/"
cp "$FUENTES/opengfxsrc/$OPENGFX_VERSION.tar.gz" "$F/opengfx-$OPENGFX_VERSION-source.tar.gz"
cp "$FUENTES/opensfxsrc/opensfx-$OPENSFX_VERSION-source.tar.xz" "$F/"
cp "$FUENTES/freedoom/v$FREEDOOM_VERSION.tar.gz" "$F/freedoom-$FREEDOOM_VERSION-source.tar.gz"
cp "$FUENTES/doomwasm/$DOOMWASM_COMMIT.tar.gz" "$F/doom-wasm-${DOOMWASM_COMMIT:0:7}-source.tar.gz"
cp "$FUENTES/openttd/codigo/openttd-$OPENTTD_VERSION/COPYING.md" "$F/licencias/openttd.txt"
cp "$FUENTES/opengfxsrc/codigo/OpenGFX-$OPENGFX_VERSION/LICENSE" "$F/licencias/opengfx.txt"
cp "$FUENTES/opensfxsrc/codigo/opensfx-$OPENSFX_VERSION-source/docs/license.txt" "$F/licencias/opensfx.txt"
cp "$FUENTES/freedoom/codigo/freedoom-$FREEDOOM_VERSION/COPYING.adoc" "$F/licencias/freedoom.txt"
cp "$FUENTES/doomwasm/codigo/doom-wasm-$DOOMWASM_COMMIT/COPYING.md" "$F/licencias/chocolate-doom.txt"
cp "$AQUI/fuentes.css" "$F/"

# Nuestros cambios, con fecha y dueño fijos para que el mismo árbol dé siempre el mismo archivo.
empaquetar() { # empaquetar <destino.tar.gz> <ruta…> (relativas a infra/juegos; solo lo que está en git)
  local destino=$1; shift
  (cd "$JUEGOS" && git ls-files -z --cached -- "$@" \
    | tar --null -T - --sort=name --mtime=@0 --owner=0 --group=0 --numeric-owner --transform 's,^,juegos/,' -cf - \
    | gzip -9 -n >"$destino")
}
empaquetar "$F/parches.tar.gz" openttd/parches doom/parches freedoom-es/textos-graficos.patch \
  freedoom-es/dehacked-es.txt freedoom-es/glifos freedoom-es/stbar freedoom-es/glosario.md
empaquetar "$F/scripts.tar.gz" .

peso() { LC_ALL=C awk -v b="$(stat -c %s "$1")" 'BEGIN {
  if (b >= 1048576) s = sprintf("%.1f MB", b / 1048576); else s = sprintf("%d KB", (b + 1023) / 1024)
  sub(/\./, ",", s); print s }'; }
fila() { # fila <archivo> <descripción>
  printf '      <li><a href="%s">%s</a><span>%s, %s</span></li>\n' "$1" "$1" "$2" "$(peso "$F/$1")"
}
(cd "$F" && sha256sum -- *.tar.* >sha256.txt)
{
  cat <<'HTML'
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Código fuente · Juegos de devnico.cl</title>
<meta name="description" content="El código fuente exacto de OpenTTD, Freedoom y Chocolate Doom que se compiló para juegos.devnico.cl, con los parches, los scripts y las licencias.">
<meta name="theme-color" content="#08090d">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="fuentes.css">
</head>
<body>
<main>
  <a class="marca" href="https://devnico.cl/juegos" aria-label="devnico.cl, volver a los juegos">n<span>.</span></a>
  <h1>Código fuente</h1>
  <p>Los juegos de este sitio se compilan a partir de estos archivos, sin agregarles nada más que lo que está en los
    parches. Están aquí para cumplir sus licencias y para que cualquiera pueda rehacer exactamente lo mismo.</p>

  <section aria-labelledby="original">
    <h2 id="original">Código original</h2>
    <ul>
HTML
  fila "openttd-$OPENTTD_VERSION-source.tar.xz" "OpenTTD $OPENTTD_VERSION, GPL-2.0"
  fila "opengfx-$OPENGFX_VERSION-source.tar.gz" "Gráficos OpenGFX $OPENGFX_VERSION, GPL-2.0"
  fila "opensfx-$OPENSFX_VERSION-source.tar.xz" "Sonidos OpenSFX $OPENSFX_VERSION, CC BY-SA 3.0"
  fila "freedoom-$FREEDOOM_VERSION-source.tar.gz" "Freedoom $FREEDOOM_VERSION, BSD-3-Clause"
  fila "doom-wasm-${DOOMWASM_COMMIT:0:7}-source.tar.gz" "Chocolate Doom en la versión doom-wasm de Cloudflare, GPL-2.0"
  cat <<'HTML'
    </ul>
  </section>

  <section aria-labelledby="cambios">
    <h2 id="cambios">Lo que cambia devnico.cl</h2>
    <ul>
HTML
  fila parches.tar.gz "Parches a OpenTTD y a Chocolate Doom, y la traducción de Freedoom al español"
  fila scripts.tar.gz "Todo para compilar y publicar: scripts, parches, traducciones y la página de cada juego"
  cat <<'HTML'
    </ul>
    <p class="pie">Las sumas SHA-256 de cada archivo están en <a href="sha256.txt">sha256.txt</a>.</p>
  </section>

  <section aria-labelledby="licencias">
    <h2 id="licencias">Licencias</h2>
    <ul>
      <li><a href="licencias/openttd.txt">openttd.txt</a><span>OpenTTD, GNU GPL versión 2</span></li>
      <li><a href="licencias/opengfx.txt">opengfx.txt</a><span>OpenGFX, GNU GPL versión 2</span></li>
      <li><a href="licencias/opensfx.txt">opensfx.txt</a><span>OpenSFX, Creative Commons BY-SA 3.0</span></li>
      <li><a href="licencias/freedoom.txt">freedoom.txt</a><span>Freedoom, BSD de 3 cláusulas</span></li>
      <li><a href="licencias/chocolate-doom.txt">chocolate-doom.txt</a><span>Chocolate Doom, GNU GPL versión 2</span></li>
    </ul>
  </section>

  <p class="pie">devnico.cl no está afiliado a OpenTTD, Freedoom, Chocolate Doom ni Cloudflare. Los nombres son de sus
    proyectos.</p>
</main>
</body>
</html>
HTML
} >"$F/index.html"

echo "Límite de 25 MiB por archivo"
grandes=$(find "$NUEVO" -type f -size +"$TOPE_BYTES"c)
[ -z "$grandes" ] || fallo "pasan de 25 MiB: $grandes"

rm -rf "$SITIO"
mv "$NUEVO" "$SITIO"
echo "Listo: $(find "$SITIO" -type f | wc -l) archivos, $(du -sh "$SITIO" | cut -f1)"
