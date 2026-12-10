# Mesa de dos lados: banner ASCII, Nginx, esteganografía y regex Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pasar a la mesa de dos lados las cuatro herramientas de desarrollo que siguen con tarjetas y texto chico (banner ASCII, Nginx, esteganografía con emojis y regex), cada una abriendo con un ejemplo y un resultado a la vista.

**Architecture:** El vocabulario de los planes 1 y 2 (`src/components/tools/mesa/MesaDos.tsx`, `mesa-dos.css`, aspecto PC en `src/modules/escritorio/app-pc.css`). Cada página cambia su marcado y su estado inicial; lo que calcula no se toca. Al vocabulario se le agrega solo el interruptor que hoy vive dentro de Nginx. El modo escritorio no necesita nada por herramienta (`AppHerramienta` es genérico).

**Tech Stack:** Next.js 16, React 19, TypeScript, CSS con los tokens del sitio, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-28-herramientas-mesa-design.md` (familia 2). Planes anteriores, para el vocabulario: `docs/superpowers/plans/2026-11-28-mesa-familia-chile.md` y `2026-11-28-mesa-texto-desarrollo.md`.

**Fuera de este plan:** el generador de reverse shell. Los filtros de seguridad del modelo cortaron el trabajo sobre esa página el 09-12-2026; queda con su marcado actual (ya con contraste y títulos corregidos).

## Global Constraints

- Sin mayúsculas en rótulos, sin cajas de aviso, sin tarjetas dentro de tarjetas, sin «·» ni «•» como separador, sin emojis como íconos ni degradados en botones (`herramientas-ronda3.spec.ts` y `herramientas-pro.spec.ts` lo comprueban en todo el registro).
- Botones con nombre visible; el ícono (lucide) solo acompaña.
- Las cuatro son de texto: en el celular la entrada va arriba (sin `resultadoPrimero`).
- El ejemplo se carga en el navegador al abrir, sin pedir nada al servidor; «Volver al ejemplo» lo restaura. La generación con IA de la regex sigue consultando solo cuando la persona lo pide.
- La línea «dónde se procesa» va primera en `Estado` (`dondeSeProcesa(slug)`) y la página pasa `conDonde={false}` a `ToolPageHeader`.
- Avisos y errores van en el lado del resultado como `role="alert"` o `role="status"`, nunca dentro de `Estado`.
- Títulos: `LadoCabecera` da el h2 de cada lado; los bloques internos usan `.md-seccion` con h3. No vuelve ningún `text-neutral-500/600`.
- Se conservan los nombres accesibles de los que dependen las pruebas actuales (lista en cada tarea).
- Comandos pesados en jaula y de a uno (`systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0`), compilar con `NEXT_BUILD_CPUS=3`, probar contra `~/Documentos/Paginas/portafolio-vm/prod-local.sh`. Antes de cada commit: `pnpm typecheck && pnpm lint && pnpm seo:audit`. Commits con `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.

## Review Focus

1. Banner con caracteres sin dibujo («¿ñ?») y después «Volver al ejemplo»: el aviso `#banner-faltan` desaparece y vuelve «HELLO» → prueba en Task 2.
2. Nginx: activar «Reverse Proxy», pasar a .htaccess y volver a Nginx: el proxy sigue activo, el nombre del archivo que se descarga sigue al modo → prueba en Task 3.
3. Esteganografía: un error visible en Decodificar no sigue a la vista al cambiar a Codificar; «Abrirlo en Decodificar» desde Detectar lleva el texto → prueba en Task 4.
4. Regex con patrón inválido (`(abc`): el error sale como `role="alert"` en el lado del resultado y no quedan a la vista las coincidencias del patrón anterior → prueba en Task 5.
5. Celular de 320 px: ninguna de las cuatro se desborda por el lado (el banner y la configuración se desplazan dentro de su bloque) → prueba en Task 6.

---

### Task 1: El interruptor entra al vocabulario

**Files:**
- Create: `APP/NEXT_APP/src/components/tools/mesa/Interruptor.tsx`
- Modify: `APP/NEXT_APP/src/components/tools/mesa/mesa-dos.css`, `APP/NEXT_APP/src/modules/escritorio/app-pc.css`
- Test: `APP/NEXT_APP/tests/e2e/herramientas-desarrollo-mesa.spec.ts` (se amplía)

