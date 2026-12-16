import { test, expect } from "@playwright/test";

const RUTA = "/marco/prueba.html";
const telefono = { hasTouch: true, isMobile: true, deviceScaleFactor: 3 };

test.describe("en un teléfono", () => {
    test.use(telefono);

    test("en vertical pide girar y pausa; al girar sigue", async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto(RUTA);
        await expect(page.getByText("Gira el teléfono para jugar")).toBeVisible();
        await expect.poll(() => page.evaluate(() => window.__eventos)).toContain("pausa");
        await page.setViewportSize({ width: 844, height: 390 });
        await expect(page.getByText("Gira el teléfono para jugar")).toBeHidden();
        await expect.poll(() => page.evaluate(() => window.__eventos.at(-1))).toBe("reanuda");
    });

    test("en horizontal no pide girar", async ({ page }) => {
        await page.setViewportSize({ width: 844, height: 390 });
        await page.goto(RUTA);
        await expect(page.locator("canvas")).toBeVisible();
        await expect(page.getByText("Gira el teléfono para jugar")).toBeHidden();
    });

    test("el lienzo sigue al contenedor con la densidad tope de 2", async ({ page }) => {
        await page.setViewportSize({ width: 844, height: 390 });
        await page.goto(RUTA);
        await page.setViewportSize({ width: 800, height: 500 });
        await expect.poll(() => page.evaluate(() => {
            const c = document.querySelector("canvas");
            return [c.width, c.height, Math.round(c.getBoundingClientRect().width), Math.round(c.getBoundingClientRect().height)];
        })).toEqual([1600, 1000, 800, 500]);
    });
});

test("sin IndexedDB avisa que las partidas no se guardarán", async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(window, "indexedDB", { value: undefined }));
    await page.goto(RUTA);
    await expect(page.getByRole("status").filter({ hasText: "no se guardarán" })).toBeVisible();
});

test("si se pierde el contexto gráfico, ofrece recargar en español", async ({ page }) => {
    await page.goto(RUTA);
    await page.locator("canvas").dispatchEvent("webglcontextlost");
    const aviso = page.getByRole("dialog");
    await expect(aviso).toContainText("tarjeta gráfica");
    await expect(aviso.getByRole("button", { name: "Recargar" })).toBeVisible();
});

test("los alert del motor salen como mensaje propio", async ({ page }) => {
    await page.goto(RUTA);
    await page.evaluate(() => window.alert("Algo falló"));
    await expect(page.getByRole("dialog")).toContainText("Algo falló");
});

test("la carga muestra el avance y el peso, y se va al terminar", async ({ page }) => {
    await page.goto(RUTA);
    const carga = page.locator(".marco-carga");
    await expect(carga.locator("progress")).toHaveAttribute("value", "0.5");
    await expect(carga).toContainText("9 de 18 MB");
    await page.evaluate(() => window.__marco.listo());
    await expect(carga).toBeHidden();
});

test("los créditos muestran licencia, código fuente y la aclaración", async ({ page }) => {
    await page.goto(RUTA);
    await page.getByRole("button", { name: "Créditos y licencias" }).click();
    const creditos = page.getByRole("dialog");
    await expect(creditos).toContainText("Juego de prueba");
    await expect(creditos).toContainText("GPL-2.0");
    await expect(creditos.getByRole("link", { name: /código fuente/i })).toHaveAttribute("href", "/fuentes/prueba.tar.gz");
    await expect(creditos).toContainText("no está afiliado");
});

test.describe("sin API de pantalla completa (iPhone)", () => {
    test.beforeEach(async ({ page }) => {
        await page.addInitScript(() => {
            Object.defineProperty(Document.prototype, "fullscreenEnabled", { get: () => false });
            delete Element.prototype.requestFullscreen;
        });
    });

    test("como página propia no muestra el botón: ya ocupa la ventana", async ({ page }) => {
        await page.goto(RUTA);
        await expect(page.locator("canvas")).toBeVisible();
        await expect(page.getByRole("button", { name: "Pantalla completa" })).toHaveCount(0);
    });

    test("dentro de otro sitio abre el juego en una pestaña propia", async ({ page, context }) => {
        await page.goto("/marco/prueba-enmarcada.html");
        const marco = page.frameLocator("iframe");
        const nueva = context.waitForEvent("page");
        await marco.getByRole("button", { name: "Pantalla completa" }).click();
        await expect((await nueva)).toHaveURL(/\/marco\/prueba\.html$/);
    });
});
