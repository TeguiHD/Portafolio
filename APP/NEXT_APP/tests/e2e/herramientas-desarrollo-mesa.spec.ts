import { createHmac } from "node:crypto";
import { expect, test } from "@playwright/test";

/**
 * Plan 2 del rediseño (28-11): JSON, Base64, JWT y binario en la mesa de dos lados, cada una abriendo con un ejemplo
 * cargado (docs/superpowers/plans/2026-11-28-mesa-texto-desarrollo.md).
 */
test.describe("mesa: área de texto", () => {
    test("la entrada de la mesa es un área de texto monoespaciada", async ({ page }) => {
        await page.goto("/herramientas/json");
        const area = page.locator(".md-entrada textarea.md-texto");
        await expect(area).toBeVisible();
        expect(await area.evaluate((e) => getComputedStyle(e).fontFamily.toLowerCase())).toContain("mono");
    });
});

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
        await expect(page.locator(".md")).toBeVisible();
        const sinTexto = await page.locator(".md button").evaluateAll((bs) => bs.filter((b) => !(b as HTMLElement).innerText.trim()).length);
        expect(sinTexto).toBe(0);
        await page.getByRole("button", { name: "Árbol" }).click();
        await page.getByRole("button", { name: "Borrar", exact: true }).click();
        await page.getByRole("button", { name: "Volver al ejemplo" }).click();
        await expect(page.locator(".md-resultado")).toContainText("sitio");
    });
    test("un JSON grande sigue mostrando el resultado mientras se analiza", async ({ page }) => {
        await page.goto("/herramientas/json");
        await expect(page.locator(".md")).toBeVisible();
        const grande = JSON.stringify(Array.from({ length: 40000 }, (_, i) => ({ i, nombre: `fila ${i}` })));
        await page.getByRole("textbox", { name: "Entrada JSON" }).fill(grande);
        await expect(page.getByRole("status").filter({ hasText: "JSON válido" })).toBeVisible({ timeout: 20000 });
        await expect(page.getByLabel("Resultado JSON")).toContainText('"nombre": "fila 0"');
    });
});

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
    });
});

test.describe("mesa: binario", () => {
    test("abre traduciendo «Hola» y vuelve al ejemplo después de cambiar de dirección", async ({ page }) => {
        await page.goto("/herramientas/binario");
        await expect(page.locator(".md-resultado")).toContainText("01001000 01101111 01101100 01100001");
        await page.getByRole("button", { name: "Binario → Texto" }).click();
        await page.getByRole("button", { name: "Volver al ejemplo" }).click();
        await expect(page.locator(".md-resultado")).toContainText("01001000");
    });
});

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

/** Lo que encontró la revisión del plan 2 (28-11): cada arreglo con su prueba. */
test.describe("mesa: desarrollo, revisión", () => {
    test("JWT en otra zona horaria: las fechas no rompen la hidratación", async ({ browser }) => {
        const ctx = await browser.newContext({ timezoneId: "Asia/Tokyo" });
        const page = await ctx.newPage();
        const errores: string[] = [];
        page.on("console", (m) => { if (m.type() === "error" && /hydrat|did not match|server rendered|React error #4(18|23|25)/i.test(m.text())) errores.push(m.text()); });
        page.on("pageerror", (e) => { if (/hydrat|did not match|React error #4(18|23|25)/i.test(e.message)) errores.push(e.message); });
        await page.goto("/herramientas/jwt");
        await expect(page.locator(".md-resultado")).toContainText("Ana Pérez");
        await expect(page.getByText(/exp \(expira\)/)).toBeVisible();
        await page.waitForTimeout(800);
        expect(errores).toEqual([]);
        await ctx.close();
    });
    test("JWT: la página dice con qué secreto se firmó el ejemplo", async ({ page }) => {
        await page.goto("/herramientas/jwt");
        await expect(page.locator(".md-entrada")).toContainText("secreto-de-ejemplo");
    });
    test("JSON: mientras se analiza un JSON grande, el resultado anterior sigue a la vista", async ({ page }) => {
        await page.goto("/herramientas/json");
        await expect(page.getByLabel("Resultado JSON")).toContainText("nicoholas.dev");
        const grande = JSON.stringify(Array.from({ length: 120000 }, (_, i) => ({ i, nombre: `fila ${i}` })));
        await page.getByRole("textbox", { name: "Entrada JSON" }).fill(grande);
        await expect(page.getByRole("status").filter({ hasText: "Analizando en segundo plano" })).toBeVisible();
        await expect(page.getByLabel("Resultado JSON")).toBeVisible({ timeout: 200 });
    });
    test("cada una anuncia un resumen de su resultado al abrir", async ({ page }) => {
        for (const s of ["json", "base64", "jwt", "binario"]) {
            await page.goto(`/herramientas/${s}`);
            await expect(page.locator(".md")).toBeVisible();
            const textos = await page.locator(".md-resultado [aria-live], .md-resultado [role=status]").allInnerTexts();
            expect(textos.some((t) => t.trim().length > 0), s).toBe(true);
        }
    });
});
