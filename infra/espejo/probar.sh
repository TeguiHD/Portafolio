#!/usr/bin/env bash
# Pide páginas como si el sitio estuviera caído y comprueba que sale la copia. No apaga nada: usa la clave de prueba de cache-paginas.
#   bash infra/espejo/probar.sh [ruta…]
set -euo pipefail
export CLAVE; CLAVE=$(cat "$HOME/.config/portafolio/cache-paginas-prueba")
[ $# -gt 0 ] || set -- / /blog /herramientas/qr /juegos/solitario /ia/trino /indice-web-chilena /investigacion/veneno /robots.txt /sitemap.xml
probar() {
  # La clave va por la entrada estándar para que no quede en la lista de procesos.
  R=$(printf 'header = "x-cache-paginas-prueba: %s"\n' "$CLAVE" | curl -s -m 20 -K - -H 'x-cache-paginas-caida: 1' -A revision-portafolio/1.0 -o /dev/null -w '%{http_code} de «%header{x-cache-paginas}», %{size_download} bytes, %{time_total} s' "https://devnico.cl$1")
  case "$R" in '200 de «espejo»'*) echo "bien $1: $R";; *) echo "MAL  $1: $R"; return 1;; esac
}
export -f probar
printf '%s\n' "$@" | xargs -P 5 -I{} bash -c 'probar "$1"' _ {}
