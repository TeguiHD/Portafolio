# Mesa de dos lados y familia Chile Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Crear el vocabulario de la mesa «dos lados» con sus dos aspectos (web en el sitio, PC en el escritorio) y pasar a él las cinco herramientas de Chile (sueldo líquido, boleta de honorarios, IVA, UF/UTM y RUT).

**Architecture:** Componentes pequeños en `src/components/tools/mesa/` (mesa, cabecera de lado, acción con nombre, selector, campo, estado, barra de reparto) con su CSS web. El aspecto PC es otra hoja que solo carga la ruta `/escritorio/app/[slug]` y que se activa con `data-aspecto="pc"` en la raíz que pone `AppHerramienta`. Las calculadoras cambian su marcado, no sus cálculos (`src/lib/chile/*` no se toca).

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript, CSS plano con los tokens del sitio (`--txt`, `--mut`, `--linea`, `--linea-2`, `--acento`, `--fondo-2`, `--boton`, `--boton-tinta`), Playwright.

**Spec:** `docs/superpowers/specs/2026-11-28-herramientas-mesa-design.md`

## Global Constraints

- Nada de rótulos en mayúsculas, cajas de aviso, tarjetas dentro de tarjetas ni «·» como separador (también en textos de `<option>`: «Capital, comisión 1,44 %»).
- Botones con nombre visible; un ícono va al lado del nombre, nunca solo (los de copiar una cifra pueden ser solo ícono si tienen `aria-label`, como hoy).
- Texto de controles 15–16 px en web; cifra principal grande; resultado siempre a la vista.
- Aspecto PC: fuente `"Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif`; esquinas 4 px en controles y 8 px en superficies; barra de comandos con botones de 34 px; barra de estado de 28–30 px con separadores verticales; sin título, migas ni bajada dentro de la ventana.
- No cambia ningún cálculo; las pruebas de `tests/e2e/herramientas-chile.spec.ts` siguen pasando (si un nombre de botón cambia, la prueba usa el nombre nuevo y comprueba lo mismo).
- Invariantes de `pnpm seo:audit` intactos; `/insertar/[slug]` (incrustar en otro sitio) sigue funcionando con el aspecto web.
- Temas claro y oscuro en ambos aspectos.
- Comandos pesados en jaula, uno a la vez: compilar con `systemd-run --user --scope -q -p MemoryMax=2600M -p MemorySwapMax=1G -E NEXT_BUILD_CPUS=3 -- nice -n 15 taskset -c 0-3 node_modules/.bin/next build`; servidor local con `DATABASE_URL=postgresql://postgres:prueba@127.0.0.1:5439/portal bash ~/Documentos/Paginas/portafolio-vm/prod-local.sh arriba`; pruebas de página con `bash ~/Documentos/Paginas/portafolio-vm/prod-local.sh probar <archivo> -g "<nombre>"`; pruebas sin página con `bash <scratchpad>/logica.sh <archivo> -g "<nombre>"`. Nunca `next dev`.
- Cada commit termina con `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; antes de commitear, `git checkout -- next-env.d.ts` si aparece modificado.

## Review Focus

1. Un monto enorme (999.999.999) o una parte diminuta (cesantía 0,6 %): la barra no se desborda y la parte chica se nombra «menos de 1 %» → prueba en Task 1.
2. Monto vacío o 0: sin barra y con el mensaje de siempre; «Volver al ejemplo» lo arregla → prueba en Task 3.
3. Tema claro: el texto dentro de la barra (sobre el acento) se lee → prueba en Task 3 (color de tinta oscura en ambos temas).
4. Celular de 320 px: ninguna de las cinco se sale por el lado → prueba en Task 7.
5. Incrustada en otro sitio (`/insertar/sueldo-liquido`): se ve con la mesa nueva → prueba en Task 7.

---

### Task 1: Vocabulario de la mesa (aspecto web) y barra de reparto

**Files:**
- Create: `APP/NEXT_APP/src/lib/tools/reparto.ts`
- Create: `APP/NEXT_APP/src/components/tools/mesa/MesaDos.tsx`
- Create: `APP/NEXT_APP/src/components/tools/mesa/BarraReparto.tsx`
- Create: `APP/NEXT_APP/src/components/tools/mesa/mesa-dos.css`
- Modify: `APP/NEXT_APP/src/app/herramientas/layout.tsx` (importar `mesa-dos.css` junto a `mesa.css`), `APP/NEXT_APP/src/app/escritorio/app/[slug]/page.tsx` y `APP/NEXT_APP/src/app/insertar/[slug]/page.tsx` (o donde esa ruta importe sus CSS)
- Test: `APP/NEXT_APP/tests/e2e/mesa-logica.spec.ts`

**Interfaces:**
- Produces:
  - `repartoPorcentajes(partes: { clave: string; valor: number }[], total: number): { clave: string; porcentaje: number; texto: string }[]` — porcentaje con dos decimales; `texto` entero con «%» («81 %»), «menos de 1 %» si es mayor que 0 y menor que 1, «0 %» si es 0. Total ≤ 0 → lista vacía.
  - `MesaDos({ etiqueta, entrada, resultado, resultadoPrimero = false }: { etiqueta: string; entrada: ReactNode; resultado: ReactNode; resultadoPrimero?: boolean })` → `<section className="md" aria-label={etiqueta} data-resultado-primero={resultadoPrimero || undefined}>` con dos `<div className="md-lado md-entrada">` / `<div className="md-lado md-resultado" aria-live="polite">`.
  - `LadoCabecera({ titulo, children }: { titulo: string; children?: ReactNode })` → `<div className="md-cabecera"><h2>{titulo}</h2><div className="md-acciones">{children}</div></div>`.
  - `Accion(props: ButtonHTMLAttributes<HTMLButtonElement> & { icono?: ReactNode; principal?: boolean })` → `<button type="button" className="md-accion" data-principal>`.
  - `Selector<T extends string>({ etiqueta, opciones, valor, alCambiar, id? }: { etiqueta: string; opciones: { valor: T; texto: string }[]; valor: T; alCambiar: (v: T) => void; id?: string })` → etiqueta visible + `role="group"` con `aria-labelledby` y botones `aria-pressed` (mismo comportamiento que `.cl-segmento`).
  - `Campo({ etiqueta, ayuda, htmlFor, children }: { etiqueta: string; ayuda?: string; htmlFor: string; children: ReactNode })`.
  - `Estado({ partes }: { partes: (string | ReactNode)[] })` → `<p className="md-estado">` con cada parte en un `<span>`; separadores por CSS (borde), sin caracteres.
  - `BarraReparto({ partes, total, principal }: { partes: { clave: string; nombre: string; valor: number }[]; total: number; principal: string })` → `role="img"`, `aria-label` = «De {total en pesos}, {texto} {nombre}…» armado con `repartoPorcentajes`; la parte cuya clave es `principal` lleva dentro el texto «{texto} {nombre}»; las demás, una leyenda debajo con su color. Colores fijos en CSS por orden: acento, `#fdba74`, `#c4b5fd`, `#7dd3fc`; tinta de la parte principal `#04201c` en ambos temas.

