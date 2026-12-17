# Juegos propios y Hypersomnia: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reemplazar OpenTTD y Freedoom por Gato, Cuatro en línea y Ajedrez hechos aquí, contra un bot, más Hypersomnia incrustado, con el área de juego al ancho de la ventana, en /juegos, la portada y el modo escritorio.

**Architecture:** Cada juego propio es un `motor.ts` puro (reglas y bot, probado sin navegador) más un componente de React que se usa igual en `/juegos/<slug>` y como ventana del escritorio. Los bots piensan en un Web Worker con tiempo límite; el de ajedrez es Stockfish en WebAssembly, servido desde el sitio con una CSP propia solo para su Worker. Hypersomnia va en un iframe con sandbox detrás de una fachada.

**Tech Stack:** Next 16 App Router, React 19, TypeScript, Web Workers, chess.js (BSD-2), Stockfish lite de un hilo (GPL-3), Playwright 1.57, sharp (capturas AVIF), wrangler (Worker de redirección).

**Spec:** `docs/superpowers/specs/2026-12-16-juegos-propios-design.md`

## Global Constraints

- Todo en español; tono del sitio: directo, segunda persona, sin vender. Sin cajas de aviso, sin rótulos en mayúsculas, sin numeración decorativa; marca «n.» con su punto de acento.
- Colores y tipografía por las variables de tema claro y oscuro del sitio; nada de colores fijos fuera de los tableros.
- Dependencias nuevas permitidas: solo `chess.js` y los archivos de Stockfish lite de un hilo.
- La portada no descarga código de juegos, motor ni iframe al cargar (imágenes diferidas y precarga de rutas de Next sí).
- La CSP de las páginas no gana `'wasm-unsafe-eval'` por los juegos; solo la respuesta del Worker de Stockfish la lleva.
- `frame-src` y la Permissions-Policy (fullscreen, gamepad, autoplay) delegan a `https://play.hypersomnia.io` en todas las páginas.
- El bot nunca bloquea la página; pausa mínima visible de 350 ms antes de mostrar su jugada.
- Desde 600 px de alto de ventana, tablero y controles principales a la vista; el tablero no baja de 280 px.
- Sin sonido. `prefers-reduced-motion` respetado. Fin de partida en `<dialog>` nativo.
- modern-web-guidance antes de escribir cada interfaz (diálogo, grillas con tabindex móvil, animaciones, container queries) y su sección al cerrar.
- PC: compilar solo con `systemd-run --user --scope -q -p MemoryMax=3800M -p MemorySwapMax=0 -E NEXT_BUILD_CPUS=3 -- nice -n 15 taskset -c 0-3 node_modules/.bin/next build`, una tarea pesada a la vez, mirando `free -m` antes; nunca `next dev`.
- Pruebas de lógica: `~/Documentos/Paginas/portafolio-vm/probar-logica.sh <spec>`. Pruebas de página: compilar, `prod-local.sh arriba` (con `redis-prueba` en el puerto 6399) y `prod-local.sh probar <specs>`.
- Commits en español, `tipo(ámbito): resumen` y un cuerpo que dice qué cambia para quien usa el sitio; cierran con `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Sin push.
- Ejecución directa, sin agentes; Codex solo en modo lectura sobre una carpeta con el material a revisar.

## Review Focus

1. Recargar a mitad de partida, también mientras el bot piensa: la partida vuelve tal cual y, si le tocaba al bot, vuelve a pedir su jugada; nunca queda «pensando» para siempre.
2. Dos pestañas del mismo juego: terminar una partida en cada una suma ambos resultados (el marcador se lee y se suma al guardar, no se pisa con lo que había en memoria).
3. `localStorage` bloqueado o lleno (Safari privado, cookies bloqueadas): el juego se juega igual, sin errores en consola, solo sin guardar.
4. El Worker no arranca o Stockfish no se descarga: Gato y Cuatro juegan con la jugada de respaldo; Ajedrez dice qué pasó y ofrece reintentar, sin dejar el tablero muerto.
5. En el escritorio, ventana chica, redimensionada o minimizada mientras el bot piensa: el tablero se ajusta al contenedor y la jugada del bot aparece al volver.

---

### Task 1: Comprobar Hypersomnia dentro de un iframe (prueba desechable)

Decide §5.6 antes de construir: iframe, pestaña aparte o no publicar.

**Files:**
- Create (desechable, fuera del repo): `/tmp/claude-1000/s/385006621163/scratchpad/hs/marco.html`, `hs/probar.mjs`

**Interfaces:**
- Produces: la línea del ledger `Task 1: Ruling: HYPERSOMNIA = iframe | pestaña | no — <evidencia> — pesoMB = <N>`; las tareas 3 y 12 la leen.

- [ ] **Step 1:** `marco.html` incrusta `https://play.hypersomnia.io/` con `sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-popups allow-popups-to-escape-sandbox"` y `allow="fullscreen; gamepad; autoplay"`, servido en `http://127.0.0.1:4180` sin cabeceras COOP/COEP.
- [ ] **Step 2:** `probar.mjs` (Playwright, Chrome del sistema con GPU por software) abre el marco con perfil limpio, espera el menú, registra bytes transferidos hasta el menú y saca capturas; luego recarga (service worker ya registrado) y repite.
Expected: capturas del menú en ambas cargas, sin mensaje de aislamiento entre orígenes, y bytes medidos.
- [ ] **Step 3:** Desde el menú, empezar una partida contra bots sin cuenta (clics guiados por capturas).
Expected: captura dentro de una partida.
- [ ] **Step 4:** Registrar la decisión en el ledger. Si carga y se juega como invitado: `iframe`. Si carga solo en pestaña propia: `pestaña`. Si exige cuenta: `no` (Hypersomnia queda fuera de las tareas 3, 11 y 12 y se avisa al dueño en el mensaje final). pesoMB = bytes medidos redondeados hacia arriba.

