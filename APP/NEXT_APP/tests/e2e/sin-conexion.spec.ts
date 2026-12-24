import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { createServer, request as pedir } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";

/** Donde el service worker guarda las páginas: el nombre lleva su versión. */
const PAGINAS = readFileSync(join(process.cwd(), "public/sw.js"), "utf8").match(/"(portfolio-paginas-v\d+)"/)![1];

/**
 * El sitio detrás de un intermediario local que se puede cortar de verdad. `context.setOffline` no sirve aquí: al recargar la
 * página, el service worker vuelve a tener red y la prueba pasa (o falla) por lo que no es.
 */
async function sitioConCorte(destino: string) {
    const { hostname, port, host } = new URL(destino);
    const s = createServer((q, r) => {
        const ida = pedir({ hostname, port, path: q.url, method: q.method, headers: { ...q.headers, host } }, (v) => { r.writeHead(v.statusCode ?? 502, v.headers); v.pipe(r); });
        ida.on("error", () => r.destroy());
        q.pipe(ida);
    });
    await new Promise<void>((listo) => s.listen(0, "127.0.0.1", listo));
    return { origen: `http://localhost:${(s.address() as AddressInfo).port}`, cortar: () => { s.close(); s.closeAllConnections(); } };
}

test.describe("sin conexión", () => {
    test("una herramienta que ya se abrió sigue funcionando, y lo que no se abrió ofrece lo guardado", async ({ page, baseURL }) => {
        test.skip(!baseURL?.startsWith("http://"), "Necesita un servidor local.");
        const { origen, cortar } = await sitioConCorte(baseURL!);
        await page.goto(`${origen}/herramientas/impuestos`);
        await page.evaluate(async () => { await navigator.serviceWorker.ready; if (!navigator.serviceWorker.controller) await new Promise((r) => navigator.serviceWorker.addEventListener("controllerchange", r, { once: true })); });
        // Una segunda visita, ya con el service worker al mando, deja la copia.
        await page.reload({ waitUntil: "networkidle" });
        await expect.poll(() => page.evaluate(async (n) => (await (await caches.open(n)).keys()).map((k) => new URL(k.url).pathname), PAGINAS)).toContain("/herramientas/impuestos");
        cortar();
        await page.reload();
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        // Con sus scripts vivos, no una foto: calcula sin red.
        await page.getByRole("button", { name: "Quitar IVA" }).click();
        await page.getByLabel("Monto bruto (con IVA)").fill("119000");
        await expect(page.locator("main")).toContainText("100.000");
        await page.goto(`${origen}/sobre-mi`);
        await expect(page.getByRole("heading", { name: "Sin conexión" })).toBeVisible();
        await page.getByRole("heading", { name: "Lo que tienes guardado" }).waitFor();
        await page.locator('.guardadas a[href="/herramientas/impuestos"]').click();
        await expect(page).toHaveURL(/\/herramientas\/impuestos$/);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    });

    test("no guarda páginas privadas", async ({ page }) => {
        await page.goto("/");
        await page.evaluate(async () => { await navigator.serviceWorker.ready; });
        for (const ruta of ["/acceso", "/cotizacion", "/investigacion/senales", "/amigo-secreto"]) await page.goto(ruta).catch(() => undefined);
        await page.goto("/herramientas");
        const guardadas = await page.evaluate(async (n) => (await (await caches.open(n)).keys()).map((k) => new URL(k.url).pathname), PAGINAS);
        expect(guardadas.filter((r) => /^\/(admin|cotizacion|acceso|amigo-secreto|investigacion\/senales)/.test(r))).toEqual([]);
    });
});