- [ ] **Step 1: Write the failing test** (`tests/e2e/mesa-logica.spec.ts`, sin página)

```ts
import { expect, test } from "@playwright/test";
import { repartoPorcentajes } from "../../src/lib/tools/reparto";

test.describe("mesa: reparto de un monto", () => {
    test("porcentajes enteros, y la parte diminuta dice «menos de 1 %»", () => {
        const r = repartoPorcentajes([{ clave: "liquido", valor: 971520 }, { clave: "afp", valor: 137280 }, { clave: "salud", valor: 84000 }, { clave: "cesantia", valor: 7200 }], 1200000);
        expect(r.map((x) => x.texto)).toEqual(["81 %", "11 %", "7 %", "menos de 1 %"]);
        expect(r[0]!.porcentaje).toBeCloseTo(80.96, 2);
    });
    test("total cero o negativo: nada que repartir; parte cero: «0 %»; monto enorme sin desbordes", () => {
        expect(repartoPorcentajes([{ clave: "a", valor: 1 }], 0)).toEqual([]);
        expect(repartoPorcentajes([{ clave: "a", valor: 0 }, { clave: "b", valor: 10 }], 10)[0]!.texto).toBe("0 %");
        const g = repartoPorcentajes([{ clave: "a", valor: 999_999_999 }], 999_999_999);
        expect(g[0]!.porcentaje).toBe(100);
    });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bash <scratchpad>/logica.sh tests/e2e/mesa-logica.spec.ts`
Expected: FAIL, no existe `src/lib/tools/reparto`.

- [ ] **Step 3: Implement `repartoPorcentajes`, los componentes y `mesa-dos.css`**