### Task 2: Retirar OpenTTD y Freedoom y nuevo modelo de datos

**Files:**
- Modify: `src/lib/juegos.ts` (reescrito), `src/modules/juegos/datos.ts`, `next.config.mjs` (redirecciones), `src/proxy.ts:21,380-446` (origen de juegos), `src/app/sitemap.ts:59-62`, `src/app/llms.txt/route.ts:75-76`, `src/modules/escritorio/apps.ts:1,41-50,77-90`, `src/modules/escritorio/aplicaciones/vfs.ts:107-110`, `src/modules/escritorio/Ventana.tsx:5,266`, `src/modules/escritorio/iconos/dibujos.ts:10,98-120`, `src/modules/landing/viva/Rincones.tsx` (lista vacía tolerada hasta la tarea 12)
- Delete: `public/juegos/openttd*`, `public/juegos/freedoom*`, archivos versionados de `../../infra/juegos/` (con `git rm`; lo no versionado queda en disco)
- Create: `../../infra/juegos-redireccion/worker.mjs`, `worker.test.mjs`, `wrangler.toml`, `publicar.sh`, `README.md`
- Test: `tests/e2e/juegos.spec.ts` (reescrito), `tests/e2e/juegos-redireccion-logica.spec.ts`, ajustes en `escritorio-juegos.spec.ts`, `escritorio.spec.ts`, `escritorio-logica.spec.ts`, `seo-crawl.spec.ts`, `viva-pie.spec.ts`, `viva-rincones.spec.ts`; borrar `juegos-produccion.spec.ts`

**Interfaces:**
- Produces, en `src/lib/juegos.ts`:
  ```ts
  export const ORIGEN_HYPERSOMNIA = "https://play.hypersomnia.io";
  export const SANDBOX_HYPERSOMNIA = "allow-scripts allow-same-origin allow-pointer-lock allow-popups allow-popups-to-escape-sandbox";
  export const PERMISOS_HYPERSOMNIA = "fullscreen; gamepad; autoplay";
  export type SlugJuego = "gato" | "cuatro-en-linea" | "ajedrez" | "hypersomnia";
  export interface Juego {
      slug: SlugJuego; nombre: string; resumen: string; descripcion: string;
      tipo: "propio" | "incrustado";
      detalle: string;            // «Contra un bot, tres niveles» / «En línea o contra bots»
      genero: string;
      controles: { pc: string[]; tactil: string[] };
      creditos: { proyecto: string; licencia: string; sitio: string }[];
      url?: string; pesoMB?: number;   // solo los incrustados
      tam: [number, number];           // ventana del escritorio
  }
  export const JUEGOS: Juego[];        // crece tarea a tarea: aquí queda vacío
  export function juegoPorSlug(slug: string): Juego | undefined;
  ```
  `CAPTURA` en `datos.ts` pasa a `Partial<Record<SlugJuego, [number, number]>>`; `FUENTES_JUEGOS` desaparece; `videoGameSchema` usa como autor a la Persona del sitio en los propios y al proyecto (`creditos[0]`) en los incrustados.

