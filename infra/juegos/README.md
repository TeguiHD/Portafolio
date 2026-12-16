# Juegos de devnico.cl

OpenTTD y Freedoom compilados a WebAssembly, en español, servidos desde `juegos.devnico.cl` y abiertos desde el modo
escritorio y las páginas `/juegos` del sitio.

Diseño y plan: `APP/NEXT_APP/docs/superpowers/specs/2026-12-15-juegos-design.md` y
`APP/NEXT_APP/docs/superpowers/plans/2026-12-15-juegos.md`.

## Piezas

| Carpeta / archivo | Qué hace |
| --- | --- |
| `versiones.env` | Versiones y sumas SHA-256 de todo lo que se baja. Nada se usa sin comprobar su suma. |
| `descargar.sh <nombre>` | Baja una fuente, la comprueba y la descomprime en `.trabajo/fuentes/<nombre>/`. |
| `jaula.sh` | Corre comandos con tope de memoria; `jaula.sh emsdk …` los corre en la imagen de compilación. |
| `emsdk/Containerfile` | Imagen de compilación: emsdk fijado, autotools, DeuTex y Pillow. |

`.trabajo/` (descargas, compilaciones, caché de emscripten) y `dist/` (lo que se publica) no se versionan.

## Reglas

- Se compila de a una cosa a la vez y siempre con tope de memoria: una compilación sin tope deja sin memoria al resto.
- Los comandos de `jaula.sh emsdk` se lanzan desde dentro de `infra/juegos/`: es lo único que ve el contenedor.
