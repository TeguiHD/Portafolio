# Temporadas (parte A) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Adornos sutiles por temporada en todas las páginas públicas, con ícono de pestaña y de app que acompañan.

**Architecture:** Un calendario puro decide la temporada con la fecha de Chile; un script en línea del `<head>` la
marca en `html[data-temporada]` antes de pintar. Un CSS mínimo siempre presente cambia el punto de la marca; el resto
de cada temporada es un módulo que `Adornos` importa solo en su fecha, cuando la página ya cargó.

**Tech Stack:** Next 16.4.6 (App Router), React 19, TypeScript, CSS (transform/opacity, `clip-path`, animación ligada
al scroll), fireworks-js (MIT) y canvas-confetti (ISC) solo en sus módulos, sharp para los íconos, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-18-temporadas-juegos-ia-design.md` (sección 1).

## Global Constraints

- Hora de Chile: `America/Santiago`. Rangos: navidad 1–26 dic; anio-nuevo 27 dic–2 ene; san-valentin 10–15 feb;
  pascua Jueves Santo → Lunes de Pascua; fiestas-patrias 10–21 sep; halloween 24 oct–1 nov.
- Vista previa `?temporada=<clave>|ninguna` → `sessionStorage["temporada"]`; apagado
  `localStorage["adornos-apagados"] = "<clave>-<año>"`; sin adornos con `html[data-ventana]`.
- Fuera de temporada no se descarga JS ni CSS de adornos (salvo el CSS base del punto, ≤ 2,5 KB).
- Animaciones solo con `transform`/`opacity`; capas decorativas `pointer-events: none`; nada encima del texto salvo
  los fuegos de Año Nuevo y el confeti, que duran segundos.
- `prefers-reduced-motion: reduce` → versión quieta (sin nieve, murciélagos, corazones, volantín ni fuegos).
- Diseño: sin cajas de aviso, sin rótulos en mayúsculas, sin emojis como iconos; textos en español de Chile.
- CSP: nada de `eval`, workers de `blob:` ni peticiones a otros orígenes (canvas-confetti con `useWorker: false`).
- Comandos: lógica `~/Documentos/Paginas/portafolio-vm/probar-logica.sh <spec>`; páginas `prod-local.sh arriba`,
  `prod-local.sh probar e2e/<spec>`, `prod-local.sh abajo` (nunca compilar con el servidor arriba); compilar con
  `systemd-run --user --scope -q -p MemoryMax=3800M -p MemorySwapMax=0 -E NEXT_BUILD_CPUS=3 -- nice -n 15 taskset -c 0-3 node_modules/.bin/next build`.

## Review Focus

- Visitante con el reloj en otra zona (p. ej., Madrid, 26 dic 23:30 de Chile = 27 dic allá): manda la fecha de
  Chile → `navidad`. Prueba en Task 1 (lógica) y Task 2 (página con `timezoneId: "Europe/Madrid"`).
- Página abierta al cruzar la medianoche del 31: los fuegos salen una sola vez; si la pestaña estaba oculta y vuelve
  antes de 10 min, salen al volver; después, no. Prueba en Task 3.
- Celular de 360 px con la barra en cápsula: la guirnalda no desborda la página. Prueba en Task 2.
- Tema claro: nieve y cables visibles pero tenues (colores propios para claro). Prueba de captura en Task 2 y Task 6.
- Sin almacenamiento (modo privado que lanza al usarlo): nada se rompe, los adornos se ven. Prueba en Task 2.

---

### Task 1: Calendario y marca de temporada antes de pintar

**Files:**
- Create: `src/modules/temporadas/calendario.ts`
- Create: `src/modules/temporadas/base.css` (punto de la marca por temporada y tinte de partículas)
- Modify: `src/modules/esqueleto/TemaInicial.tsx` (añadir el código de temporada al script en línea)
- Modify: `src/modules/esqueleto/Esqueleto.tsx` (importar `base.css`)
- Test: `tests/e2e/temporadas-logica.spec.ts`, `tests/e2e/temporadas.spec.ts`

**Interfaces:**
- Produces:
  - `type Temporada = "navidad" | "anio-nuevo" | "san-valentin" | "pascua" | "fiestas-patrias" | "halloween"`
  - `const TEMPORADAS: Record<Temporada, { nombre: string }>` (Navidad, Año Nuevo, San Valentín, Pascua, Fiestas Patrias, Halloween)
  - `function pascua(anio: number): [mes: number, dia: number]` (mes 1–12)
  - `function temporadaEn(ms: number, calcPascua: typeof pascua): Temporada | null` — autocontenida (usa
    `Intl.DateTimeFormat` con `America/Santiago` adentro), para poder incrustarla con `toString()`.
  - `function temporada(ms = Date.now()): Temporada | null` = `temporadaEn(ms, pascua)`.
  - `function aplicarTemporada(en: typeof temporadaEn, calc: typeof pascua): void` — autocontenida: lee
    `?temporada`, `sessionStorage`, `localStorage`, `data-ventana`; pone o quita `data-temporada` en `<html>`; cada
    acceso a almacenamiento en `try`.
  - `const CODIGO_TEMPORADA = \`(${aplicarTemporada})(${temporadaEn},${pascua})\`` exportado para `TemaInicial`.
  - `function anioDe(ms: number): number` (año de Chile) para la clave de apagado.