- [ ] **Step 1: Pruebas que fallan.** En `juegos.spec.ts`: `GET /juegos/openttd` y `/juegos/freedoom` responden 308 con `location` `/juegos`; la CSP de `/` no menciona `juegos.devnico.cl` y su Permissions-Policy tampoco; `/escritorio?abrir=juegos/openttd` abre el escritorio sin ventana ni error en consola; el sitemap no lista openttd ni freedoom. En `juegos-redireccion-logica.spec.ts` (importa `../../../../infra/juegos-redireccion/worker.mjs`): `fetch` de `https://juegos.devnico.cl/openttd/?x=1` y de `/` devuelven 301 a `https://devnico.cl/juegos`, y un `http://` también.
- [ ] **Step 2:** Correr ambas. Expected: FAIL (hoy 200 en las páginas viejas y el Worker no existe).
- [ ] **Step 3:** Implementar: modelo nuevo, redirecciones `permanent: true` en `next.config.mjs`, CSP y Permissions-Policy con `ORIGEN_HYPERSOMNIA` en lugar de `ORIGEN_JUEGOS`, escritorio sin los dos juegos (íconos, accesos, ancladas, sugeridas: Noticias vuelve a SUGERIDAS mientras no exista Ajedrez; carpeta Juegos con el texto «Juegos contra un bot y en línea.»), sitemap y llms.txt derivados de `JUEGOS`, Worker de redirección. `/juegos` y la sección de la portada aceptan una lista vacía sin romperse.
- [ ] **Step 4:** `npm run lint` y `npx tsc --noEmit`, compilar, correr las pruebas tocadas. Expected: PASS, lint limpio.
- [ ] **Step 5: Commit** `refactor(juegos): retira OpenTTD y Freedoom` (cuerpo: sus páginas llevan a /juegos, salen del escritorio y del mapa del sitio, juegos.devnico.cl pasará a redirigir).

### Task 3: Hypersomnia y el área de juego ancha

Si la tarea 1 dijo `no`, esta tarea solo construye el área ancha y la página genérica, probadas con la tarea 7.

**Files:**
- Modify: `src/lib/juegos.ts` (entrada de Hypersomnia), `src/modules/juegos/Fachada.tsx`, `src/modules/juegos/juegos.css`, `src/app/juegos/[slug]/page.tsx`
- Create: `src/modules/juegos/Escena.tsx` (elige qué se monta por juego), `public/juegos/hypersomnia{,-640,-960}.avif` (captura de la tarea 1)
- Test: `tests/e2e/juegos.spec.ts`

**Interfaces:**
- Consumes: `Juego`, `SANDBOX_HYPERSOMNIA`, `PERMISOS_HYPERSOMNIA`; ledger de la tarea 1.
- Produces: `export function Escena({ juego }: { juego: Juego }): JSX.Element` — para `incrustado` monta la Fachada; para `propio`, el componente del juego cargado con `next/dynamic` desde un registro `ESCENAS: Partial<Record<SlugJuego, ComponentType<{ enVentana?: boolean }>>>` en `src/modules/juegos/registro.ts`, que las tareas 7, 8 y 10 completan.
- Produces: clase `.jg-escena-ancha` — rompe `.ancho`: `width: calc(100vw - 2 * clamp(16px, 2vw, 24px))`, centrada, alto `calc(100svh - <alto de la cabecera>)`.

- [ ] **Step 1: Pruebas que fallan.** A 1920×1080 en `/juegos/hypersomnia`: antes de «Jugar» no hay iframe ni pedidos a play.hypersomnia.io; al pulsar, el iframe mide ≥ 1872 px de ancho y su borde inferior queda dentro de la ventana (la página se desplazó); el iframe lleva exactamente `SANDBOX_HYPERSOMNIA` y `PERMISOS_HYPERSOMNIA`; «Abrirlo en una pestaña aparte» sigue visible con el juego montado. Con `hasTouch` y puntero grueso a 390 px: una línea dice que necesita teclado y mouse y el enlace abre en pestaña. JSON-LD `VideoGame` con autor Hypersomnia.
- [ ] **Step 2:** Correr contra la compilación de la tarea 2. Expected: FAIL (404).
- [ ] **Step 3:** Implementar. La Fachada pierde todo lo de juegos.devnico.cl (créditos de `/fuentes/`, nota de partidas guardadas) y gana el modo `pestaña` si la tarea 1 lo decidió (entonces «Jugar» es un enlace con `target="_blank"`). Al montar, `scrollIntoView({ block: "start" })` con `behavior` según movimiento reducido. Textos en español: cómo se juega (teclado y mouse), que la interfaz del juego está en inglés, créditos AGPL-3.0 con enlace al repositorio y «devnico.cl no está afiliado al proyecto».
- [ ] **Step 4:** Compilar y correr. Expected: PASS. Capturas a 1920, 1366 y 390 revisadas.
- [ ] **Step 5: Commit** `feat(juegos): Hypersomnia, y el juego a todo el ancho al jugar`.

