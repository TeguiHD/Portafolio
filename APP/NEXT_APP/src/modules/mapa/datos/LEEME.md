# Datos fijos del mapa

Los guiones están en `scripts/estudio-mapa/` y se corren desde `APP/NEXT_APP`. Todo se armó el 28 de diciembre de 2026.

| Archivo | Qué es | De dónde sale y con qué condición | Cómo se rehace |
|---|---|---|---|
| `comunas.json` | Límites de las comunas, como arcos compartidos | Biblioteca del Congreso Nacional, [Mapas vectoriales](https://www.bcn.cl/siit/mapas_vectoriales): uso libre «señalando como fuente a la Biblioteca del Congreso Nacional de Chile»; es referencial y no compromete al Estado en materia de límites | `node scripts/estudio-mapa/comunas.mjs <carpeta con comunas.shp>` |
| `chile.json` | Contorno del país muy simplificado, en anillos cerrados | De `comunas.json` | `node scripts/estudio-mapa/contorno.mjs` |
| `centros.json` | Un punto por comuna, donde vive la gente | Nombres y ubicación de OpenStreetMap ([ODbL](https://www.openstreetmap.org/copyright)) | `node scripts/estudio-mapa/centros.mjs <fondo nivel 12> <fondo nivel 11>` |
| `localidades.json` | 1.085 ciudades, pueblos y aldeas: nombre, latitud, longitud y clase (3, 2, 1) | Lo mismo | `node scripts/estudio-mapa/localidades.mjs` |
| `celdas-fijas.json` | 788 celdas de 0,01° que casi siempre están calientes, en centésimas de grado | Archivo histórico de [NASA FIRMS](https://firms.modaps.eosdis.nasa.gov/country/), 2022 a 2025: libre, citando la fuente | `python3 scripts/estudio-mapa/celdas-fijas.py <carpeta con los CSV por país y año>` |

- **Comunas.** El archivo de la BCN trae 345; la 346, Antártica, no tiene polígono y se resuelve en `geo.ts` como todo lo que queda entre 53° y 90° O al sur de 60° S. Tampoco pertenece a ninguna la «Zona sin demarcar» de Campo de Hielo Sur. Contra el original de 64 MB, de 18.952 localidades cambian de comuna 67 (con el margen de 1 km): las que están pegadas al límite.
- **Celdas fijas.** Una celda está en la lista si hubo calor en 60 días distintos o más a menos de 1,5 km, o si la NASA la marcó cinco veces o más como volcán o fuente industrial. Un incendio que parta justo ahí no se vería como incendio: por eso los focos en estas celdas se cuentan aparte y no se botan.
- **Fondo del mapa.** No va en git: `node scripts/mapa-base.mjs`.
