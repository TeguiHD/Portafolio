# Mesa de dos lados: JSON, Base64, JWT y binario Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pasar a la mesa de dos lados las cuatro herramientas de texto de la familia de desarrollo (JSON, Base64, JWT y binario), cada una abriendo con un ejemplo cargado y un resultado visible.

**Architecture:** Mismo vocabulario del plan 1 (`src/components/tools/mesa/MesaDos.tsx`, `mesa-dos.css`, aspecto PC en `src/modules/escritorio/app-pc.css`). Cada página cambia su marcado y su estado inicial; la lógica (`src/lib/json-analisis.ts`, workers, decodificadores) no se toca. Se agrega al vocabulario solo lo que piden los editores de texto: el área de texto y el bloque de código con el aspecto de cada lado.

**Tech Stack:** Next.js 16, React 19, TypeScript, CSS con los tokens del sitio, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-28-herramientas-mesa-design.md` (y el plan 1, `docs/superpowers/plans/2026-11-28-mesa-familia-chile.md`, para el vocabulario).

## Global Constraints

- Todas las del plan 1: sin mayúsculas en rótulos, sin cajas de aviso, sin «·» ni «•» como separador; botones con nombre visible (los íconos acompañan); aspecto PC solo dentro de `.md`.
- Las de texto dejan la entrada arriba en el celular (sin `resultadoPrimero`).
- El ejemplo se carga en el navegador al abrir; «Volver al ejemplo» lo restaura; «Borrar» deja la entrada vacía.
- Se conservan los nombres accesibles que usan las pruebas actuales: «Entrada JSON», «Resultado JSON», «Archivo JSON», «Avisos sobre el JSON», estado «JSON válido»; en Base64 «Entrada», «Resultado», «Codificar», «Decodificar», «Invertir», «Copiar resultado», «Seleccionar imagen»; en JWT «Pega tu token JWT:», «Secreto compartido», «Verificar firma»; en binario «Binario de entrada», «Resultado en texto», «Binario → Texto». Si un nombre cambia, la prueba usa el nombre nuevo y comprueba lo mismo.
- La línea «dónde se procesa» va primera en `Estado` (`dondeSeProcesa(slug)`) y la página pasa `conDonde={false}` a `ToolPageHeader`.
- Avisos y errores van en el lado del resultado como `role="alert"` o `role="status"`, nunca en `Estado`.
- Comandos pesados en jaula, uno a la vez (compilar, servidor local y pruebas como en el plan 1). Commits con `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. JSON grande (más de `UMBRAL_WORKER_JSON`) mientras el worker trabaja: el resultado anterior sigue a la vista con «Analizando en segundo plano…», y no se pierde el ejemplo → prueba en Task 2.
2. Entrada borrada y vuelta al ejemplo con la vista «Árbol» elegida: vuelve el ejemplo y la vista sigue funcionando → prueba en Task 2.
3. Base64 en modo imagen y luego «Volver al ejemplo»: vuelve al modo texto con el ejemplo → prueba en Task 3.
4. JWT de ejemplo vencido según la hora del equipo: el ejemplo no debe decir «expirado» por error de diseño (su `exp` es lejano) → prueba en Task 4.
5. Celular de 320 px: ninguna de las cuatro se sale por el lado (las líneas de código largas se envuelven o tienen su propio desplazamiento) → prueba en Task 6.

---

### Task 1: Área de texto y bloque de código en el vocabulario

**Files:**
- Modify: `APP/NEXT_APP/src/components/tools/mesa/mesa-dos.css`, `APP/NEXT_APP/src/modules/escritorio/app-pc.css`
- Test: `APP/NEXT_APP/tests/e2e/herramientas-desarrollo-mesa.spec.ts` (nuevo)

**Interfaces:**
- Produces: clases `.md-texto` (textarea de la mesa: ancho completo, `min-height: 16lh`, monoespaciada 14.5 px, borde `--linea-2`, radio 10 px en web y 4 px en PC) y `.md-codigo` (bloque `pre` de resultado: monoespaciado, `white-space: pre-wrap`, `overflow-wrap: anywhere`, `max-height: 60vh`, desplazamiento propio). Las Tasks 2–5 las usan.

- [ ] **Step 1: Write the failing test** — en el archivo nuevo, una prueba de página que abre `/herramientas/json` y comprueba que `.md-entrada textarea.md-texto` existe y que su fuente es monoespaciada (`getComputedStyle(el).fontFamily` contiene «mono»). Falla mientras JSON no está en la mesa; se vuelve verde en Task 2 (Ruling previsto: la verifica Task 2).
- [ ] **Step 2: Implement** las dos clases en web y en PC.
- [ ] **Step 3: Commit** — `git commit -m "feat(herramientas): área de texto y bloque de código en la mesa"`