### Task 4: Marco común de los juegos propios

**Files:**
- Create: `src/modules/juegos/comun/marcador.ts`, `comun/bot.ts`, `comun/Partida.tsx`, `comun/partida.css`
- Test: `tests/e2e/juegos-comun-logica.spec.ts`

**Interfaces:**
- Produces, `marcador.ts` (sin DOM; el almacén se inyecta):
  ```ts
  export type Resultado = "ganada" | "perdida" | "empate";
  export interface Cuenta { ganadas: number; perdidas: number; empates: number }
  export interface Almacen { getItem(k: string): string | null; setItem(k: string, v: string): void }
  export function almacenSeguro(): Almacen | null;            // null si localStorage falla
  export function leerMarcador(a: Almacen | null, juego: SlugJuego, clave: string): Cuenta;
  export function sumarResultado(a: Almacen | null, juego: SlugJuego, clave: string, r: Resultado): Cuenta;  // relee antes de sumar
  export function guardarEstado<T>(a: Almacen | null, juego: SlugJuego, estado: T): void;
  export function leerEstado<T>(a: Almacen | null, juego: SlugJuego, valido: (x: unknown) => x is T): T | null;
  ```
  Claves `juegos:<slug>:marcador` (`{ v: 1, cuentas: Record<string, Cuenta> }`) y `juegos:<slug>:partida`. `clave` = nivel, o `modo:nivel` en el Gato.
- Produces, `bot.ts`:
  ```ts
  export type MensajeBot<J> = { tipo: "parcial"; jugada: J; profundidad: number } | { tipo: "final"; jugada: J };
  export interface CanalBot { postMessage(m: unknown): void; addEventListener(t: "message", f: (e: MessageEvent) => void): void; removeEventListener(t: "message", f: (e: MessageEvent) => void): void }
  export function pedirJugada<J>(canal: CanalBot | null, pedido: { posicion: unknown; nivel: string; limiteMs: number },
      opciones: { respaldo: J; pausaMinMs?: number /* 350 */; reloj?: { ahora(): number; esperar(ms: number): Promise<void> } }): Promise<J>;
  ```
  Resuelve con la `final`, o al vencer `limiteMs` con la última `parcial`, o con `respaldo` si no hubo ninguna o el canal es `null`; nunca antes de `pausaMinMs` desde el pedido.
- Produces, `Partida.tsx`: el armazón visual (tablero a la izquierda y controles a la derecha en contenedores anchos, debajo en angostos, por container queries), selector de nivel y de quién empieza, «Partida nueva», «Deshacer», marcador del nivel, región `aria-live="polite"` y `<dialog>` de fin con «Jugar otra» que devuelve el foco al tablero. Props exactas a criterio del implementador; las tareas 7, 8 y 10 lo usan.

- [ ] **Step 1: Pruebas que fallan** (lógica pura, almacén en un `Map`): sumar 3 resultados da `{1,1,1}` en su clave y no toca otras claves; dos «pestañas» que leen, juegan y suman por separado dejan ambas sumas; almacén que lanza en `setItem` no lanza hacia afuera; `leerEstado` descarta JSON roto o de otra forma; `pedirJugada` con canal falso y reloj falso: `final` a los 100 ms resuelve a los 350; solo `parcial` resuelve al límite con la última; canal mudo o `null` resuelve con el respaldo al límite.
- [ ] **Step 2:** `probar-logica.sh tests/e2e/juegos-comun-logica.spec.ts`. Expected: FAIL (módulos inexistentes).
- [ ] **Step 3:** Implementar `marcador.ts` y `bot.ts`; escribir `Partida.tsx` y `partida.css` (se prueban por la página del Gato en la tarea 7).
- [ ] **Step 4:** Correr. Expected: PASS.
- [ ] **Step 5: Commit** `feat(juegos): marcador, bot con tiempo límite y armazón de partida`.

### Task 5: Gato, reglas y bot

**Files:**
- Create: `src/modules/juegos/gato/motor.ts`, `gato/bot.worker.ts`
- Test: `tests/e2e/gato-logica.spec.ts`

