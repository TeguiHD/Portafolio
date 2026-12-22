import { expect, test } from "@playwright/test";

test.describe("sin conexión", () => {
    test("una herramienta que ya se abrió sigue funcionando, y lo que no se abrió ofrece lo guardado", async ({ page, context }) => {
        await page.goto("/herramientas/impuestos");
        await page.evaluate(async () => { await navigator.serviceWorker.ready; if (!navigator.serviceWorker.controller) await new Promise((r) => navigator.serviceWorker.addEventListener("controllerchange", r, { once: true })); });
        // Una segunda visita, ya con el service worker al mando, deja la copia.
        await page.reload({ waitUntil: "networkidle" });
        await expect.poll(() => page.evaluate(async () => (await (await caches.open("portfolio-paginas-v10")).keys()).map((k) => new URL(k.url).pathname))).toContain("/herramientas/impuestos");
        await context.setOffline(true);
        await page.reload();
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        // Con sus scripts vivos, no una foto: calcula sin red.
        await page.getByRole("button", { name: "Quitar IVA" }).click();
        await page.getByLabel("Monto bruto (con IVA)").fill("119000");
        await expect(page.locator("main")).toContainText("100.000");
        await page.goto("/sobre-mi");
        await expect(page.getByRole("heading", { name: "Sin conexión." })).toBeVisible();
        await page.getByRole("heading", { name: "Lo que tienes guardado" }).waitFor();
        await page.locator('.guardadas a[href="/herramientas/impuestos"]').click();
        await expect(page).toHaveURL(/\/herramientas\/impuestos$/);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await context.setOffline(false);
    });

    test("no guarda páginas privadas", async ({ page }) => {
        await page.goto("/");
        await page.evaluate(async () => { await navigator.serviceWorker.ready; });
        for (const ruta of ["/acceso", "/cotizacion", "/investigacion/senales", "/amigo-secreto"]) await page.goto(ruta).catch(() => undefined);
        await page.goto("/herramientas");
        const guardadas = await page.evaluate(async () => (await (await caches.open("portfolio-paginas-v10")).keys()).map((k) => new URL(k.url).pathname));
        expect(guardadas.filter((r) => /^\/(admin|cotizacion|acceso|amigo-secreto|investigacion\/senales)/.test(r))).toEqual([]);
    });
});