**Interfaces:**
- Produces: `Interruptor({ activo: boolean; alCambiar: (v: boolean) => void; children: ReactNode; ayuda?: string })` → `<button type="button" role="switch" aria-checked class="md-interruptor">` con la pista (`<span class="md-pista" aria-hidden>`) y el nombre; `ayuda` va en un `<small>` dentro del nombre. Alto mínimo 44 px, foco visible con `--acento`; en PC, 32 px y radio 4 px.

- [ ] **Step 1: Write the failing test** — en `/herramientas/nginx`: `page.getByRole("switch", { name: "Habilitar SSL" })` tiene la clase `md-interruptor` y `getBoundingClientRect().height >= 44`. Falla hasta Task 3.
- [ ] **Step 2: Implement** el componente y sus estilos (web y PC), con los colores del tema (sin `ACCENT` en línea).
- [ ] **Step 3: Commit** — `feat(herramientas): interruptor en el vocabulario de la mesa`

### Task 2: Banner ASCII en la mesa

**Files:**
- Create: `APP/NEXT_APP/src/lib/tools/banner-fuentes.ts` (los datos de las cinco fuentes, hoy líneas 36–579 de la página, sin cambiar un carácter)
- Modify: `APP/NEXT_APP/src/app/herramientas/banner-ascii/page.tsx`
- Test: `tests/e2e/herramientas-desarrollo-mesa.spec.ts`; se conserva `tests/e2e/detalles-utilidades.spec.ts:110-124`

**Interfaces:**
- Consumes: `MesaDos`, `LadoCabecera`, `Accion`, `Selector`, `Campo`, `Estado`, `dondeSeProcesa`, `.md-codigo`, `.md-fichas`.
- Produces: `FUENTES_BANNER` y `type NombreFuente = "Standard" | "Banner" | "Small" | "Block" | "Mini"` desde `banner-fuentes.ts`; `EJEMPLO_BANNER = { texto: "HELLO", fuente: "Standard" }` en la página.

Lado «Tu texto»: `Campo` «Texto» (`id="banner-texto"`, conserva `aria-describedby="banner-faltan"`), `Selector` «Fuente» (`id="banner-fuente"`), fichas de preajustes; acciones «Borrar» y «Volver al ejemplo». Lado «Tu banner»: acciones «Copiar ASCII» (principal), «Copiar Script .sh», «Descargar .sh (MOTD)», «Descargar motd (conf)»; la vista previa es `<pre class="md-codigo" aria-label="Vista previa">` y **sigue siendo el primer `pre` de la página**; el aviso de caracteres sin dibujo (`#banner-faltan`, `role="status"`) va bajo la vista previa. `Estado`: dónde se procesa, «N líneas», «M columnas», la fuente. «Cómo instalar» y el aviso de NIST quedan bajo la mesa, como texto corrido con h2.

- [ ] **Step 1: Write the failing tests**

```ts
test.describe("mesa: banner ASCII", () => {
    test("abre con HELLO dibujado; Borrar y Volver al ejemplo", async ({ page }) => {
        await page.goto("/herramientas/banner-ascii");
        const vista = page.locator(".md-resultado pre.md-codigo");
        await expect(vista).toContainText("_");
        await expect(page.locator(".md-estado > span").first()).toHaveText(/navegador/);
        await page.getByRole("button", { name: "Borrar", exact: true }).click();
        await expect(page.getByRole("textbox", { name: "Texto", exact: true })).toHaveValue("");
        await page.getByRole("button", { name: "Volver al ejemplo" }).click();
        await expect(page.getByRole("textbox", { name: "Texto", exact: true })).toHaveValue("HELLO");
    });
    test("el aviso de caracteres sin dibujo se va al volver al ejemplo", async ({ page }) => {
        await page.goto("/herramientas/banner-ascii");
        await page.getByRole("textbox", { name: "Texto", exact: true }).fill("¿ñ?");
        await expect(page.locator("#banner-faltan")).toContainText("ñ");
        await page.getByRole("button", { name: "Volver al ejemplo" }).click();
        await expect(page.locator("#banner-faltan")).toHaveCount(0);
    });
});
```

- [ ] **Step 2: Run** `prod-local.sh probar tests/e2e/herramientas-desarrollo-mesa.spec.ts -g "banner"` → fallan (no existe `.md`).
- [ ] **Step 3: Implement** el traslado de las fuentes y el marcado nuevo.
- [ ] **Step 4: Run** lo anterior más `tests/e2e/detalles-utilidades.spec.ts -g "banner"` → pasan.
- [ ] **Step 5: Commit** — `feat(herramientas): banner ASCII en la mesa de dos lados`