- [ ] **Step 1: Pruebas de lógica que fallan** — `temporadas-logica.spec.ts`:
  `pascua(2026)` → `[4,5]`; `pascua(2027)` → `[3,28]`; `pascua(2028)` → `[4,16]`;
  `temporada(Date.parse("2026-12-01T03:00:00Z"))` → `"navidad"` (00:00 de Chile);
  `temporada(Date.parse("2026-12-01T02:59:00Z"))` → `null` (30 nov 23:59 de Chile);
  `temporada(Date.parse("2026-12-27T02:30:00Z"))` → `"navidad"` (26 dic 23:30 en Chile, ya 27 en UTC);
  `temporada(Date.parse("2027-01-02T12:00:00-03:00"))` → `"anio-nuevo"`; `…2027-01-03T12:00-03:00` → `null`;
  `…2027-03-25T12:00-03:00` (Jueves Santo) → `"pascua"`; `…2027-03-29T12:00-03:00` → `"pascua"`;
  `…2027-03-30T12:00-03:00` → `null`; `…2027-09-10T12:00-03:00` → `"fiestas-patrias"`; `…2027-09-22` → `null`;
  `…2027-10-24T12:00-03:00` → `"halloween"`; `…2027-11-01T23:00-03:00` → `"halloween"`; `…2027-02-14` → `"san-valentin"`.
- [ ] **Step 2:** `probar-logica.sh tests/e2e/temporadas-logica.spec.ts` → FAIL (módulo no existe).
- [ ] **Step 3:** Implementar `calendario.ts` (algoritmo anónimo gregoriano para la Pascua; comparar `[mes, día]` de
  Chile con los rangos; Jueves Santo = Pascua − 3 días y Lunes = Pascua + 1, calculados con `Date.UTC`).
- [ ] **Step 4:** Lógica → PASS.
- [ ] **Step 5: Pruebas de página que fallan** — `temporadas.spec.ts` (`describe("marca de temporada")`):
  con `page.clock.setFixedTime(new Date("2026-12-20T12:00:00-03:00"))`, `/` tiene `html[data-temporada="navidad"]`;
  con `2026-11-20` no tiene el atributo; con `timezoneId: "Europe/Madrid"` y `2026-12-27T02:30:00Z` → `navidad`;
  `/?temporada=halloween` → `halloween`, y al ir después a `/blog` sigue `halloween`; `?temporada=ninguna` → sin
  atributo; con `localStorage["adornos-apagados"]="navidad-2026"` → sin atributo; si `localStorage.getItem` lanza
  (inyectado con `addInitScript`), en navidad sigue `navidad`; el punto `.nb-marca i` en navidad tiene `clip-path`
  distinto de `none`.
- [ ] **Step 6:** Compilar, `prod-local.sh probar e2e/temporadas.spec.ts` → FAIL.
- [ ] **Step 7:** Añadir `CODIGO_TEMPORADA` al script de `TemaInicial` (después del tema y del modo ventana) y crear
  `base.css`: por temporada, `html[data-temporada=x] .nb-marca i, .sl-marca i` con la forma del punto (`clip-path:
  path()` o gradientes: esfera roja con casquete dorado, chispa dorada, corazón, huevito pastel, estrella blanca,
  calabaza) y `--particula-acento` en `rgb` sin comas como lo lee el motor.
