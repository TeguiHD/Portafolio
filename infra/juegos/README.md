# Juegos de devnico.cl

OpenTTD y Freedoom compilados a WebAssembly, en español, servidos desde `juegos.devnico.cl` y abiertos desde el modo
escritorio y las páginas `/juegos` del sitio.

Diseño y plan: `APP/NEXT_APP/docs/superpowers/specs/2026-12-15-juegos-design.md` y
`APP/NEXT_APP/docs/superpowers/plans/2026-12-15-juegos.md`.

## Piezas

| Carpeta / archivo | Qué hace |
| --- | --- |
| `versiones.env` | Versiones y sumas SHA-256 de todo lo que se baja. Nada se usa sin comprobar su suma. |
| `descargar.sh <nombre>` | Baja una fuente, comprueba su suma (y su firma, si la tiene: la versión publicada de Freedoom, con la clave de `claves/`) y la descomprime en `.trabajo/fuentes/<nombre>/`. `descargar.test.sh` prueba que se exijan. |
| `jaula.sh` | Corre comandos con tope de memoria; `jaula.sh emsdk …` los corre en la imagen de compilación. |
| `emsdk/Containerfile` | Imagen de compilación: emsdk fijado, autotools, DeuTex y Pillow. |
| `marco/` | Capa común de los juegos: lienzo, pantalla completa, carga, avisos, créditos, gestos y almacenamiento (un juego abierto en una sola pestaña a la vez, con un cerrojo del navegador, para que dos copias no se borren las partidas). |
| `openttd/compilar.sh` | Compila OpenTTD en español y deja el juego y su página en `dist/openttd/`. |
| `openttd/juego.mjs`, `cfg-inicial.mjs` | Página de OpenTTD: configuración de la primera visita, toques como mouse, exportar e importar partidas. |
| `doom/compilar.sh` | Compila el motor de Freedoom (doom-wasm, de Chocolate Doom) con `doom/parches/` y deja `motor.js`, `motor.wasm` y la página en `dist/freedoom/`. |
| `doom/parches/` | Cambios al motor: Emscripten al día, sin red, textos largos y Latin-1, entrada de la página (teclas, joystick, giro y menú), partidas en el navegador, música OPL, controles de hoy (WASD, mouse, rueda), título de la pestaña y casillas de guardado traducidas. |
| `doom/juego.mjs`, `inicio.mjs` | Página de Freedoom: elegir fase, descargar su WAD según `wads.json`, partidas en IDBFS y pausa con el menú abierto. |
| `doom/controles.mjs`, `controles.css` | Controles táctiles (palanca, arrastre para girar y botones) y mando. Disparar y usar van como joystick: en los menús aceptan y vuelven. |
| `doom/prueba.html` | Página mínima para probar el motor sin el marco (`?wad=`, `?deh=`, `?arg=`). El WAD llega al motor con su nombre de archivo, del que deduce la fase. |
| `freedoom-es/dehacked-es.txt` | Textos de Freedoom en español: el DEHACKED original traducido, más los textos del motor que Freedoom deja en inglés. Términos en `freedoom-es/glosario.md`. |
| `freedoom-es/compilar.sh` | Compila Freedoom en español (las dos fases) y deja `freedoom1.wad`, `freedoom2.wad` y su índice `wads.json` en `dist/freedoom/`. |
| `freedoom-es/textos-graficos.patch` | Menús, intermedios, pausa, ayuda, créditos y final de la fase 1 en español, sobre el código de Freedoom. |
| `freedoom-es/glifos/` | Letras nuevas (Á É Í Ó Ú Ü Ñ ¡ ¿) de las dos tipografías; `dibujar.py` las rehace a partir de las de Freedoom. |
| `freedoom-es/stbar/` | Barra de estado con rótulos en español; `dibujar.py` la rehace a partir de la de Freedoom. |
| `freedoom-es/comprobar.py` | `--textos`: todo texto que el juego muestra está traducido, tiene letra y cabe en 320 px. `--graficos`: los gráficos de texto de los WAD caben donde los dibuja el motor y tienen todas sus letras. |
| `sitio/armar.sh` | Arma `dist/sitio/`, lo que se publica: los dos juegos con la huella del contenido en los archivos pesados (`sitio/huellas.mjs`), los WAD en gzip y `/fuentes/` con el código original, `parches.tar.gz`, `scripts.tar.gz`, las sumas y las licencias. |
| `sitio/worker.mjs`, `wrangler.toml` | Worker de `juegos.devnico.cl`: sirve los archivos, pone la CSP y las demás cabeceras, quita cookies y lleva la raíz a `devnico.cl/juegos`. |
| `sitio/publicar.sh` | Publica con wrangler (versión fija). El token y la cuenta salen de `~/.config/cloudflare/` sin imprimirse. |
| `sitio/comprobar.sh <url-base>` | Revisa lo publicado desde fuera: cabeceras exactas, sin cookies ni scripts de terceros, caché según la huella, WAD en gzip y nada sobre 25 MiB. |
| `favicon.svg` | Ícono del sitio de juegos. |

`.trabajo/` (descargas, compilaciones, caché de emscripten) y `dist/` (lo que se publica) no se versionan.

## Pruebas

```sh
node --test marco/*.test.mjs openttd/*.test.mjs doom/*.test.mjs sitio/*.test.mjs
python3 -I openttd/fusionar-lang.test.py
python3 -I freedoom-es/comprobar.test.py && python3 -I freedoom-es/comprobar.py --textos
bash freedoom-es/compilar.sh && python3 -I freedoom-es/comprobar.py --graficos dist/freedoom/freedoom1.wad dist/freedoom/freedoom2.wad
node_modules/.bin/playwright test -c playwright.config.mjs --workers=1   # sirve infra/juegos en 127.0.0.1:4173
bash descargar.test.sh && bash sitio/fuentes.test.sh
```

## Publicar

```sh
bash sitio/armar.sh && bash sitio/publicar.sh && bash sitio/comprobar.sh https://juegos.devnico.cl
JUEGOS_URL=https://juegos.devnico.cl node_modules/.bin/playwright test -c playwright.config.mjs --workers=1 \
  openttd/humo.spec.mjs doom/marco.spec.mjs
```

`armar.sh` se niega si hay cambios sin commit en `infra/juegos`: `/fuentes/` tiene que corresponder a un commit, y en
`scripts.tar.gz` entra solo lo que está en git. `comprobar.sh` revisa que cada archivo de `/fuentes/` responda 200 y
coincida con su `sha256.txt` (`comprobar.sh <url> fuentes` revisa solo eso).

La zona devnico.cl le inyecta al HTML la analítica de Cloudflare; el Worker lo evita con `no-transform`, solo en el
HTML, porque en los demás archivos también apagaría la compresión.

`node_modules` es un enlace a `APP/NEXT_APP/node_modules` (Playwright del sitio); las pruebas usan el Chrome instalado.

## Música de Freedoom

La música usa la emulación OPL de Chocolate Doom (sin MIDI). El reloj del OPL avanza con el audio del navegador,
así que el motor tiene que arrancar después del primer toque o clic: antes, el navegador no deja sonar nada y el
OPL espera hasta 2 s por cada consulta y sigue sin música (`doom/parches/07-musica-opl.patch`).

## Reglas

- Se compila de a una cosa a la vez y siempre con tope de memoria: una compilación sin tope deja sin memoria al resto.
- Los comandos de `jaula.sh emsdk` se lanzan desde dentro de `infra/juegos/`: es lo único que ve el contenedor.
