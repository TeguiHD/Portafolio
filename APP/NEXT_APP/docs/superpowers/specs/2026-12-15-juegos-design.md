# Juegos en devnico.cl: OpenTTD y Freedoom

Fecha: 15-12-2026. Estado: **aprobado por el dueño el 15-12**, con dos condiciones que agregó: todo en español (también Freedoom) y terminación profesional.

## Intención

El dueño quiere en el portafolio juegos que existen, que de verdad den ganas de sentarse a jugar (no un ping-pong), al
estilo de los sitios que corren juegos completos en el navegador. Eligió dos juegos libres y completos:

- **OpenTTD** (Transport Tycoon libre: trenes, buses, barcos, ciudades), y
- **Freedoom** (shooter clásico en primera persona, contenido 100 % libre) sobre el motor **Chocolate Doom** en WebAssembly
  (adaptación de Cloudflare, `cloudflare/doom-wasm`).

Condición del dueño: **optimizados para toda pantalla y todo dispositivo**, y **con mucho cuidado de proteger su
computador y a los visitantes** (el sitio se sirve desde una VM en su casa).

Por qué: que devnico.cl destaque, que la gente se quede y vuelva, y ganar búsquedas en español del tipo «jugar OpenTTD
en el navegador».

## Objetivos

1. Los dos juegos se juegan completos en el navegador, sin instalar nada, en PC, tablet y teléfono.
2. Se abren como apps del modo escritorio y desde una página pública `/juegos`.
3. Nada de los juegos pasa por el PC del dueño ni toca las sesiones de devnico.cl.
4. La portada y el resto del sitio no se vuelven más lentos (los juegos se descargan solo cuando alguien pulsa «Jugar»).
5. Cumplir las licencias (GPL-2.0 y las de los gráficos y sonidos) a la vista de cualquiera.

## Condiciones del dueño al aprobar

- **Todo en español.** Ningún texto en inglés en el uso normal: menús, mensajes en pantalla, textos entre niveles,
  ayuda, créditos, nombres de niveles y la capa propia. Ortografía completa, con tildes, ñ, ¿ y ¡.
- **Profesional.** Con la terminación de un producto publicado: traducción revisada y con términos coherentes, tipografía
  y gráficos con la estética original de cada juego, carga sin saltos, sin errores en la consola, y probado en PC, tablet y
  teléfono.

## No objetivos

- Multijugador, salas o servidores de juego (exigiría un servidor en la casa del dueño).
- Descargar contenido en línea desde dentro de los juegos (BaNaNaS de OpenTTD, WAD de terceros).
- Easter eggs, juegos propios u otros juegos: quedan para después.

## Anti-objetivos (aunque funcione, sería un fracaso)

- Que un juego pueda leer cookies, almacenamiento o sesiones de devnico.cl (panel, portal de clientes).
- Que el servidor de la casa haga de proxy o reciba tráfico de los juegos.
- Que la página `/juegos` descargue decenas de MB solo por visitarla, o que empeore el PageSpeed del sitio.
- Usar el nombre o el material de Doom/id Software o de cualquier juego comercial. El juego se llama **Freedoom**.
- Una interfaz con aire de «kit de IA» (ver la memoria del proyecto: marca «n.», sin cajas de aviso ni rótulos en
  mayúsculas).

## Enfoques considerados

- **A. Compilarlos nosotros y servirlos desde `juegos.devnico.cl` en Cloudflare (elegido por el dueño).** Origen
  separado del sitio, sin pasar por el PC, con una capa propia de adaptación a cada pantalla.
- B. Servirlos desde la VM, en el mismo dominio. Menos piezas, pero cada descarga pasa por la conexión de la casa y los
  juegos comparten origen con el panel. Descartado.
- C. Insertar versiones alojadas por terceros. Sin controles táctiles, con posible publicidad y sin control de su
  disponibilidad. Descartado.

## Diseño

### 1. Alojamiento: `juegos.devnico.cl`

- Un Worker de Cloudflare con **archivos estáticos** (Workers Static Assets, publicado con `wrangler`), con dominio
  propio `juegos.devnico.cl` en la zona devnico.cl. Sin código de servidor propio más allá de poner cabeceras.