CSS web (`.md`): rejilla de una columna; desde 900 px dos columnas `minmax(0,1fr) minmax(0,1fr)` con línea arriba, abajo y entre lados (sin fondo de tarjeta, sin radio); el lado del resultado `position: sticky; top: 88px` desde 900 px; con `data-resultado-primero` el resultado va primero bajo 900 px (`order: -1`). `.md-cabecera` fila de 56–64 px con h2 de 17 px. `.md-accion` 40 px de alto, 15 px, borde `--linea-2`, radio 10 px; `data-principal` con `--boton`/`--boton-tinta`. `.md-estado` 14 px `--mut`, partes separadas por borde izquierdo. Selector y campos reutilizan el aspecto de `.cl-segmento` y `.cl-entrada` (mismos tamaños). Importar `mesa-dos.css` en los tres lugares de **Files**.

- [ ] **Step 4: Run test to verify it passes**

Run: `bash <scratchpad>/logica.sh tests/e2e/mesa-logica.spec.ts`
Expected: 2 passed.

- [ ] **Step 5: Commit**

```bash
git add APP/NEXT_APP/src/lib/tools/reparto.ts APP/NEXT_APP/src/components/tools/mesa/ APP/NEXT_APP/tests/e2e/mesa-logica.spec.ts APP/NEXT_APP/src/app/herramientas/layout.tsx "APP/NEXT_APP/src/app/escritorio/app/[slug]/page.tsx" "APP/NEXT_APP/src/app/insertar/[slug]"
git commit -m "feat(herramientas): vocabulario de la mesa de dos lados y barra de reparto"
```

### Task 2: Cabecera a la izquierda y «dónde se procesa» en la línea de estado

**Files:**
- Modify: `APP/NEXT_APP/src/components/tools/ToolPageHeader.tsx`
- Modify: el CSS de `.th` (buscar `.th-titulo` en `src/app/herramientas/tools.css`)
- Test: `APP/NEXT_APP/tests/e2e/herramientas-chile.spec.ts` (bloque nuevo «mesa»)

**Interfaces:**
- Consumes: `Estado` (Task 1).
- Produces: `dondeSeProcesa(slug: string): string` exportada desde `ToolPageHeader.tsx` (el texto de `donde` del registro o `NAVEGADOR`); `ToolPageHeader({ slug, conDonde = true }: { slug: string; conDonde?: boolean })` — con `conDonde={false}` no dibuja `.th-donde`.

- [ ] **Step 1: Write the failing test**

```ts
test.describe("mesa: cabecera", () => {
    test("el título va a la izquierda, alineado con la mesa", async ({ page }) => {
        await page.goto("/herramientas/sueldo-liquido");
        const h1 = page.getByRole("heading", { level: 1, name: "Calculadora de sueldo líquido" });
        await expect(h1).toBeVisible();
        const [cab, mesa] = await Promise.all([h1.boundingBox(), page.locator("main .md").boundingBox()]);
        expect(Math.abs(cab!.x - mesa!.x)).toBeLessThan(4);
        await expect(page.locator(".md-estado")).toContainText("no sale de tu equipo");
    });
});
```

- [ ] **Step 2: Run to verify it fails** — compilación actual: `prod-local.sh probar tests/e2e/herramientas-chile.spec.ts -g "cabecera"`. Expected: FAIL (no hay `.md`).
- [ ] **Step 3: Implement** — `.th` alineada a la izquierda (`text-align: start`, `justify-items: start`), h1 de 32 px (`clamp(26px, 4vw, 32px)`), bajada de 16–17 px; el ícono queda a la izquierda del h1. Las herramientas no migradas siguen con `.th-donde` (por defecto `conDonde`).
- [ ] **Step 4: Run to verify it passes** — se verifica junto con Task 3 (la prueba necesita la mesa del sueldo); compilar y correr `-g "cabecera"`. Expected: PASS.
- [ ] **Step 5: Commit** — `git commit -m "feat(herramientas): la cabecera de cada herramienta va a la izquierda"`

### Task 3: Sueldo líquido en la mesa

**Files:**
- Modify: `APP/NEXT_APP/src/components/tools/chile/CalculadoraSueldo.tsx`
- Modify: `APP/NEXT_APP/src/components/tools/chile/PaginaChilena.tsx` (pasa `conDonde={false}`)
- Test: `APP/NEXT_APP/tests/e2e/herramientas-chile.spec.ts`