- [ ] **Step 8:** Compilar y probar → PASS. tsc y eslint limpios.
- [ ] **Step 9: Commit** `feat(temporadas): calendario de Chile y marca de temporada antes de pintar`.

### Task 2: Cargador de adornos, botón para apagarlos y Navidad

**Files:**
- Create: `src/modules/temporadas/Adornos.tsx`, `src/modules/temporadas/ApagarAdornos.tsx`
- Create: `src/modules/temporadas/navidad/Navidad.tsx`, `src/modules/temporadas/navidad/navidad.css`
- Create: `src/modules/temporadas/comun.ts` (`useTemporada()`, `quieto()`, portal a la barra)
- Modify: `src/modules/esqueleto/Esqueleto.tsx` (montar `<Adornos />`), `src/modules/esqueleto/Pie.tsx` (montar `<ApagarAdornos />`)
- Test: `tests/e2e/temporadas.spec.ts`

**Interfaces:**
- Consumes: `Temporada`, `TEMPORADAS`, `anioDe` (Task 1).
- Produces:
  - `useTemporada(): Temporada | null` — lee `data-temporada` tras montar y escucha el evento `temporada:cambio`.
  - `MODULOS: Record<Temporada, () => Promise<{ default: ComponentType }>>` en `Adornos.tsx` (import dinámico por clave).
  - `apagarAdornos(t: Temporada): void` / `encenderAdornos(): void` — escriben/borran la clave, quitan/ponen el atributo y
    emiten `temporada:cambio`.
  - Contrato de pruebas: contenedor `.adornos[data-temporada]`; guirnalda `.guirnalda button.ampolleta[aria-pressed]`;
    copos `.nieve i`; botón del pie `.sl-adornos button`.

- [ ] **Step 1: Pruebas que fallan** (`describe("navidad")`, reloj fijo 2026-12-20): `.guirnalda .ampolleta` ≥ 12 y
  dentro de `.nb`; `.nieve i` entre 1 y 28 en 1280 px y ≤ 14 en 390 px; la capa `.nieve` tiene `pointer-events: none`;
  tocar una ampolleta pone `aria-pressed="false"`; apagar todas las vuelve a `true` en ≤ 3 s; con
  `reducedMotion: "reduce"` no hay `.nieve`; `.sl-adornos button` dice «Apagar», al pulsarlo desaparecen `.adornos` y
  el atributo, y tras recargar siguen apagados; con reloj 2026-11-20 no existen `.adornos` ni `.sl-adornos` y no se
  pidió ningún chunk cuyo código contenga `guirnalda` (registrar respuestas JS y buscar el texto); a 360 px
  `scrollWidth <= clientWidth` en `/`.
- [ ] **Step 2:** Compilar y probar → FAIL.
- [ ] **Step 3:** `Adornos` espera `load` + `requestIdleCallback` (como `Materia`), importa `MODULOS[t]` y lo monta en
  `.adornos`; desmonta al apagar. `Navidad`: guirnalda por portal en `.nb` (cable SVG con curva, ampolletas en
  rojo `#ff5a5f`, oro `#fbbf24`, verde `#34d399`, turquesa `#5eead4`; titileo escalonado con `animation-delay`;
  cantidad según el ancho de la barra con `ResizeObserver`), nieve con copos `<i>` posicionados al azar con semilla y
  animación `translate` de 12–24 s, detrás del contenido (z-index bajo `#contenido`). En tema claro la nieve usa un
  gris azulado tenue.
- [ ] **Step 4:** `ApagarAdornos` en el pie: «Adornos de {nombre} · Apagar/Encender», solo con temporada vigente
  (calculada con `temporada()` aunque esté apagada) y después de montar (sin desajuste de hidratación).
- [ ] **Step 5:** Compilar, probar → PASS; capturas de `/` en 1280, 390 y tema claro, revisadas; tsc y eslint.
- [ ] **Step 6: Commit** `feat(temporadas): adornos de Navidad y botón para apagarlos`.

### Task 3: Año Nuevo

**Files:**
- Create: `src/modules/temporadas/anio-nuevo/AnioNuevo.tsx`, `anio-nuevo.css`, `src/modules/temporadas/fuegos.ts`
- Modify: `package.json` (+ `fireworks-js`, `canvas-confetti`, `@types/canvas-confetti`, versiones exactas)
- Test: `tests/e2e/temporadas-logica.spec.ts`, `tests/e2e/temporadas.spec.ts`