- Cabeceras de todas las respuestas:
  - `Content-Security-Policy`: `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self';
    img-src 'self' data: blob:; style-src 'self'; frame-ancestors 'self' https://devnico.cl; base-uri 'none';
    form-action 'none'; object-src 'none'`. Con `connect-src 'self'` el juego no puede conectarse a nada fuera de su origen.
  - `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cross-Origin-Resource-Policy: same-site`,
    `Permissions-Policy` que solo permita `fullscreen` y `gamepad` (más lo que la pantalla completa o el bloqueo del
    puntero necesiten).
  - Archivos con huella en el nombre: `Cache-Control: public, max-age=31536000, immutable`. HTML: sin caché larga.
- Sin cookies, sin analítica, sin terceros.
- Límite de Cloudflare: 25 MiB por archivo. Lo que lo supere se guarda partido o comprimido y se rearma en el navegador
  (la forma la decide quien construye).
- **Cómo se monta:** la zona y la ruta se crean con la API de Cloudflare y el token de `~/.config/cloudflare/token`.
  Si al token le falta un permiso, se le pide al dueño que lo agregue.

### 2. Compilación reproducible

- Scripts en el repo (público) bajo `infra/juegos/`: compilar OpenTTD, compilar el motor de Freedoom y publicar.
- Todo se compila dentro de contenedores podman con la versión de emsdk fijada, en una jaula de memoria (`systemd-run
  --user --scope -p MemoryMax=3000M`, `-j2`), una compilación a la vez. Nunca `next dev`.
- Versiones fijadas:
  - OpenTTD **15.3**, con su `os/emscripten` oficial. No usa hilos, así que no hace falta aislamiento entre orígenes
    (COOP/COEP).
  - OpenGFX y OpenSFX (gráficos y sonidos libres).
  - `cloudflare/doom-wasm` en un commit fijo, con sus opciones de emscripten modernizadas: sin `SAFE_HEAP`, con
    `EXPORTED_RUNTIME_METHODS` y sin red. Su configuración actual usa opciones antiguas.
  - Freedoom **0.13.0**, comprobado con su suma y su firma.
- Lo que se publica se arma en una carpeta de salida y se sube completa.

### 3. Capa de adaptación (común a los dos juegos)

Una página propia por juego en `juegos.devnico.cl`, con piezas compartidas.

- **Tamaño.** El lienzo ocupa todo su contenedor y se ajusta al girar o redimensionar, con la densidad de píxeles
  limitada para que no se vuelva lento en pantallas de alta densidad.
- **Orientación.** En teléfonos en vertical aparece «Gira el teléfono para jugar», con el juego en pausa.
- **Pantalla completa.** Botón propio. Donde no exista la API (iPhone), el juego ocupa toda la ventana (`100dvh`).
- **Carga.** Pantalla de carga con avance real y el peso de la descarga. Pausa cuando la pestaña se oculta. El sonido
  se activa con el primer toque.
- **Créditos y licencias** a un toque: proyecto, licencia, enlace al código exacto y a nuestros scripts.
- **Identidad visual** de devnico.cl en la carga y los botones, sin tapar el juego.

### 4. OpenTTD

- **Idioma.** La traducción oficial de OpenTTD 15.3 al español de España está completa (4721/4721 textos); la de
  México tiene 4681. Se usa `spanish_MX` como base, por ser más cercana al público chileno, y los 40 textos que le
  faltan se completan con los de `spanish`, para que no aparezca ningún texto en inglés. El juego arranca en español
  desde la primera vez. Del paquete salen los documentos en inglés del visor de textos (README, changelog y otros).
- **Tamaño de la interfaz.** En la primera ejecución se escribe un `openttd.cfg` inicial con la escala según la
  pantalla: más grande en teléfonos, intermedia en tablets, automática en PC. Las cifras exactas las decide quien
  construye, probando.
- **Tacto.**
  - Tocar es un clic.
  - Mantener presionado es el clic derecho.
  - Arrastrar con un dedo mueve el mapa.
  - Pellizcar es zoom (se traduce a la rueda del mouse).
  - El mapa se arrastra con el botón izquierdo cuando el dispositivo es táctil.
