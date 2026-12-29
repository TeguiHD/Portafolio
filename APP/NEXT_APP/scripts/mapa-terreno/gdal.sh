#!/bin/bash
# Corre una orden dentro de GDAL, sin privilegios y sin red (RED=1 solo para bajar).
# /t es la carpeta de trabajo, /g estos guiones y /salida la carpeta donde quedan las capas.
# Orden completo: listas.py, bajar-mallas.py, arcgis.py y bajar-conaf.sh bajan los crudos (con RED=1); relieve.py, cobertura.py, conaf.py y gente.py
# los pasan a la cuadrícula común; mallas.py, zonas.py y puntos.py escriben las capas; los comprobar-*.py las revisan y ficha.py anota peso y SHA-256.
# Uso: TALLER=~/carpeta CAPAS=~/carpeta-de-capas ./gdal.sh python3 -I /g/relieve.py …
set -euo pipefail
G=$(cd "$(dirname "$0")" && pwd)
: "${TALLER:?falta TALLER, la carpeta de crudos y pruebas}" "${CAPAS:?falta CAPAS, la carpeta donde quedan los .pmtiles}"
red=none; [ -n "${RED:-}" ] && red=pasta
otras=(); for c in ${LEER:-}; do otras+=(-v "$c:/leer/$(basename "$c"):ro"); done
exec nice -n 15 podman run --rm --network "$red" --memory "${MEM:-2500m}" --memory-swap "${MEM:-2500m}" --cpus 4 --cap-drop all \
  --security-opt no-new-privileges --security-opt label=disable -e GDAL_CACHEMAX=256 -e GDAL_HTTP_USERAGENT=revision-portafolio/1.0 -e OPENBLAS_NUM_THREADS=4 \
  -v "$TALLER:/t" -v "$G:/g:ro" -v "$CAPAS:/salida" "${otras[@]}" -w /t "${GDAL_IMAGEN:-ghcr.io/osgeo/gdal:ubuntu-small-latest}" "$@"
