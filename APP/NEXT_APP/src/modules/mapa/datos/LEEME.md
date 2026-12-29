# Datos fijos del mapa

Los guiones están en `scripts/estudio-mapa/` y se corren desde `APP/NEXT_APP`. Todo se armó el 28 de diciembre de 2026.

| Archivo | Qué es | De dónde sale y con qué condición | Cómo se rehace |
|---|---|---|---|
| `comunas.json` | Límites de las comunas, como arcos compartidos | Biblioteca del Congreso Nacional, [Mapas vectoriales](https://www.bcn.cl/siit/mapas_vectoriales): uso libre «señalando como fuente a la Biblioteca del Congreso Nacional de Chile»; es referencial y no compromete al Estado en materia de límites | `node scripts/estudio-mapa/comunas.mjs <carpeta con comunas.shp>` |
| `chile.json` | Contorno del país muy simplificado, en anillos cerrados | De `comunas.json` | `node scripts/estudio-mapa/contorno.mjs` |
| `centros.json` | Un punto por comuna, donde vive la gente | Nombres y ubicación de OpenStreetMap ([ODbL](https://www.openstreetmap.org/copyright)) | `node scripts/estudio-mapa/centros.mjs <fondo nivel 12> <fondo nivel 11>` |
| `localidades.json` | 1.085 ciudades, pueblos y aldeas: nombre, latitud, longitud y clase (3, 2, 1) | Lo mismo | `node scripts/estudio-mapa/localidades.mjs` |
| `celdas-fijas.json` | 788 celdas de 0,01° que casi siempre están calientes, en centésimas de grado | Archivo histórico de [NASA FIRMS](https://firms.modaps.eosdis.nasa.gov/country/), 2022 a 2025: libre, citando la fuente | `python3 scripts/estudio-mapa/celdas-fijas.py <carpeta con los CSV por país y año>` |
| `celdas-solares.json` | 1.088 celdas de 0,01° del norte donde, de día, el satélite toma por fuego el reflejo de los paneles solares | Lo mismo, 2018 a 2025, solo NOAA-20 | `python3 scripts/estudio-mapa/celdas-solares.py <carpeta con un CSV por año>` |
| `ciudades.json` | 7.342 ciudades del mundo con su nombre en español, su país, latitud, longitud y clase (3, 2, 1) | [Natural Earth](https://www.naturalearthdata.com/), 10m populated places 5.1.2: dominio público | `node scripts/mundo/ciudades.mjs <ne_10m_populated_places.dbf>` |
| `paises.json` | La forma de cada país, como arcos compartidos, y su encuadre. Solo en el servidor | [Natural Earth](https://www.naturalearthdata.com/), 10m admin 0: dominio público | `node scripts/mundo/paises.mjs` |
| `paises-lista.json` | 224 países, sin Chile: código, nombre en español y encuadre. Es lo único de los países que baja el navegador | De `paises.json` y `ciudades.json` | `node scripts/mundo/lista-paises.mjs` |
| `estaciones-mundo.json` | Los aeropuertos que informan el tiempo, con su país y su importancia. Solo en el servidor | [Aviation Weather Center](https://aviationweather.gov/data/api/) de la NOAA: dominio público | `node scripts/mundo/paises.mjs` |

- **Comunas.** El archivo de la BCN trae 345; la 346, Antártica, no tiene polígono y se resuelve en `geo.ts` como todo lo que queda entre 53° y 90° O al sur de 60° S. Tampoco pertenece a ninguna la «Zona sin demarcar» de Campo de Hielo Sur. Contra el original de 64 MB, de 18.952 localidades cambian de comuna 67 (con el margen de 1 km): las que están pegadas al límite.
- **Celdas fijas.** Una celda está en la lista si hubo calor en 60 días distintos o más a menos de 1,5 km, o si la NASA la marcó cinco veces o más como volcán o fuente industrial. Un incendio que parta justo ahí no se vería como incendio: por eso los focos en estas celdas se cuentan aparte y no se botan.
- **Reflejos.** Los focos de baja confianza no se muestran: según la [NASA](https://www.earthdata.nasa.gov/data/instruments/viirs/viirs-i-band-375-m-active-fire-data), de día suelen ser el reflejo del sol. Los que igual llegan desde las celdas solares se cuentan con los fijos, pero solo de día: un fuego de noche en ese mismo lugar sí aparece.
- **Ciudades del mundo.** Natural Earth trae un nombre en español por lugar, copiado de Wikidata: hay bromas, ciudades cambiadas y «Municipio de…». Se acepta solo si es el mismo nombre con tildes, si se parece o si está en la lista revisada a mano del guion; si no, queda el internacional. Los territorios en disputa van como en Naciones Unidas: Crimea en Ucrania, el Sáhara Occidental aparte.
- **Países.** Un foco es del país donde cae. En Chile se apartan las mismas fundiciones y paneles que en su propia vista; en los demás países no hay una lista así, y puede contarse una planta. Un sismo en el mar es de la costa más cercana, y a menos de 50 km de una frontera es de los dos países.
- **Contra ayer.** El fuego, los sismos y la luz traen su propio dato de ayer. Del resto, `scripts/mundo/memoria.mts` guarda una foto por hora durante 26 horas. Si falta la foto de esa hora no se compara con otra.
- **Fondo del mapa.** No va en git: `node scripts/mapa-base.mjs`.
