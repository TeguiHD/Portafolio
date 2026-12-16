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
| `marco/` | Capa común de los juegos: lienzo, pantalla completa, carga, avisos, créditos, gestos y almacenamiento. |
| `openttd/compilar.sh` | Compila OpenTTD en español y deja el juego y su página en `dist/openttd/`. |
| `openttd/juego.mjs`, `cfg-inicial.mjs` | Página de OpenTTD: configuración de la primera visita, toques como mouse, exportar e importar partidas. |
| `doom/compilar.sh` | Compila el motor de Freedoom (doom-wasm, de Chocolate Doom) con `doom/parches/` y deja `motor.js` y `motor.wasm` en `dist/freedoom/`. |
| `doom/prueba.html` | Página mínima para probar el motor sin el marco (`?wad=`, `?deh=`, `?arg=`). |
| `freedoom-es/dehacked-es.txt` | Textos de Freedoom en español: el DEHACKED original traducido, más los textos del motor que Freedoom deja en inglés. Términos en `freedoom-es/glosario.md`. |
| `freedoom-es/comprobar.py --textos` | Revisa que todo texto que el juego muestra esté traducido, tenga letra en la tipografía y quepa en 320 px. |
| `favicon.svg` | Ícono del sitio de juegos. |

`.trabajo/` (descargas, compilaciones, caché de emscripten) y `dist/` (lo que se publica) no se versionan.

## Pruebas

```sh
node --test marco/*.test.mjs openttd/*.test.mjs
python3 -I openttd/fusionar-lang.test.py
python3 -I freedoom-es/comprobar.test.py && python3 -I freedoom-es/comprobar.py --textos
node_modules/.bin/playwright test -c playwright.config.mjs --workers=1   # sirve infra/juegos en 127.0.0.1:4173
```

`node_modules` es un enlace a `APP/NEXT_APP/node_modules` (Playwright del sitio); las pruebas usan el Chrome instalado.

## Música de Freedoom

La música usa la emulación OPL de Chocolate Doom (sin MIDI). El reloj del OPL avanza con el audio del navegador,
así que el motor tiene que arrancar después del primer toque o clic: antes, el navegador no deja sonar nada y el
OPL espera hasta 2 s por cada consulta y sigue sin música (`doom/parches/07-musica-opl.patch`).

## Reglas

- Se compila de a una cosa a la vez y siempre con tope de memoria: una compilación sin tope deja sin memoria al resto.
- Los comandos de `jaula.sh emsdk` se lanzan desde dentro de `infra/juegos/`: es lo único que ve el contenedor.