**Interfaces:**
- Produces:
  ```ts
  export type Ficha = "X" | "O"; export type ModoGato = "clasico" | "infinito"; export type NivelGato = "facil" | "medio" | "imbatible";
  export interface EstadoGato { modo: ModoGato; casillas: (Ficha | null)[]; turno: Ficha; orden: number[]; vistas: Record<string, number> }
  export function nuevaPartida(modo: ModoGato, empieza: Ficha): EstadoGato;
  export function jugar(e: EstadoGato, casilla: number): EstadoGato;       // lanza si es ilegal
  export function legales(e: EstadoGato): number[];
  export function resultado(e: EstadoGato): { fin: false } | { fin: true; ganador: Ficha | null; linea?: [number, number, number] };
  export function proximaEnDesaparecer(e: EstadoGato, f: Ficha): number | null;
  export function elegirJugada(e: EstadoGato, nivel: NivelGato, azar?: () => number): number;
  export function esEstadoGato(x: unknown): x is EstadoGato;
  ```
  `bot.worker.ts` recibe `{ posicion: EstadoGato, nivel, limiteMs }` y responde `MensajeBot<number>`.

- [ ] **Step 1: Pruebas que fallan:** imbatible en clásico no pierde contra ninguna secuencia de jugadas del rival (recorrido exhaustivo, empiece quien empiece); gana cuando puede en una y bloquea la amenaza; medio encuentra el triunfo en dos; fácil con `azar` fijo nunca elige una jugada que pierde de inmediato salvo cuando cae en el 30 %; en infinito la cuarta ficha borra la más antigua del que juega y `proximaEnDesaparecer` la señala; la misma posición con el mismo turno tres veces termina en empate; `jugar` sobre casilla ocupada lanza; `esEstadoGato` rechaza basura.
- [ ] **Step 2:** `probar-logica.sh tests/e2e/gato-logica.spec.ts`. Expected: FAIL.
- [ ] **Step 3:** Implementar. Infinito: búsqueda a 8 jugadas con tabla de posiciones vistas; medio a 2 en ambos modos.
- [ ] **Step 4:** Correr. Expected: PASS.
- [ ] **Step 5: Commit** `feat(gato): reglas, modo infinito y bot de tres niveles`.

### Task 6: Cuatro en línea, reglas y bot

**Files:**
- Create: `src/modules/juegos/cuatro/motor.ts`, `cuatro/bot.worker.ts`
- Test: `tests/e2e/cuatro-logica.spec.ts`

**Interfaces:**
- Produces:
  ```ts
  export type NivelCuatro = "facil" | "medio" | "dificil";
  export interface EstadoCuatro { jugadas: number[]; empieza: 0 | 1 }        // 0 = persona, 1 = bot
  export function nuevaPartida(empieza: 0 | 1): EstadoCuatro;
  export function soltar(e: EstadoCuatro, columna: number): EstadoCuatro;   // lanza si está llena
  export function legales(e: EstadoCuatro): number[];
  export function espaciosLibres(e: EstadoCuatro, columna: number): number;
  export function resultado(e: EstadoCuatro): { fin: false } | { fin: true; ganador: 0 | 1 | null; linea?: [number, number][] };
  export function buscar(e: EstadoCuatro, o: { profundidad?: number; limiteMs?: number; azar?: () => number; alInformar?: (columna: number, profundidad: number) => void }): number;
  export const NIVELES_CUATRO: Record<NivelCuatro, { profundidad?: number; limiteMs?: number; error?: number }>;  // facil {2, error .15}, medio {6}, dificil {limiteMs 1500}
  export function esEstadoCuatro(x: unknown): x is EstadoCuatro;
  ```
  Interior en tableros de bits; la codificación queda al implementador (BigInt fuera: el bucle de búsqueda lo paga).

- [ ] **Step 1: Pruebas que fallan:** gana en una si puede; bloquea la amenaza en una; detecta cuatro en horizontal, vertical y ambas diagonales con su `linea`; empate con el tablero lleno; columna llena lanza y no figura en `legales`; `dificil` responde en ≤ 1 600 ms desde la apertura y desde un medio juego; medio le gana a fácil al menos 40 de 50 partidas con azar fijo; `alInformar` se llama con profundidades crecientes.
- [ ] **Step 2:** `probar-logica.sh tests/e2e/cuatro-logica.spec.ts`. Expected: FAIL.
- [ ] **Step 3:** Implementar negamax con alfa-beta, profundización iterativa, columnas desde el centro.
- [ ] **Step 4:** Correr. Expected: PASS.
- [ ] **Step 5: Commit** `feat(cuatro-en-linea): reglas y bot por profundidad y tiempo`.

### Task 7: Gato jugable

**Files:**
- Create: `src/modules/juegos/gato/Gato.tsx`, `gato/gato.css`, `public/juegos/gato{,-640,-960}.avif`, `scripts/capturas-juegos.mjs`
- Modify: `src/modules/juegos/registro.ts`, `src/lib/juegos.ts` (entrada `gato`, `tipo: "propio"`), `src/modules/juegos/datos.ts` (`CAPTURA.gato`)
- Test: `tests/e2e/gato.spec.ts`