**Interfaces:**
- Consumes: `MesaDos`, `LadoCabecera`, `Accion`, `Selector`, `Campo`, `Estado`, `BarraReparto` (Task 1); `dondeSeProcesa` (Task 2).
- Produces: el patrón que copian las Tasks 4–6: constante `EJEMPLO` con los valores de partida, acción «Volver al ejemplo» en la cabecera de la entrada, y el estado con `[dondeSeProcesa(SLUG), …datos de la fuente]`.

- [ ] **Step 1: Write the failing tests**

```ts
test.describe("mesa: sueldo líquido", () => {
    test("abre con el ejemplo y el líquido a la vista; la barra dice cuánto llega", async ({ page }) => {
        await page.goto("/herramientas/sueldo-liquido");
        const res = page.locator(".md-resultado");
        await expect(res.getByText("$971.520")).toBeVisible();
        await expect(page.getByRole("img", { name: /81 % .*líquido/ })).toBeVisible();
        const tinta = await page.locator(".md-barra [data-principal]").evaluate((e) => getComputedStyle(e).color);
        expect(tinta).toBe("rgb(4, 32, 28)");
    });
    test("sin monto no hay barra, y «Volver al ejemplo» lo devuelve", async ({ page }) => {
        await page.goto("/herramientas/sueldo-liquido");
        await page.getByLabel("Sueldo bruto mensual").fill("");
        await expect(page.getByRole("img", { name: /líquido/ })).toHaveCount(0);
        await page.getByRole("button", { name: "Volver al ejemplo" }).click();
        await expect(page.getByLabel("Sueldo bruto mensual")).toHaveValue("1.200.000");
    });
    test("en el celular el líquido está antes que los campos", async ({ browser }) => {
        const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
        const page = await ctx.newPage();
        await page.goto("/herramientas/sueldo-liquido");
        const [r, c] = await Promise.all([page.locator(".md-resultado").boundingBox(), page.getByLabel("Sueldo bruto mensual").boundingBox()]);
        expect(r!.y).toBeLessThan(c!.y);
        await ctx.close();
    });
});
```

Más, en `tests/e2e/escritorio-detalles.spec.ts`, siguiendo el patrón de la prueba de Base64 como app:

```ts
test("el sueldo líquido dentro del escritorio tiene aspecto de PC", async ({ page }) => {
    // abrir /escritorio?abrir=sueldo-liquido y tomar el iframe de su ventana (como la prueba de Base64)
    // en el iframe: .app-herramienta tiene data-aspecto="pc"; la familia de .md contiene "Segoe UI Variable Text";
    // no hay h1 visible; hay una barra de estado .md-estado visible
});
```

- [ ] **Step 2: Run to verify they fail** — con la compilación actual: `prod-local.sh probar tests/e2e/herramientas-chile.spec.ts -g "mesa: sueldo"`. Expected: FAIL (no hay `.md-resultado`).
- [ ] **Step 3: Implement** — `CalculadoraSueldo` arma `MesaDos` con `resultadoPrimero`: entrada = `LadoCabecera titulo="Tus datos"` con «Volver al ejemplo» + los mismos campos con `Campo`/`Selector` (mismos `id`, mismas etiquetas); resultado = `LadoCabecera titulo="Resultado"` con «Copiar detalle» (copia todas las filas en texto) + «Sueldo líquido» y la cifra grande + `BarraReparto` (partes líquido/AFP/salud/cesantía/impuesto, `principal="liquido"`, total = bruto) + las filas `dl` de hoy + `Estado`. La nota larga de parámetros pasa a `Estado` (UTM, UF, fuente) y la frase «Un mes normal…» queda como ayuda bajo la cifra. Texto de AFP sin «·».
- [ ] **Step 4: Run to verify they pass** — compilar; correr `-g "mesa: sueldo|cabecera|sueldo líquido: el caso"` y la prueba del escritorio. Expected: PASS, y el caso verificado de $1.207.390 sigue pasando.
- [ ] **Step 5: Commit** — `git commit -m "feat(herramientas): sueldo líquido en la mesa de dos lados, con la barra de lo que llega"`

### Task 4: Aspecto PC dentro del escritorio

**Files:**
- Create: `APP/NEXT_APP/src/modules/escritorio/app-pc.css`
- Modify: `APP/NEXT_APP/src/modules/escritorio/AppHerramienta.tsx` (raíz con `data-aspecto="pc"`), `APP/NEXT_APP/src/app/escritorio/app/[slug]/page.tsx` (importa `app-pc.css`)
- Test: la prueba de escritorio escrita en Task 3