### Task 3: Generador de Nginx en la mesa

**Files:**
- Modify: `APP/NEXT_APP/src/app/herramientas/nginx/page.tsx`
- Test: `tests/e2e/herramientas-desarrollo-mesa.spec.ts`; se conservan `tests/e2e/detalles-desarrollo.spec.ts:80-90` y `tests/e2e/herramientas-arreglos.spec.ts:44-57`

**Interfaces:**
- Consumes: lo de Task 1 y el vocabulario. El `Interruptor` local de la página se borra.
- Produces: nada para otras tareas. `DEFAULT` (ya existe) es el ejemplo.

Lado «Tu servidor»: `Selector` «Servidor» (Nginx / .htaccess), y tres `.md-seccion` con h3: «Configuración básica» (`Campo` «Dominio», «Root», interruptor «Reverse Proxy», `Campo` «Proxy Pass»), «SSL / HTTPS» (interruptores «Habilitar SSL» y «Forzar HTTPS (301)», `Campo` «Cert Path» y «Key Path»), «Características» (los cinco interruptores); acción «Volver al ejemplo». Cada `Campo` con `id` propio (`nginx-dominio`, `nginx-root`, `nginx-proxy`, `nginx-cert`, `nginx-key`). Lado «Configuración generada»: acciones «Copiar» (principal) y «Descargar»; el `pre` (`class="md-codigo"`, `role="region"`, `aria-label="Configuración generada"`) **sigue siendo el primer `pre`**; debajo, `ul.md-avisos` con `aria-label="Avisos sobre la configuración"`. `Estado`: dónde se procesa, «N líneas», el nombre del archivo (`nginx.conf` o `.htaccess`).

- [ ] **Step 1: Write the failing tests**

```ts
test.describe("mesa: Nginx", () => {
    test("abre con la configuración del ejemplo y Volver al ejemplo la restaura", async ({ page }) => {
        await page.goto("/herramientas/nginx");
        const salida = page.getByRole("region", { name: "Configuración generada" });
        await expect(salida).toContainText("server_name example.com");
        await expect(page.getByRole("switch", { name: "Habilitar SSL" })).toHaveClass(/md-interruptor/);
        await page.getByLabel("Dominio").fill("mi-sitio.cl");
        await expect(salida).toContainText("mi-sitio.cl");
        await page.getByRole("button", { name: "Volver al ejemplo" }).click();
        await expect(salida).toContainText("server_name example.com");
    });
    test("el proxy sobrevive al cambio de servidor y el archivo sigue al modo", async ({ page }) => {
        await page.goto("/herramientas/nginx");
        await page.getByRole("switch", { name: "Reverse Proxy" }).click();
        await page.getByRole("button", { name: ".htaccess", exact: true }).click();
        await expect(page.locator(".md-estado")).toContainText(".htaccess");
        await page.getByRole("button", { name: "Nginx", exact: true }).click();
        await expect(page.getByRole("switch", { name: "Reverse Proxy" })).toHaveAttribute("aria-checked", "true");
        await expect(page.locator(".md-estado")).toContainText("nginx.conf");
    });
});
```

- [ ] **Step 2: Run** → fallan. **Step 3: Implement.** **Step 4: Run** con las dos specs que se conservan → pasan.
- [ ] **Step 5: Commit** — `feat(herramientas): generador de Nginx en la mesa de dos lados`

### Task 4: Esteganografía con emojis en la mesa

**Files:**
- Modify: `APP/NEXT_APP/src/app/herramientas/esteganografia/page.tsx`
- Test: `tests/e2e/herramientas-desarrollo-mesa.spec.ts`; se conservan `tests/e2e/detalles-utilidades.spec.ts:126-139` y `tests/e2e/herramientas-tanda2.spec.ts:80-86`

**Interfaces:**
- Consumes: el vocabulario; `src/lib/tools/invisibles.ts` sin cambios; el códec sigue en la página.
- Produces: `EJEMPLO_ESTEGO = { secreto: "Nos vemos a las 8", portador: "🔒🛡️🔑✨" }`; al abrir, el resultado del ejemplo ya está calculado.