**Interfaces:**
- Produces: `cuentaRegresiva(ms: number): { h: number; m: number; s: number; anio: number } | null` en
  `calendario.ts` (solo el 31 dic de Chile; `anio` = el que empieza); `lanzarFuegos(ms: number): Promise<void>` y
  `lanzarConfeti(): Promise<void>` en `fuegos.ts` (lienzo fijo `.fuegos`, se quita al terminar).

- [ ] **Step 1: Lógica que falla:** `cuentaRegresiva(Date.parse("2026-12-31T23:59:50-03:00"))` → `{h:0,m:0,s:10,anio:2027}`;
  `…2026-12-31T00:00:00-03:00` → `{h:24,m:0,s:0,anio:2027}`; `…2026-12-30T12:00-03:00` → `null`; `…2027-01-01T00:00:01-03:00` → `null`.
- [ ] **Step 2:** Lógica → FAIL; implementar; → PASS.
- [ ] **Step 3: Página que falla** (`describe("año nuevo")`, `page.clock.install({ time: "2026-12-31T23:59:50-03:00" })`):
  `.cuenta` dice «Faltan 00:00:10 para 2027»; `clock.runFor(12_000)` → existe `canvas.fuegos` y `.cuenta` dice
  «Feliz 2027»; `runFor(40_000)` → ya no hay `canvas.fuegos`; un segundo `runFor(60_000)` no la vuelve a crear;
  el 2027-01-01 al tocar `.cuenta` aparece `canvas.fuegos`; con `reducedMotion` no aparece nunca; el 28 dic no hay
  `.cuenta` pero el punto es la chispa.
- [ ] **Step 4:** Implementar (la pieza `.cuenta` va por portal bajo la marca, posición absoluta, sin mover nada;
  `fireworks-js` y `canvas-confetti` se importan dentro de `fuegos.ts` solo al lanzar). Oculta al cruzar la
  medianoche: al volver (`visibilitychange`) antes de 10 min, lanza una vez.
- [ ] **Step 5:** Compilar, probar → PASS; capturas; tsc, eslint.
- [ ] **Step 6: Commit** `feat(temporadas): Año Nuevo con cuenta regresiva y fuegos artificiales`.

### Task 4: Ícono de la pestaña, íconos de la app y manifiesto dinámico

**Files:**
- Modify: `src/components/brand/FaviconVivo.tsx` (acento por temporada), `src/components/brand/AppIcon.tsx`
  (exportar `marcaSvg(variante, temporada | null)` con el acento de cada temporada)
- Create: `scripts/iconos-temporada.mjs` → `public/temporada/<clave>/icon-192.png`, `icon-512.png`,
  `icon-maskable-512.png`; `public/atajos/juegos-96.png`, `public/atajos/ia-96.png`
- Create: `src/app/manifest.json/route.ts` + `src/modules/temporadas/manifiesto.ts`; Delete: `public/manifest.json`
- Modify: `public/sw.js` (quitar `/manifest.json` de la precarga, subir versión)
- Test: `tests/e2e/temporadas-logica.spec.ts`, `tests/e2e/temporadas.spec.ts`

**Interfaces:**
- Produces: `manifiesto(t: Temporada | null): object` (puro; íconos `/temporada/<t>/icon-*.png` o los de siempre
  `?v=5`; atajos Blog, Herramientas, Juegos, IA, Inicio); `GET /manifest.json` con `Content-Type:
  application/manifest+json` y `Cache-Control: public, max-age=3600`.

- [ ] **Step 1: Lógica que falla:** `manifiesto("navidad").icons[0].src === "/temporada/navidad/icon-192.png"`;
  `manifiesto(null).icons[0].src === "/icon-192.png?v=5"`; ambos con `id: "/blog"`, `start_url: "/"` y los cinco atajos.
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3: Página que falla:** `GET /manifest.json` responde 200 JSON con los íconos de `temporada(Date.now())`
  del propio test y cada `src` de ícono y atajo responde 200 `image/png`; con reloj en navidad, el píxel del acento
  del favicon (leer el `data:` del `<link rel=icon>` en un lienzo) es rojizo (`r > 180`, `g < 110`).
