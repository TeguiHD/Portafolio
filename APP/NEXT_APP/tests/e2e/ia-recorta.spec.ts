import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";

/** /ia/recorta: SlimSAM en un Worker. Con la foto de ejemplo (un bus en el desierto) se toca el bus y se baja recortado. */
test.use({ serviceWorkers: "block" });
const caja = (page: Page) => page.locator(".ia-recorta-caja"), asa = (page: Page) => page.locator(".ia-recorta-asa"), estado = (page: Page) => page.locator(".ia-recorta .ia-estado");

test.describe("/ia/recorta", () => {
    test("página del caso: créditos, cabeceras y nada que bajar al abrirla", async ({ page, request }) => {
        const pedidos: string[] = []; page.on("request", (r) => { const p = new URL(r.url()).pathname; if (/^\/ia\/(recorta\.worker|relieve|voz\/)/.test(p)) pedidos.push(p); });
        const cab = (await page.goto("/ia/recorta"))!.headers();
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://devnico.cl/ia/recorta"); await expect(page.locator("#creditos")).toContainText("SlimSAM"); await expect(page.getByRole("button", { name: "Elegir una foto" })).toBeVisible();
        await page.waitForTimeout(1200); expect(pedidos).toEqual([]); expect(cab["permissions-policy"]).toContain("camera=()"); expect(cab["content-security-policy"]).not.toContain("'wasm-unsafe-eval'");
        expect((await request.get("/ia/recorta.worker.js")).headers()["content-security-policy"]).toContain("script-src 'self' 'wasm-unsafe-eval' blob:;");
        const m = await request.get("/ia/relieve/slimsam-77-uniform-5850ab4/config.json"); expect(m.status()).toBe(200); expect(m.headers()["cache-control"]).toBe("public, max-age=31536000, immutable");
    });

    test("toca el bus: se despega, se mueve con el puntero y con las flechas, y se baja con fondo transparente", async ({ page }) => {
        test.setTimeout(200_000); const errores: string[] = [], fuera: string[] = []; page.on("pageerror", (e) => errores.push(e.message)); page.on("console", (m) => { if (m.type() === "error" && /Content Security Policy/i.test(m.text())) errores.push(m.text()); });
        await page.goto("/ia/recorta"); page.on("request", (r) => { if (/^https?:/.test(r.url()) && new URL(r.url()).host !== new URL(page.url()).host) fuera.push(r.url()); });
        await page.getByRole("button", { name: "Probar con una foto de ejemplo" }).click(); await expect(caja(page)).toHaveAttribute("data-listo", "true", { timeout: 150_000 }); await expect(estado(page)).toContainText("lo que quieras sacar");
        const c = (await caja(page).boundingBox())!; await caja(page).locator("canvas").click({ position: { x: c.width * 0.6, y: c.height * 0.72 } }); await expect(estado(page)).toContainText(/ocupa el \d+\s% de la foto/, { timeout: 30_000 });
        await expect(asa(page)).toBeVisible(); const antes = (await asa(page).boundingBox())!; expect(antes.width / c.width).toBeGreaterThan(0.2); expect(antes.width / c.width).toBeLessThan(0.95);
        // Arrastrar mueve el recorte; soltar lo deja ahí.
        await page.waitForTimeout(800); await page.mouse.move(antes.x + antes.width / 2, antes.y + antes.height / 2); await page.mouse.down(); await page.mouse.move(antes.x + antes.width / 2 + 60, antes.y + antes.height / 2 - 40, { steps: 6 }); await page.mouse.up();
        await expect(estado(page)).toContainText("Movido"); await expect.poll(async () => (await asa(page).boundingBox())!.x - antes.x, { timeout: 8000 }).toBeGreaterThan(45);
        await page.getByRole("button", { name: "A su lugar" }).click(); await expect.poll(async () => Math.abs((await asa(page).boundingBox())!.x - antes.x), { timeout: 8000 }).toBeLessThan(3);
        await page.getByRole("button", { name: "Mover a la derecha" }).click(); await expect.poll(async () => (await asa(page).boundingBox())!.x - antes.x, { timeout: 8000 }).toBeGreaterThan(c.width * 0.04);
        const d = page.waitForEvent("download"); await page.getByRole("button", { name: "Bajar el recorte (PNG)" }).click(); const f = await d; expect(f.suggestedFilename()).toBe("atacama-recorte.png");
        const { data, info } = await sharp((await f.path())!).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), alfa = (x: number, y: number) => data[(Math.round(y * (info.height - 1)) * info.width + Math.round(x * (info.width - 1))) * 4 + 3];
        // El centro es del bus y las esquinas quedan transparentes.
        expect(alfa(0.5, 0.5)).toBeGreaterThan(240); expect(Math.min(alfa(0, 0), alfa(1, 0))).toBeLessThan(15); expect(errores).toEqual([]); expect(fuera).toEqual([]);
    });
});