Lado de entrada: `Selector` «Modo» (Codificar / Decodificar / Detectar) y, según el modo, sus campos con los mismos nombres de hoy: «Mensaje Secreto» y «Texto portador» con sus fichas de preajuste y el botón «Ocultar Mensaje»; «Texto con Mensaje Oculto» y «Revelar Mensaje»; «Texto a revisar» y «Probar con un ejemplo». Acciones: «Borrar» y «Volver al ejemplo» (vuelve a Codificar con el ejemplo). Lado del resultado, según el modo: «Resultado (copia y comparte)» con «Copiar resultado»; «Mensaje Descubierto»; o el informe de Detectar (estado «Hay N…», lista «Invisibles por tipo», «Dónde están», «Copiar texto limpio», «Abrirlo en Decodificar»). Se conserva el comportamiento de hoy: al editar el mensaje o el portador, el resultado anterior desaparece hasta volver a apretar «Ocultar Mensaje». El error es un `role="alert"` en el lado del resultado y se borra al cambiar de modo. `Estado`: dónde se procesa, el modo, y en Codificar «N caracteres ocultos».

- [ ] **Step 1: Write the failing tests**

```ts
test.describe("mesa: esteganografía", () => {
    test("abre con un mensaje ya oculto en el portador", async ({ page }) => {
        await page.goto("/herramientas/esteganografia");
        await expect(page.getByRole("textbox", { name: /Mensaje Secreto/ })).toHaveValue("Nos vemos a las 8");
        await expect(page.locator(".md-resultado")).toContainText("Resultado (copia y comparte)");
        await expect(page.locator(".md-estado > span").first()).toHaveText(/navegador/);
    });
    test("el error de Decodificar no sigue a la vista en Codificar; Detectar lleva el texto a Decodificar", async ({ page }) => {
        await page.goto("/herramientas/esteganografia");
        const modo = page.getByRole("group", { name: "Modo" });
        await modo.getByRole("button", { name: "Decodificar" }).click();
        await page.getByRole("textbox", { name: /Texto con Mensaje Oculto/ }).fill("hola");
        await page.getByRole("button", { name: /Revelar Mensaje/ }).click();
        await expect(page.locator(".md-resultado").getByRole("alert")).toContainText("No se encontró ningún mensaje oculto");
        await modo.getByRole("button", { name: "Codificar" }).click();
        await expect(page.locator(".md").getByRole("alert")).toHaveCount(0);
        await modo.getByRole("button", { name: "Detectar" }).click();
        await page.getByRole("button", { name: "Probar con un ejemplo" }).click();
        await page.getByRole("button", { name: "Abrirlo en Decodificar" }).click();
        await expect(page.getByRole("textbox", { name: /Texto con Mensaje Oculto/ })).not.toHaveValue("");
    });
});
```

- [ ] **Step 2: Run** → fallan. **Step 3: Implement.** **Step 4: Run** con las dos specs que se conservan → pasan (en `detalles-utilidades` el botón /Decodificar/ puede coincidir con «Abrirlo en Decodificar»: si falla por eso, acotar la prueba al grupo «Modo», sin cambiar lo que comprueba).
- [ ] **Step 5: Commit** — `feat(herramientas): esteganografía con emojis en la mesa de dos lados`

### Task 5: Probador de regex en la mesa

**Files:**
- Modify: `APP/NEXT_APP/src/app/herramientas/regex/page.tsx`, `APP/NEXT_APP/src/components/tools/regex/PatternExplainer.tsx`, `MatchInfoPanel.tsx`, `SubstitutionPanel.tsx`
- Modify test: `tests/e2e/herramientas-tanda2.spec.ts:134-141` (ver Step 1)
- Test: `tests/e2e/herramientas-desarrollo-mesa.spec.ts`; se conservan `tests/e2e/herramientas-tanda2.spec.ts:18-30` y `tests/e2e/pendientes.spec.ts:136-139`

**Interfaces:**
- Consumes: el vocabulario; `src/lib/regex-client.ts`, `src/lib/regex-run.ts` y `src/workers/regex.worker.ts` sin cambios.
- Produces: `EJEMPLO_REGEX = { patron: "[\\w.+-]+@[\\w-]+\\.[\\w.]+", texto: "usuario@ejemplo.com, test.email@dominio.cl" }` (el «Ejemplo rápido» que la página ya trae), con las banderas g y m.