### Task 2: Formateador JSON en la mesa

**Files:**
- Modify: `APP/NEXT_APP/src/app/herramientas/json/page.tsx`
- Modify tests si cambian nombres: `tests/e2e/tools-modern-workflows.spec.ts` (botón de descarga), `tests/e2e/herramientas-pro.spec.ts` («JSON se puede probar con un ejemplo»)
- Test: `APP/NEXT_APP/tests/e2e/herramientas-desarrollo-mesa.spec.ts`

**Interfaces:**
- Consumes: `MesaDos`, `LadoCabecera`, `Accion`, `Selector`, `Estado`, `dondeSeProcesa`; clases de Task 1.
- Produces: `EJEMPLO_JSON` (el objeto que hoy arma `cargarEjemplo`, con `TOOL_COUNT`) como texto inicial.

- [ ] **Step 1: Write the failing tests**

```ts
test.describe("mesa: JSON", () => {
    test("abre con el ejemplo formateado y la línea de estado; Borrar y Volver al ejemplo", async ({ page }) => {
        await page.goto("/herramientas/json");
        await expect(page.getByLabel("Resultado JSON")).toContainText('"sitio": "nicoholas.dev"');
        await expect(page.getByRole("status").filter({ hasText: "JSON válido" })).toBeVisible();
        await expect(page.locator(".md-estado")).toContainText("claves");
        await page.getByRole("button", { name: "Borrar", exact: true }).click();
        await expect(page.getByRole("textbox", { name: "Entrada JSON" })).toHaveValue("");
        await page.getByRole("button", { name: "Volver al ejemplo" }).click();
        await expect(page.getByLabel("Resultado JSON")).toContainText("nicoholas.dev");
    });
    test("todos los botones tienen nombre visible y la vista Árbol sobrevive a volver al ejemplo", async ({ page }) => {
        await page.goto("/herramientas/json");
        const sinTexto = await page.locator(".md button").evaluateAll((bs) => bs.filter((b) => !(b as HTMLElement).innerText.trim()).length);
        expect(sinTexto).toBe(0);
        await page.getByRole("button", { name: "Árbol" }).click();
        await page.getByRole("button", { name: "Borrar", exact: true }).click();
        await page.getByRole("button", { name: "Volver al ejemplo" }).click();
        await expect(page.locator(".md-resultado")).toContainText("sitio");
    });
    test("un JSON grande sigue mostrando el resultado anterior mientras se analiza", async ({ page }) => {
        await page.goto("/herramientas/json");
        const grande = JSON.stringify(Array.from({ length: 40000 }, (_, i) => ({ i, nombre: `fila ${i}` })));
        await page.getByRole("textbox", { name: "Entrada JSON" }).fill(grande);
        await expect(page.getByRole("status").filter({ hasText: "JSON válido" })).toBeVisible({ timeout: 20000 });
        await expect(page.getByLabel("Resultado JSON")).toContainText('"nombre": "fila 0"');
    });
});
```

- [ ] **Step 2: Run to verify they fail** — compilación actual; `prod-local.sh probar tests/e2e/herramientas-desarrollo-mesa.spec.ts -g "mesa: JSON"`. Expected: FAIL (abre vacío).
- [ ] **Step 3: Implement** — entrada: `LadoCabecera titulo="Tu JSON"` con «Abrir archivo», «Borrar», «Volver al ejemplo»; textarea `.md-texto` con el mismo `id`/`aria-label`. Resultado: `LadoCabecera titulo="Resultado"` con el estado («JSON válido» / «Revisa el JSON» / «Analizando…», role=status), «Formatear», «Minificar», «Copiar», «Descargar .json» (principal); debajo `Selector` «Sangría» (2 espacios / 4 espacios) y `Selector` «Vista» (Texto / Árbol), los avisos (`ul` con su nombre), el error (role=alert) y el resultado en `.md-codigo`. Las cifras (claves, objetos, arreglos, caracteres) pasan a `Estado` sin «•». Avisos de archivo y de tope como `role="alert"` en la entrada.
- [ ] **Step 4: Run to verify they pass** — compilar; correr `herramientas-desarrollo-mesa.spec.ts -g "mesa: JSON"` y las pruebas de JSON existentes (`tools-modern-workflows`, `detalles-desarrollo`, `herramientas-tanda2`, `herramientas-pro`). Expected: PASS.
- [ ] **Step 5: Commit** — `git commit -m "feat(herramientas): formateador JSON en la mesa, abre con un ejemplo"`