- **Partidas.**
  - Se guardan en el dispositivo; el `IDBFS` oficial ya lo hace.
  - Se agregan botones para **exportar** la partida a un archivo e **importarla**, para no perderla si el navegador
    borra los datos.
- **Red.** Sin multijugador ni contenido en línea: las opciones de red quedan ocultas o inútiles y la CSP lo garantiza.

### 5. Freedoom

- **Fases.** Fase 1 y Fase 2, a elección en la pantalla de inicio.
- **Teclado y mouse.** Con bloqueo del puntero al hacer clic en el juego.
- **Control (gamepad).** Por SDL; quien construye comprueba que funcione.
- **Controles táctiles**, visibles solo en dispositivos táctiles. Su aspecto lo decide quien construye.
  - Palanca virtual a la izquierda (avanzar y desplazarse).
  - Arrastrar en la mitad derecha para girar.
  - Botones: disparar, usar/abrir, arma siguiente, mapa y menú.
  - Se adaptan al tamaño de pantalla y vibran en Android si se puede.
- **Entrada táctil.** Va por una función exportada del motor (C, `EMSCRIPTEN_KEEPALIVE`) que inserta eventos de SDL, no
  por eventos de teclado falsos del DOM.
- **Partidas guardadas.** La carpeta de guardado se monta en `IDBFS` y se sincroniza después de guardar.
- **Música.** Por la emulación OPL de Chocolate Doom si funciona en WebAssembly; si no, sin música.
- **Traducción al español** (Freedoom no la tiene):
  - **Textos del motor y del juego**: mensajes en pantalla, menús escritos, textos entre episodios y nombres de niveles
    en el mapa. Van en un parche DEHACKED en español, con los textos originales del motor como clave. El motor se
    compila para aceptar reemplazos más largos que los originales.
  - **Gráficos con texto**: títulos de menú, pantalla de dificultad, intermedios (muertes, objetos, secretos, tiempo),
    nombres de niveles, ayuda y créditos. Freedoom los genera desde texto con su propia tipografía (`graphics/text/`:
    `config.py`, `help.txt`, `credit.txt`); se regeneran con los textos en español.
  - **Letras que faltan**: la tipografía grande (`fontchars`) y la pequeña de los mensajes (`STCFN*`) solo traen ASCII.
    Se dibujan Á É Í Ó Ú Ü Ñ ¡ ¿ y sus minúsculas donde corresponda, con el mismo estilo de píxel. Se parchea el motor
    para que muestre esos caracteres en los mensajes.
  - Los rótulos de la barra de estado que estén dibujados (munición, salud, armas, blindaje) se rehacen en español con
    el mismo estilo.
  - Todo se arma desde el código fuente de Freedoom 0.13.0 con su propio sistema de compilación. El resultado son las
    dos fases en español.

### 6. Integración en devnico.cl

- **CSP del sitio** (`src/proxy.ts`): agregar `frame-src 'self' https://juegos.devnico.cl`. Hoy no hay `frame-src` y
  rige `child-src 'self'`.
- **Permissions-Policy del sitio** (`src/proxy.ts`): hoy es `fullscreen=(self)` y `autoplay=()`, y `gamepad` no
  aparece. En las páginas que muestran un juego (`/escritorio` y `/juegos/*`) debe permitir `fullscreen`, `gamepad` y
  `autoplay` también a `"https://juegos.devnico.cl"`. Si no, el `allow` del iframe no basta. El resto del sitio queda
  como está.
- **Modo escritorio.**
  - Nuevo tipo de app «juego» en `src/modules/escritorio/apps.ts`, con un iframe de otro origen.
  - El iframe lleva `sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-popups
    allow-popups-to-escape-sandbox"` y `allow="fullscreen; gamepad; autoplay"`.
  - `allow-same-origin` mantiene el origen propio `juegos.devnico.cl`, necesario para guardar partidas. Es seguro
    porque ese origen no es el del sitio.
  - El manejo actual de ventanas no debe intentar leer el documento del iframe: es de otro origen y fallaría.
  - Íconos propios, carpeta «Juegos» en el Explorador y entrada en el menú Inicio.