**Interfaces:**
- Consumes: clases `.md*` (Task 1).

- [ ] **Step 1:** La prueba ya existe (Task 3); correrla sobre la compilación de Task 3. Expected: FAIL en `data-aspecto` y en la fuente.
- [ ] **Step 2: Implement** — todo bajo `[data-aspecto="pc"]`: fuente del sistema; `.md` sin márgenes, ocupa el alto de la ventana (`min-height: 100svh`, columna: comandos, lados, estado); las dos `.md-cabecera` se juntan visualmente en una barra de comandos de 44 px (botones de 34 px, radio 4 px, fondo transparente que se aclara al pasar); el lado de entrada con fondo de capa (`color-mix(in srgb, var(--txt) 3%, transparent)`); campos con borde inferior `--mut` que pasa a `--acento` (2 px) al enfocar, radio 4 px; selector con indicador inferior de 2 px en `--acento` en vez del relleno; `.md-estado` como barra de estado de 28 px pegada abajo, 12.5 px, separadores verticales. Sin sombras grandes ni radios mayores de 8 px.
- [ ] **Step 3: Run to verify it passes** — compilar; correr la prueba del escritorio. Expected: PASS. Revisar captura de la ventana en claro y oscuro contra la maqueta «Nativa dentro del modo escritorio».
- [ ] **Step 4: Commit** — `git commit -m "feat(escritorio): las herramientas se ven como programas del PC dentro de su ventana"`

### Task 5: Boleta de honorarios e IVA en la mesa

**Files:**
- Modify: `APP/NEXT_APP/src/components/tools/chile/CalculadoraHonorarios.tsx`
- Rewrite markup: `APP/NEXT_APP/src/components/tools/chile/CalculadoraIva.tsx` (hoy en clases de Tailwind sueltas; mismos estados y cálculos)
- Modify: `APP/NEXT_APP/src/app/herramientas/impuestos/page.tsx` (usar `PaginaChilena` como las demás; quitar el spinner con `bg-[#0F1724]`)
- Test: `APP/NEXT_APP/tests/e2e/herramientas-chile.spec.ts`

**Interfaces:**
- Consumes: el patrón de Task 3.

- [ ] **Step 1: Write the failing tests**

```ts
test.describe("mesa: honorarios e IVA", () => {
    test("honorarios abre con $500.000 y la barra muestra la retención", async ({ page }) => {
        await page.goto("/herramientas/boleta-honorarios");
        await expect(page.locator(".md-resultado")).toBeVisible();
        await expect(page.getByRole("img", { name: /retención/i })).toBeVisible();
        await page.getByLabel(/Monto bruto de la boleta/).fill("1");
        await page.getByRole("button", { name: "Volver al ejemplo" }).click();
        await expect(page.getByLabel(/Monto bruto de la boleta/)).toHaveValue("500.000");
    });
    test("IVA abre con $10.000, muestra neto e IVA en la barra y vuelve al ejemplo", async ({ page }) => {
        await page.goto("/herramientas/impuestos");
        await expect(page.locator(".md-resultado")).toBeVisible();
        await expect(page.getByRole("img", { name: /IVA/ })).toBeVisible();
        await expect(page.locator("main [class*='bg-white/']")).toHaveCount(0);
    });
});
```

- [ ] **Step 2: Run to verify they fail** — `-g "mesa: honorarios"`. Expected: FAIL.
- [ ] **Step 3: Implement** — honorarios: `BarraReparto` con líquido (principal) y retención; IVA: modos «Agregar IVA»/«Quitar IVA» y tasas como `Selector`, tasa propia como `Campo` con `CampoNumero`, barra con neto (principal) e IVA, total grande. Conservar los nombres accesibles que usen las pruebas existentes del IVA (buscarlas con `grep -rn "impuestos" tests/e2e`).
- [ ] **Step 4: Run to verify they pass** — compilar; `-g "mesa: honorarios|honorarios: para recibir"` y las pruebas existentes del IVA. Expected: PASS.
- [ ] **Step 5: Commit** — `git commit -m "feat(herramientas): honorarios e IVA en la mesa de dos lados"`

### Task 6: UF/UTM y RUT en la mesa