- [ ] **Step 4:** Implementar; generar íconos con `node scripts/iconos-temporada.mjs` y revisarlos a ojo.
- [ ] **Step 5:** Compilar, probar → PASS (más `pwa.spec.ts` sin fallas nuevas); tsc, eslint.
- [ ] **Step 6: Commit** `feat(pwa): íconos y manifiesto que siguen la temporada`.
- [ ] **Step 7: Despliegue intermedio** (Navidad y Año Nuevo en producción): Lighthouse local de `/` y `/blog`
  ≥ los de hoy −2; `construir-imagen.sh` + `desplegar.sh`; comprobar en producción `data-temporada="navidad"` y
  `/manifest.json`.

### Task 5: San Valentín, Fiestas Patrias y Halloween

**Files:**
- Create: `src/modules/temporadas/{san-valentin,fiestas-patrias,halloween}/<Componente>.tsx` + `.css`
- Test: `tests/e2e/temporadas.spec.ts`

**Interfaces:** Consumes `MODULOS`, `quieto()`, portal a la barra (Task 2).

- [ ] **Step 1: Pruebas que fallan** (con `?temporada=`): san-valentin → `.corazones` con `pointer-events: none`;
  fiestas-patrias → `.banderines .banderin` ≥ 10 dentro de `.nb` y `.volantin`; halloween → `.arana` dentro de `.nb`
  y `.murcielagos`; con `reducedMotion` no existen `.corazones i`, `.volantin` ni `.murcielagos`; en los tres, a
  360 px sin desborde.
- [ ] **Step 2:** FAIL → implementar (corazones y murciélagos en tandas programadas con `setTimeout`, pausadas con
  `visibilitychange`; araña con `animation-timeline: scroll()` dentro de `@supports`) → PASS.
- [ ] **Step 3:** Capturas de las tres (1280, 390, claro); tsc, eslint.
- [ ] **Step 4: Commit** `feat(temporadas): San Valentín, Fiestas Patrias y Halloween`.

### Task 6: Pascua y la búsqueda de huevitos

**Files:**
- Create: `src/modules/temporadas/pascua/Pascua.tsx`, `pascua.css`, `src/modules/temporadas/pascua/huevitos.ts`
- Test: `tests/e2e/temporadas-logica.spec.ts`, `tests/e2e/temporadas.spec.ts`

**Interfaces:**
- Produces: `ESCONDITES: { ruta: string; ancla: string }[]` (5: `/`, `/juegos`, `/herramientas`, `/blog`,
  `/sobre-mi`, cada ancla un selector que existe en esa página); `encontrados(anio): string[]`,
  `marcar(anio, ruta): number` (devuelve el total) con `localStorage["pascua-<año>"]`.

- [ ] **Step 1: Lógica que falla:** `marcar(2027, "/")` → 1; repetir → 1; las cinco → 5; sin almacenamiento → cuenta
  en memoria sin lanzar.
- [ ] **Step 2: Página que falla** (`?temporada=pascua`): en cada ruta existe un `button.huevito` visible con
  `aria-label` «Huevito de Pascua escondido»; al tocarlo el aviso dice «Encontraste 1 de 5» y el botón desaparece;
  tras los cinco, `html[data-pascua-completa]` y `canvas.fuegos` (confeti) aparece.
- [ ] **Step 3:** FAIL → implementar (huevito por portal en su ancla; aviso con `avisar()` de `esqueleto/avisos`;
  confeti con `lanzarConfeti()`; el favicon lee `data-pascua-completa` para el dorado) → PASS.
- [ ] **Step 4:** Capturas; tsc, eslint.
- [ ] **Step 5: Commit** `feat(temporadas): Pascua con huevitos escondidos en cinco páginas`.

### Task 7: Cierre de la parte A

- [ ] Suite de temporadas y las vecinas (`viva-*`, `pwa`, `portada-*`, `ia`, `juegos*`) en verde salvo fallas viejas
  conocidas (pwa ×2 por «nicoholas», viva-contacto 412 px, /api/health local).
- [ ] Lighthouse móvil local: `/`, `/blog`, `/juegos` con `?temporada=navidad` y sin temporada; no más de 2 puntos
  bajo producción de hoy.
- [ ] Ledger con las decisiones; el despliegue final va con las partes B y C.