- **Páginas públicas.**
  - `/juegos` y `/juegos/openttd`, `/juegos/freedoom`, indexables.
  - Cada una con descripción en español, controles por dispositivo, requisitos, créditos y licencias, y datos
    estructurados `VideoGame`.
  - El juego aparece como **fachada**: imagen y botón «Jugar (descarga N MB)». Solo al pulsar se carga el iframe. Así
    la página no descarga el juego ni afecta el PageSpeed.
- **Descubrimiento.** Las rutas se agregan al sitemap, a `llms.txt` y a IndexNow después de desplegar.

### 7. Licencias y créditos

- OpenTTD y Chocolate Doom (GPL-2.0), OpenGFX (GPL-2.0), OpenSFX (su licencia) y Freedoom (BSD-3).
- Cada juego muestra sus créditos y enlaza al código fuente exacto que se compiló, a los parches y a nuestros scripts.
  **Decisión mía:** todo eso se publica en `juegos.devnico.cl/fuentes/`, junto a los binarios (archivos del código
  original que se compiló, parches y scripts). Así se cumple la GPL sin depender de subir el repo a GitHub, que no está
  aprobado.
- Se aclara que el sitio no está afiliado a los proyectos.

### 8. Pruebas

- **Playwright, contra devnico.cl** (en `tests/e2e/`):
  - La app «juego» abre un iframe con el `sandbox` y el `allow` esperados.
  - La CSP incluye el `frame-src`.
  - `/juegos/*` responde 200, tiene datos estructurados y no carga el iframe hasta pulsar «Jugar».
- **Pruebas de humo de cada juego, contra `juegos.devnico.cl`**, en escritorio y emulando teléfono:
  - La página carga sin errores en la consola.
  - El lienzo se pinta (no queda negro) tras unos segundos.
  - En vertical aparece el aviso de girar.
  - En táctil se ven los controles de Freedoom.
- Lighthouse de la portada y de `/juegos` antes y después: sin retroceso.
- Prueba manual del dueño en su teléfono.

## Decisiones tomadas en la revisión (a criterio mío, el dueño puede corregirlas)

- **Base de código:** se trabaja sobre el cambio a devnico.cl que está en producción (hoy sin commit). Si el dueño
  autoriza, ese cambio va primero en un commit aparte; si no, el trabajo de los juegos queda también sin commit. Nunca
  se parte de 7ca5334, porque desplegar desde ahí devolvería el sitio a nicoholas.dev.
- **Credencial de Cloudflare:** la publicación se automatiza con el token de `~/.config/cloudflare/token`, que vence el
  22-12-2026. O se publica antes de esa fecha, o el dueño renueva el token (ya estaba pendiente).
- **Cookies entre subdominios:** `juegos.devnico.cl` es otro origen, pero el mismo «sitio», y podría escribir cookies
  para `devnico.cl`. Se acepta el riesgo: ahí solo hay archivos estáticos propios con una CSP estricta, sin código de
  terceros; además, el Worker quita cualquier `Set-Cookie` y los motores no tocan `document.cookie`. Cambiar las cookies
  de sesión a `__Host-` (cerraría la sesión de todos una vez) queda como mejora de seguridad aparte.

## Lo que queda a criterio de quien construye

- La versión exacta de emsdk.
- Cómo partir o comprimir archivos grandes.
- Las cifras de escala de interfaz.
- El aspecto de los controles táctiles y de la pantalla de carga, dentro de la identidad del sitio.
- La forma concreta de exportar e importar partidas.
- Cualquier parche menor a los proyectos originales que haga falta para compilar o para la entrada táctil, publicado
  junto a los scripts.

## Riesgos conocidos

- `doom-wasm` usa opciones antiguas de emscripten: puede requerir parches para compilar con un emsdk moderno.
- OpenTTD web no usa FreeType: el español funciona con la fuente de sprites, pero no habría alfabetos no latinos (no se
  necesitan).
- iPhone no tiene pantalla completa real para páginas: se usa el modo «ocupar toda la ventana».
- La primera descarga (15 a 25 MB por juego) pesa en datos móviles: por eso la fachada avisa el tamaño.
- Compilar en el PC del dueño consume memoria: siempre en jaula y de a una.
