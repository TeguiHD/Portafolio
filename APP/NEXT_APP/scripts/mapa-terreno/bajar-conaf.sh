#!/bin/bash
# Bosques del Catastro de CONAF, región por región, con el contorno simplificado a unos 10 m.
set -u; cd "$(dirname "$0")"
for i in $(seq 0 24); do python3 -I arcgis.py "https://esri.ciren.cl/server/rest/services/USOS_DE_LA_TIERRA__CONAF/MapServer/$i" "$TALLER/crudos/conaf/$i" where="uso LIKE 'Bosq%'" outFields=subuso,uso_tierra maxAllowableOffset=0.0001 || echo "FALLÓ $i"; done