Lado «Tu expresión»: `Campo` «Expresión regular» (`#regex-patron`, conserva `aria-describedby="regex-limite"` con el texto que menciona ReDoS) y «Copiar» (nombre accesible «Copiar la regex con sus banderas»); grupo «Banderas» (botones con `aria-pressed`, letra y nombre); fichas «Patrones comunes»; `Campo` «Texto de prueba» (`#regex-texto`, `.md-texto`); `<details>` «Buscar y reemplazar» con `#regex-reemplazo` «Reemplazar con»; `.md-seccion` «Generar con IA» con su campo y «Generar» (igual que hoy, solo cambia el aspecto). Acciones: «Borrar» y «Volver al ejemplo». Lado «Coincidencias»: resumen en `aria-live="polite"` con la forma «N coincidencias, T ms» (sin «•»); región «Coincidencias resaltadas»; explicación del patrón; lista de coincidencias y grupos con «Copiar lista»; «Texto con los reemplazos» con «Copiar» y «Descargar .txt» cuando el reemplazo está abierto; el error de sintaxis como `role="alert"`. Los tres componentes pierden su tarjeta propia y sus emojis (📖, 📊) y pasan a `.md-seccion` con h3; conservan los ids `regex-resaltado`, `regex-explicacion` y `regex-grupos`. La chuleta y la guía quedan bajo la mesa. `Estado`: dónde se procesa (el registro dice que la generación con IA consulta al servidor), «N coincidencias», banderas activas.

- [ ] **Step 1: Write the failing tests** — nuevas:

```ts
test.describe("mesa: regex", () => {
    test("abre con el ejemplo de correos y sus dos coincidencias", async ({ page }) => {
        await page.goto("/herramientas/regex");
        await expect(page.getByLabel("Expresión regular")).toHaveValue("[\\w.+-]+@[\\w-]+\\.[\\w.]+");
        await expect(page.locator(".md-resultado")).toContainText("2 coincidencias");
        await page.getByRole("button", { name: "Borrar", exact: true }).click();
        await expect(page.getByLabel("Texto de prueba")).toHaveValue("");
        await page.getByRole("button", { name: "Volver al ejemplo" }).click();
        await expect(page.locator(".md-resultado")).toContainText("2 coincidencias");
    });
    test("un patrón inválido avisa y no deja coincidencias viejas a la vista", async ({ page }) => {
        await page.goto("/herramientas/regex");
        await expect(page.locator(".md-resultado")).toContainText("2 coincidencias");
        await page.getByLabel("Expresión regular").fill("(abc");
        await expect(page.locator(".md-resultado").getByRole("alert")).toBeVisible();
        await expect(page.locator(".md-resultado")).not.toContainText("2 coincidencias");
    });
});
```

y la de la red lenta en `herramientas-tanda2.spec.ts` pasa a poner la demora **antes** de `goto` (ahora el worker se crea al abrir, con el ejemplo): `context.route(...)`, `page.goto(...)`, esperar «2 coincidencias» con plazo de 20 s y que no aparezca «superó 500 ms»; después, el caso de siempre («(\\d{4})» sobre «año 2024» → «1 coincidencia»).

- [ ] **Step 2: Run** → fallan. **Step 3: Implement.** **Step 4: Run** las nuevas, `herramientas-tanda2.spec.ts -g "regex"` y `pendientes.spec.ts -g "regex"` → pasan.
- [ ] **Step 5: Commit** — `feat(herramientas): probador de regex en la mesa de dos lados`

### Task 6: Cierre de la familia

**Files:**
- Test: `tests/e2e/herramientas-desarrollo-mesa.spec.ts`

- [ ] **Step 1: Write the tests** — para cada una de las cuatro rutas: a 320 px de ancho, `document.documentElement.scrollWidth <= innerWidth`; dentro de `/escritorio/app/<slug>`, la raíz tiene `data-aspecto="pc"` y no se ve el h1 de la página.
- [ ] **Step 2: Run** esas pruebas más `herramientas-ronda3.spec.ts`, `herramientas-pro.spec.ts`, `pendientes.spec.ts`, `tools-accessibility-ar.spec.ts` y `seo-headings.spec.ts` → pasan.
- [ ] **Step 3: Capturas** a 1440 y 390 px, en claro y oscuro, de las cuatro; revisarlas contra los antiobjetivos del diseño antes de cerrar.
- [ ] **Step 4: Lighthouse** (accesibilidad, prácticas y SEO) de las cuatro contra la compilación local: 100 en accesibilidad; rendimiento de una en producción tras desplegar (no baja de 99).
- [ ] **Step 5: Commit** — `test(herramientas): cierre de la mesa de regex, banner, Nginx y esteganografía`