**Interfaces:**
- Consumes: `Partida`, `pedirJugada`, `sumarResultado`, `guardarEstado/leerEstado`, motor de la tarea 5.
- Produces: `export function Gato({ enVentana }: { enVentana?: boolean }): JSX.Element`; `scripts/capturas-juegos.mjs <slug…>` — abre la página en el servidor local, juega una posición fija, captura el tablero a 1280 px y escribe los tres AVIF con sharp.

- [ ] **Step 1: Pruebas que fallan** (página `/juegos/gato`): grilla con 9 botones nombrados «Fila 1, columna 1: vacía»; flechas mueven el foco (un solo `tabindex=0`) y Enter juega; la X propia aparece al instante y la respuesta del bot no antes de 350 ms, anunciada en `aria-live`; en imbatible, tres partidas jugando al azar nunca se ganan; al terminar se abre el `<dialog>` y «Jugar otra» devuelve el foco al tablero; el marcador sube y persiste tras recargar; recargar con el bot por mover termina con la jugada del bot hecha (Review Focus 1); con `localStorage` que lanza (script de inicio) se juega sin errores en consola (Review Focus 3); Deshacer desactivado mientras piensa y al terminar, y retrocede dos jugadas; modo infinito atenúa la ficha que se va y la casilla lo dice; cambiar de nivel a media partida se aplica en la siguiente; a 1366×600 tablero y controles a la vista sin desplazar; tablero ≥ 280 px a 320 px de ancho; en la página no se descarga nada antes de interactuar más allá del propio componente.
- [ ] **Step 2:** Correr contra la compilación anterior. Expected: FAIL (404).
- [ ] **Step 3:** Implementar; el Worker se crea con `new Worker(new URL("./bot.worker.ts", import.meta.url), { type: "module" })` (confirmar en `node_modules/next/dist/docs/` cómo lo empaqueta esta versión). Trazo animado de X y O con `stroke-dashoffset`, O propia en acento, línea ganadora encima; sin animación con movimiento reducido.
- [ ] **Step 4:** Compilar, generar capturas, correr. Expected: PASS; capturas claras y oscuras revisadas a 1920, 1366 y 390.
- [ ] **Step 5: Commit** `feat(gato): el gato contra el bot, en clásico e infinito`.

### Task 8: Cuatro en línea jugable

**Files:**
- Create: `src/modules/juegos/cuatro/Cuatro.tsx`, `cuatro/cuatro.css`, `public/juegos/cuatro-en-linea{,-640,-960}.avif`
- Modify: `registro.ts`, `src/lib/juegos.ts`, `datos.ts`
- Test: `tests/e2e/cuatro.spec.ts`

**Interfaces:**
- Consumes: tarea 4 y motor de la tarea 6.
- Produces: `export function Cuatro({ enVentana }: { enVentana?: boolean }): JSX.Element`.

- [ ] **Step 1: Pruebas que fallan:** fila de 7 botones «Columna 4, quedan 6 espacios», izquierda/derecha y Enter sueltan; columna llena anunciada y desactivada; la ficha propia cae con animación (Web Animations; con movimiento reducido no hay `Animation` activa); ficha fantasma sobre la columna apuntada con mouse; toque en una columna juega; respuesta del bot ≥ 350 ms y, en difícil, ≤ 1 900 ms; el hilo principal no tiene tareas largas de más de 200 ms mientras el bot piensa (PerformanceObserver `longtask`); fichas con dibujo interior distinto (no solo color); fin con `<dialog>`, marcador persistente, Deshacer como en el Gato; dos pestañas suman ambas partidas (Review Focus 2).
- [ ] **Step 2:** Correr. Expected: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Compilar, capturas, correr. Expected: PASS.
- [ ] **Step 5: Commit** `feat(cuatro-en-linea): cuatro en línea contra el bot`.

### Task 9: Ajedrez, motor y niveles

**Files:**
- Create: `scripts/stockfish.mjs` (copia los archivos lite de un hilo de la versión publicada del paquete `stockfish` a `public/motores/stockfish-<versión>/`, con `COPYING.txt` y el archivo del código fuente de esa versión en `fuentes/`), `src/modules/juegos/ajedrez/niveles.ts`, `ajedrez/uci.ts`, `ajedrez/motor.ts`
- Modify: `package.json` (`chess.js`, y `stockfish` como dependencia de desarrollo), `src/proxy.ts` (CSP del Worker)
- Test: `tests/e2e/ajedrez-logica.spec.ts`, `tests/e2e/security-headers.spec.ts`