**Files:**
- Modify: `APP/NEXT_APP/src/components/tools/chile/ConversorIndicadores.tsx`, `APP/NEXT_APP/src/components/tools/chile/ValidadorRut.tsx`
- Test: `APP/NEXT_APP/tests/e2e/herramientas-chile.spec.ts`

- [ ] **Step 1: Write the failing tests**

```ts
test.describe("mesa: UF/UTM y RUT", () => {
    test("UF/UTM: el resultado va primero en el celular y vuelve al ejemplo", async ({ browser }) => {
        const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
        const page = await ctx.newPage();
        await page.goto("/herramientas/uf-utm");
        const [r, c] = await Promise.all([page.locator(".md-resultado").boundingBox(), page.locator(".md-entrada input").first().boundingBox()]);
        expect(r!.y).toBeLessThan(c!.y);
        await expect(page.getByRole("button", { name: "Volver al ejemplo" })).toBeVisible();
        await ctx.close();
    });
    test("RUT: la entrada va arriba, el resultado al lado, y los RUT de prueba siguen", async ({ page }) => {
        await page.goto("/herramientas/rut");
        await expect(page.locator(".md-entrada").getByLabel(/RUT/).first()).toBeVisible();
        await expect(page.locator(".md-resultado")).toContainText("RUT válido");
        await expect(page.getByRole("button", { name: "Generar 5" })).toBeVisible();
    });
});
```

- [ ] **Step 2: Run to verify they fail** — `-g "mesa: UF/UTM"`. Expected: FAIL.
- [ ] **Step 3: Implement** — UF/UTM: entrada (monto, unidad con `Selector`), resultado (cifra grande, los valores de hoy como filas, no como tarjetas) con `resultadoPrimero`; el aviso de fuente caída pasa a `Estado`. RUT: `Selector` «Validar un RUT / Revisar una lista» en la cabecera de la entrada; resultado a la derecha; «RUT de prueba» queda en el lado del resultado bajo una línea, sin caja.
- [ ] **Step 4: Run to verify they pass** — compilar; `-g "mesa: UF/UTM|RUT: dice|UF/UTM: convierte|UF/UTM: los valores"`. Expected: PASS.
- [ ] **Step 5: Commit** — `git commit -m "feat(herramientas): UF/UTM y RUT en la mesa de dos lados"`

### Task 7: Bordes: 320 px, incrustadas, capturas y medición

**Files:**
- Test: `APP/NEXT_APP/tests/e2e/herramientas-chile.spec.ts`
- Modify: CSS de Task 1/4 si las capturas muestran algo

- [ ] **Step 1: Write the tests**

```ts
test.describe("mesa: bordes", () => {
    test("a 320 px ninguna de las cinco se sale por el lado", async ({ browser }) => {
        const ctx = await browser.newContext({ viewport: { width: 320, height: 700 } });
        const page = await ctx.newPage();
        for (const s of ["sueldo-liquido", "boleta-honorarios", "impuestos", "uf-utm", "rut"]) {
            await page.goto(`/herramientas/${s}`);
            await expect(page.locator(".md")).toBeVisible();
            expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), s).toBe(true);
        }
        await ctx.close();
    });
    test("incrustada en otro sitio se ve con la mesa", async ({ page }) => {
        await page.goto("/insertar/sueldo-liquido");
        await expect(page.locator(".md-resultado")).toBeVisible();
        await expect(page.getByRole("img", { name: /líquido/ })).toBeVisible();
    });
});
```

- [ ] **Step 2: Run** — compilación de Task 6; `-g "mesa: bordes"`. Expected: PASS (si falla, arreglar el CSS y volver a compilar).
- [ ] **Step 3: Revisar capturas** — las cinco a 1440 y 390 px en claro y oscuro, y el sueldo dentro del escritorio en claro y oscuro; mirarlas contra las maquetas y contra el antiobjetivo (sin cajas ni mayúsculas).
- [ ] **Step 4: Medir** — Lighthouse celular de `/herramientas/sueldo-liquido` contra el servidor local; no baja de 96 en rendimiento ni de 100 en accesibilidad.
- [ ] **Step 5: Suite** — `prod-local.sh probar tests/e2e/herramientas-chile.spec.ts tests/e2e/escritorio-detalles.spec.ts tests/e2e/escritorio.spec.ts` y `pnpm seo:audit`. Expected: todo pasa.
- [ ] **Step 6: Commit** — `git commit -m "test(herramientas): la mesa a 320 px e incrustada; ajustes de las capturas"`