### Task 3: Base64 en la mesa

**Files:**
- Modify: `APP/NEXT_APP/src/app/herramientas/base64/page.tsx`
- Test: `APP/NEXT_APP/tests/e2e/herramientas-desarrollo-mesa.spec.ts`

- [ ] **Step 1: Write the failing test**

```ts
test.describe("mesa: Base64", () => {
    test("abre codificando un ejemplo; desde imagen, Volver al ejemplo regresa al texto", async ({ page }) => {
        await page.goto("/herramientas/base64");
        const entrada = page.getByRole("textbox", { name: "Entrada", exact: true });
        await expect(entrada).not.toHaveValue("");
        await expect(page.getByRole("textbox", { name: "Resultado", exact: true })).toHaveValue(Buffer.from(await entrada.inputValue()).toString("base64"));
        await page.getByRole("button", { name: "Imagen a Base64" }).click();
        await page.getByRole("button", { name: "Volver al ejemplo" }).click();
        await expect(page.getByRole("button", { name: "Texto", exact: true })).toHaveAttribute("aria-pressed", "true");
        await expect(entrada).not.toHaveValue("");
    });
});
```

- [ ] **Step 2: Run to verify it fails.** Expected: FAIL (la entrada abre vacía).
- [ ] **Step 3: Implement** — ejemplo «Hola desde Iquique: ñandú y café ☕» (prueba UTF-8). Entrada: cabecera «Tu texto» con «Borrar» y «Volver al ejemplo»; `Selector` «Tipo de conversión» (Texto / Imagen a Base64) y `Selector` «Operación» (Codificar / Decodificar) con sus nombres de grupo actuales. Resultado: cabecera con «Invertir», «Copiar resultado», «Descargar .txt»; textarea de resultado `.md-texto` de solo lectura; errores role=alert; `Estado` con `dondeSeProcesa("base64")` y el tamaño (caracteres de entrada → salida).
- [ ] **Step 4: Run to verify it passes** — y las pruebas existentes de Base64 (`tools-modern-workflows`, `escritorio.spec` «dentro de la app se escribe…», la de UTF-8 inválido). Expected: PASS.
- [ ] **Step 5: Commit** — `git commit -m "feat(herramientas): Base64 en la mesa, abre con un ejemplo"`

### Task 4: Decodificador JWT en la mesa

**Files:**
- Modify: `APP/NEXT_APP/src/app/herramientas/jwt/page.tsx`
- Test: `APP/NEXT_APP/tests/e2e/herramientas-desarrollo-mesa.spec.ts`

**Interfaces:**
- Produces: `JWT_EJEMPLO` — un token HS256 fijo, firmado con el secreto `secreto-de-ejemplo`, payload `{ "sub": "cliente-42", "name": "Ana Pérez", "rol": "lectura", "iat": 1764288000, "exp": 4102444800 }` (exp en 2100: nunca vence). Se genera una vez en la prueba con `node:crypto` para comprobar que coincide; en el código va como texto literal.

- [ ] **Step 1: Write the failing test**

```ts
import { createHmac } from "node:crypto";
const b64u = (s: string) => Buffer.from(s).toString("base64url");
test.describe("mesa: JWT", () => {
    test("abre con un token de ejemplo vigente, legible y verificable con su secreto", async ({ page }) => {
        await page.goto("/herramientas/jwt");
        const token = await page.getByLabel("Pega tu token JWT:").inputValue();
        const [h, p, f] = token.split(".");
        expect(createHmac("sha256", "secreto-de-ejemplo").update(`${h}.${p}`).digest("base64url")).toBe(f);
        expect(JSON.parse(Buffer.from(p!, "base64url").toString())).toMatchObject({ name: "Ana Pérez", exp: 4102444800 });
        await expect(page.locator(".md-resultado")).toContainText("Ana Pérez");
        await expect(page.locator(".md-resultado")).not.toContainText(/expirado/i);
        await page.getByLabel("Secreto compartido").fill("secreto-de-ejemplo");
        await page.getByRole("button", { name: "Verificar firma" }).click();
        await expect(page.locator("body")).toContainText("Firma válida");
        void b64u;
    });
});
```