**Interfaces:**
- Produces:
  ```ts
  // niveles.ts
  export type NivelAjedrez = "principiante" | "aficionado" | "club" | "experto" | "maestro";
  export const NIVELES_AJEDREZ: Record<NivelAjedrez, { multipv?: number; descuido?: number; elo?: number; skill?: number; movetimeMs: number }>;
  export function elegirCandidata(c: { jugada: string; cp: number }[], nivel: NivelAjedrez, azar?: () => number): string;
  // uci.ts
  export function leerInfo(linea: string): { multipv: number; profundidad: number; cp?: number; mate?: number; jugada: string } | null;
  export function leerMejor(linea: string): string | null;      // «bestmove e2e4 ponder …» → «e2e4»
  // motor.ts (cliente)
  export interface Motor { listo: Promise<void>; jugada(fen: string, nivel: NivelAjedrez): Promise<string>; pista(fen: string): Promise<string>; cerrar(): void }
  export function crearMotor(base: string /* /motores/stockfish-<versión>/ */): Motor;
  export const RUTA_MOTOR: string; export const PESO_MOTOR_MB: number;
  ```
  La respuesta de cualquier archivo bajo `/motores/stockfish-` lleva `Content-Security-Policy: default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'` (en `src/proxy.ts`, que hoy pasa por todos los archivos de `public/`).

- [ ] **Step 1: Pruebas que fallan:** `leerInfo` con líneas reales de Stockfish (cp, mate negativo, multipv 3, sin pv → null); `leerMejor` con y sin ponder y `(none)`; `elegirCandidata` en principiante con azar fijo elige a veces una candidata peor por más de 200 cp y nunca fuera de la lista; club y superiores no usan `multipv`; en `security-headers.spec.ts`: el `.js` del motor lleva la CSP del Worker, y `/`, `/juegos` y `/juegos/ajedrez` no tienen `'wasm-unsafe-eval'` en su CSP.
- [ ] **Step 2:** Correr lógica y cabeceras. Expected: FAIL.
- [ ] **Step 3:** Implementar; fijar la versión de Stockfish en `scripts/stockfish.mjs` y en `RUTA_MOTOR`; revisar con Context7 la API de chess.js y el protocolo UCI del paquete. `PESO_MOTOR_MB` = suma medida de lo que baja el Worker.
- [ ] **Step 4:** Correr. Expected: PASS.
- [ ] **Step 5: Commit** `feat(ajedrez): Stockfish en un Worker con su propia CSP, y niveles`.

### Task 10: Ajedrez jugable

**Files:**
- Create: `src/modules/juegos/ajedrez/Ajedrez.tsx`, `ajedrez/ajedrez.css`, `ajedrez/piezas.ts` (SVG cburnett, CC BY-SA 3.0), `public/juegos/ajedrez{,-640,-960}.avif`
- Modify: `registro.ts`, `src/lib/juegos.ts` (créditos: chess.js BSD-2, Stockfish GPL-3 con enlaces a licencia y fuentes, piezas cburnett CC BY-SA 3.0), `datos.ts`
- Test: `tests/e2e/ajedrez.spec.ts`

**Interfaces:**
- Consumes: tarea 4 y tarea 9.
- Produces: `export function Ajedrez({ enVentana }: { enVentana?: boolean }): JSX.Element`.

- [ ] **Step 1: Pruebas que fallan:** antes de empezar no se pide nada de `/motores/` y el botón muestra el peso; al empezar, el motor responde una jugada legal tras navegar desde la portada con un clic interno (CSP heredada); grilla 8×8 con casillas «e4, caballo blanco» y «d5, vacía, destino posible»; Enter elige pieza y destino, Escape cancela; arrastrar con mouse mueve; promoción abre selector; jaque marcado y anunciado; último movimiento marcado; girar el tablero invierte coordenadas; Pista resalta una jugada legal en ≤ 1,5 s; Deshacer retrocede dos medias jugadas; recargar a media partida restaura el historial completo; si `/motores/` falla (ruta bloqueada en la prueba), aparece el motivo y «Reintentar» funciona al desbloquear (Review Focus 4); lista de jugadas se desplaza en su panel; en una ventana del escritorio de 640×480 el tablero cabe o la ventana se desplaza (Review Focus 5).
- [ ] **Step 2:** Correr. Expected: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Compilar, capturas, correr; comprobar a mano que alguien que ve capturas evidentes le gana a Principiante (partida guiada por script con jugadas que capturan lo indefenso). Expected: PASS.
- [ ] **Step 5: Commit** `feat(ajedrez): ajedrez contra Stockfish, de principiante a maestro`.

### Task 11: /juegos y la portada

**Files:**
- Modify: `src/app/juegos/page.tsx`, `src/modules/juegos/juegos.css`, `src/modules/landing/viva/Rincones.tsx`, `rincones.css`, `src/modules/materia/motor.ts` (forma de la sección), `src/app/llms.txt/route.ts`
- Test: `tests/e2e/juegos.spec.ts`, `tests/e2e/viva-rincones.spec.ts`

**Interfaces:**
- Consumes: `JUEGOS` completo, `CAPTURA`.

- [ ] **Step 1: Pruebas que fallan:** `/juegos` con una tarjeta por juego (imagen, nombre, línea y `detalle`) y su `ItemList`; en la portada, cuatro tarjetas y los enlaces Modo escritorio y Cómo se hizo; al cargar la portada no se pide ningún `.avif` de juegos, ni código de `src/modules/juegos/*`, ni `/motores/`, ni play.hypersomnia.io; las imágenes son `loading="lazy"` con `srcset` de 640 y 960; el texto nombra el Gato, Cuatro en línea y Ajedrez como hechos aquí y a Hypersomnia como juego libre en línea; ninguna partícula encendida dentro de los rectángulos del texto de `#rincones` a 1366, 1920 y 390 px, en claro y oscuro (lectura de píxeles del lienzo del motor bajo cada rectángulo de texto).
- [ ] **Step 2:** Correr. Expected: FAIL.
- [ ] **Step 3:** Implementar; elegir o ajustar la forma del motor para dejar libre la zona del texto, como `anillo` en Contacto.
- [ ] **Step 4:** Compilar, correr, capturas revisadas; Lighthouse móvil de la portada ≥ 98 y de /juegos ≥ 95, CLS 0, accesibilidad 100 (`npx lighthouse@12.8.2`, `CHROME_PATH=/usr/bin/google-chrome`).
- [ ] **Step 5: Commit** `feat(portada): los cuatro juegos en tarjetas, sin partículas sobre el texto`.

### Task 12: Modo escritorio

**Files:**
- Modify: `src/modules/escritorio/apps.ts`, `tipos.ts`, `Escritorio.tsx:569-575`, `aplicaciones/vfs.ts`, `iconos/dibujos.ts`, `Ventana.tsx`
- Test: `tests/e2e/escritorio-juegos.spec.ts`, `escritorio-logica.spec.ts`

**Interfaces:**
- Consumes: `ESCENAS` de `registro.ts`, `JUEGOS`, ledger de la tarea 1.
- Produces: `VistaId` suma `"juego"`; los propios son `{ tipo: "vista", vista: "juego", args: { juego: slug } }`; Hypersomnia queda `tipo: "juego"` (iframe con `SANDBOX_HYPERSOMNIA`) y `tam` de cerca del 90 % del escritorio, o, si la tarea 1 dijo `pestaña`, un acceso que abre la pestaña.

- [ ] **Step 1: Pruebas que fallan:** carpeta Juegos con los cuatro; accesos Ajedrez e Hypersomnia en el escritorio (13 íconos); Ajedrez en SUGERIDAS en lugar de Noticias; doble clic en Gato abre una ventana nativa (sin iframe) que se juega con teclado; minimizar mientras el bot piensa y restaurar muestra su jugada (Review Focus 5); `?abrir=juegos/ajedrez` abre su ventana; íconos dibujados nuevos para los cuatro en ambos temas.
- [ ] **Step 2:** Correr. Expected: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Compilar y correr también `escritorio.spec.ts` y `escritorio-detalles.spec.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(escritorio): los juegos nuevos como apps del escritorio`.

### Task 13: Cierre, revisión y despliegue

**Files:**
- Modify: lo que pida la revisión.

- [ ] **Step 1:** Suite completa de páginas y de lógica con la compilación final; anotar las fallas viejas conocidas (`pwa.spec`, `viva-contacto` a 412 px) por nombre.
- [ ] **Step 2:** Revisión de toda la rama con Codex en solo lectura, sobre una carpeta con el diff y el spec (nunca la raíz del repo). Arreglar en una pasada lo crítico e importante, cada arreglo con su prueba que falla primero.
- [ ] **Step 3:** Desplegar devnico.cl (`construir-imagen.sh` y `desplegar.sh`, sus 7 comprobaciones) y comprobar en producción: cabeceras del motor, Hypersomnia en el iframe (o en pestaña), redirecciones 308.
- [ ] **Step 4:** Publicar el Worker de redirección de juegos.devnico.cl (`infra/juegos-redireccion/publicar.sh`) y comprobar `curl -sI https://juegos.devnico.cl/openttd/` → 301 a `https://devnico.cl/juegos`.
- [ ] **Step 5:** Actualizar las memorias `juegos.md` y `portafolio_vm_local.md` con el BUILD nuevo y la imagen `:prev`.