- [ ] **Step 2: Run to verify it fails.** Expected: FAIL (el campo abre vacío).
- [ ] **Step 3: Implement** — entrada: cabecera «Tu token» con «Borrar» y «Volver al ejemplo»; el token en `.md-texto`; la verificación de firma (secreto o clave pública, «Verificar firma») queda en la entrada bajo una línea. Resultado: cabecera con «Copiar header» y «Copiar payload» con nombre visible; header y payload en `.md-codigo`; fechas (iat, nbf, exp) como filas `cl-fila`; el estado de la firma como role=status. Sin cajas de color: el estado se dice con texto y color de tinta.
- [ ] **Step 4: Run to verify it passes** — y las pruebas existentes de JWT (`Firma válida`/`no válida`, «no es un número», «Bearer …» → «(emitido)», «El payload no es JSON válido»). Expected: PASS.
- [ ] **Step 5: Commit** — `git commit -m "feat(herramientas): decodificador JWT en la mesa, con un token de ejemplo verificable"`

### Task 5: Traductor binario en la mesa

**Files:**
- Modify: `APP/NEXT_APP/src/app/herramientas/binario/page.tsx`
- Test: `APP/NEXT_APP/tests/e2e/herramientas-desarrollo-mesa.spec.ts`

- [ ] **Step 1: Write the failing test**

```ts
test.describe("mesa: binario", () => {
    test("abre traduciendo «Hola» y vuelve al ejemplo después de cambiar de dirección", async ({ page }) => {
        await page.goto("/herramientas/binario");
        await expect(page.locator(".md-resultado")).toContainText("01001000 01101111 01101100 01100001");
        await page.getByRole("button", { name: "Binario → Texto" }).click();
        await page.getByRole("button", { name: "Volver al ejemplo" }).click();
        await expect(page.locator(".md-resultado")).toContainText("01001000");
    });
});
```

- [ ] **Step 2: Run to verify it fails.** Expected: FAIL.
- [ ] **Step 3: Implement** — `Selector` «Dirección» (Texto → Binario / Binario → Texto); entrada `.md-texto` con su etiqueta actual; resultado en `.md-codigo` con su región nombrada; «Copiar resultado» con nombre; el ejemplo «Hola» reemplaza al párrafo «Ejemplo:». `Estado` con dónde y la cuenta de bytes.
- [ ] **Step 4: Run to verify it passes** — y las existentes («ñ&» → «11000011 10110001 00100110», «Sobran 3 bits»). Expected: PASS.
- [ ] **Step 5: Commit** — `git commit -m "feat(herramientas): traductor binario en la mesa, abre con «Hola»"`

### Task 6: Bordes, escritorio y suite

**Files:**
- Test: `APP/NEXT_APP/tests/e2e/herramientas-desarrollo-mesa.spec.ts`, `APP/NEXT_APP/tests/e2e/escritorio-detalles.spec.ts`

- [ ] **Step 1: Write the tests**

```ts
test.describe("mesa: desarrollo, bordes", () => {
    test("a 320 px ninguna de las cuatro se sale por el lado", async ({ browser }) => {
        const ctx = await browser.newContext({ viewport: { width: 320, height: 700 } });
        const page = await ctx.newPage();
        for (const s of ["json", "base64", "jwt", "binario"]) {
            await page.goto(`/herramientas/${s}`);
            await expect(page.locator(".md")).toBeVisible();
            const fuera = await page.locator(".md *").evaluateAll((els) => els.filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1); }).length);
            expect(fuera, s).toBe(0);
        }
        await ctx.close();
    });
});
```

En `escritorio-detalles.spec.ts`, la prueba «el aspecto de PC no mezcla fuentes…» deja de usar JSON como app sin migrar (ahora lo está): usa `herramientas/claves`. Agregar: JSON dentro del escritorio tiene `.md` con la fuente del sistema y su `.md-codigo` monoespaciado.

- [ ] **Step 2: Run** — compilar; `-g "desarrollo, bordes"` y las del escritorio. Expected: PASS.
- [ ] **Step 3: Capturas** — las cuatro a 1440 y 390 px en claro y oscuro, y JSON dentro del escritorio; revisar contra el antiobjetivo.
- [ ] **Step 4: Suite** — las pruebas de las cuatro herramientas en todos los archivos (`grep -rl "herramientas/(json|base64|jwt|binario)" tests/e2e`), `escritorio*.spec.ts`, `herramientas-pro`, `herramientas-ronda2`, `viva-angosta`, y `tsx scripts/seo-audit.ts`. Expected: todo pasa.
- [ ] **Step 5: Commit** — `git commit -m "test(herramientas): JSON, Base64, JWT y binario a 320 px y en el escritorio"`
