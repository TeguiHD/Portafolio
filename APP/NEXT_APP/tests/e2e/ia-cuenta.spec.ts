import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

/** /ia/cuenta: el detector en un Worker, la línea que se mueve y lo que cruza. La cuenta en sí se prueba en ia-cuenta-logica. */
test.use({ serviceWorkers: "block", launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] } });

test.describe("/ia/cuenta", () => {
    test("la página: créditos, permisos y nada que bajar al abrirla", async ({ page, request }) => {
        const pedidos: string[] = []; page.on("request", (r) => { const p = new URL(r.url()).pathname; if (/^\/ia\/(cuenta[.-](worker|ejemplo\.mp4)|lapiz)/.test(p)) pedidos.push(p); });
        const cab = (await page.goto("/ia/cuenta"))!.headers(); await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://devnico.cl/ia/cuenta"); await expect(page.locator("#creditos")).toContainText("Kathinka Engels"); await expect(page.locator(".cu-mesa")).toBeHidden();
        await page.waitForTimeout(1000); expect(pedidos).toEqual([]); expect(cab["permissions-policy"]).toContain("camera=(self)"); expect(cab["permissions-policy"]).toContain("microphone=()"); expect(cab["content-security-policy"]).not.toContain("'wasm-unsafe-eval'");
        expect((await request.get("/ia/cuenta.worker.js")).headers()["content-security-policy"]).toContain("default-src 'none'");
        for (const a of ["efficientdet_lite0-int8-1.tflite", "mediapipe-0.10.35/vision_bundle.mjs", "mediapipe-0.10.35/vision_wasm_module_internal.wasm"]) { const m = await request.head(`/ia/lapiz/${a}`); expect(m.status(), a).toBe(200); expect(m.headers()["cache-control"]).toBe("public, max-age=31536000, immutable"); }
    });

    test("cuenta la autopista entera, en los dos sentidos, y baja cada cruce", async ({ page }) => {
        test.setTimeout(240_000); const errores: string[] = [], fuera: string[] = []; page.on("pageerror", (e) => errores.push(e.message)); page.on("console", (m) => { if (m.type() === "error" && !m.text().startsWith("INFO:")) errores.push(m.text()); });
        await page.goto("/ia/cuenta"); page.on("request", (r) => { if (/^https?:/.test(r.url()) && new URL(r.url()).host !== new URL(page.url()).host) fuera.push(r.url()); });
        await page.getByRole("button", { name: "Probar con una autopista" }).click(); const caso = page.locator(".ia-cuenta"); await expect(caso).toHaveAttribute("data-estado", "contando", { timeout: 60_000 }); await expect(caso).toHaveAttribute("data-estado", "fin", { timeout: 150_000 });
        const [bajan, suben] = (await page.locator(".cu-total b").allTextContents()).map(Number); expect(bajan).toBeGreaterThanOrEqual(13); expect(bajan).toBeLessThanOrEqual(17); expect(suben).toBeGreaterThanOrEqual(8); expect(suben).toBeLessThanOrEqual(12);
        await expect(page.locator(".cu-total span")).toHaveText(["Hacia abajo", "Hacia arriba"]); await expect(page.locator(".cu-barras li")).toHaveCount(5); await expect(page.locator(".cu-vista")).toContainText("A mano se cuentan 27"); await expect(page.locator(".ia-cuenta [role=status]")).toHaveText(`Terminó el video. Hacia abajo: ${bajan}. Hacia arriba: ${suben}.`);
        // Como puerta, los sentidos cambian de nombre y se sabe cuántos quedan adentro.
        await page.getByRole("radio", { name: "Una puerta" }).check(); await expect(page.locator(".cu-total span")).toHaveText(["Entran", "Salen"]); await expect(page.locator(".cu-adentro")).toContainText(String(bajan! - suben!)); await page.getByRole("button", { name: "Entran por el otro lado" }).click(); await expect(page.locator(".cu-total span")).toHaveText(["Salen", "Entran"]);
        const d = page.waitForEvent("download"); await page.getByRole("button", { name: "Bajar cada cruce en CSV" }).click(); const f = await d; expect(f.suggestedFilename()).toBe("conteo.csv"); const filas = readFileSync((await f.path())!, "utf8").trimEnd().split("\r\n"); expect(filas).toHaveLength(bajan! + suben! + 1); expect(filas[1]).toMatch(/^00:00:\d\d;Vehículo;(Entran|Salen)$/);
        await page.getByRole("button", { name: "Contar de nuevo" }).click(); await expect(caso).toHaveAttribute("data-estado", "contando"); await expect(caso).toHaveAttribute("data-cruces", /^[0-2]$/); expect(errores).toEqual([]); expect(fuera).toEqual([]);
    });

    test("la línea se mueve arrastrando y con las flechas, y con ella cambian los sentidos", async ({ page }) => {
        test.setTimeout(90_000); await page.goto("/ia/cuenta"); await page.getByRole("button", { name: "Probar con una autopista" }).click(); await expect(page.locator(".ia-cuenta")).toHaveAttribute("data-estado", "contando", { timeout: 60_000 }); await page.locator(".cu-vista").getByRole("button", { name: "Pausar" }).click(); await expect(page.locator(".ia-cuenta")).toHaveAttribute("data-estado", "pausa");
        const primera = page.getByRole("button", { name: /Primera punta/ }), linea = page.locator(".cu-escena line"), x1 = async () => Number(await linea.getAttribute("x1")), e = (await page.locator(".cu-escena").boundingBox())!;
        await primera.focus(); await page.keyboard.press("ArrowRight"); expect(await x1()).toBeCloseTo(0.04, 5); await page.keyboard.press("Shift+ArrowRight"); expect(await x1()).toBeCloseTo(0.09, 5);
        const b = (await primera.boundingBox())!; await page.mouse.move(b.x + 22, b.y + 22); await page.mouse.down(); await page.mouse.move(e.x + e.width * 0.92, e.y + 8, { steps: 6 }); await page.mouse.up(); expect(await x1()).toBeCloseTo(0.92, 1); await expect(page.locator(".cu-total span").first()).toHaveText(/derecha|izquierda/);
        // Por más que se arrastre afuera, la punta no se pierde.
        await page.mouse.down(); await page.mouse.move(2, 2, { steps: 4 }); await page.mouse.up(); expect(await x1()).toBeGreaterThanOrEqual(0);
    });

    test("con la cámara parte y se suelta al cambiar de fuente; un archivo que no es video lo dice", async ({ page }) => {
        test.setTimeout(90_000); await page.goto("/ia/cuenta"); await page.getByRole("button", { name: "Usar la cámara" }).click(); const caso = page.locator(".ia-cuenta"); await expect(caso).toHaveAttribute("data-estado", "contando", { timeout: 60_000 }); await expect(page.locator(".cu-vista")).toContainText("tapada, no cuenta");
        await expect(page.locator(".cu-mas dd").first()).not.toHaveText("0:00", { timeout: 20_000 }); const viva = () => page.evaluate(() => { const s = document.querySelector<HTMLVideoElement>(".cu-escena video")!.srcObject as MediaStream | null; return s ? s.getTracks().some((t) => t.readyState === "live") : false; }); expect(await viva()).toBe(true);
        await page.locator('.ia-cuenta input[type="file"]').setInputFiles({ name: "nota.mp4", mimeType: "video/mp4", buffer: Buffer.from("esto no es un video") }); await expect(page.locator(".ia-cuenta .ia-error")).toContainText("no puede abrir ese video"); expect(await viva()).toBe(false); await expect(page.locator(".cu-mesa")).toBeHidden();
    });

    test("en un teléfono y en un reloj cabe entera", async ({ page }) => {
        test.setTimeout(120_000); await page.setViewportSize({ width: 360, height: 740 }); await page.goto("/ia/cuenta"); await page.getByRole("button", { name: "Probar con una autopista" }).click(); await expect(page.locator(".ia-cuenta")).toHaveAttribute("data-cruces", /[1-9]/, { timeout: 90_000 });
        for (const w of [360, 230]) { await page.setViewportSize({ width: w, height: 740 }); await page.waitForTimeout(300); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), String(w)).toBeLessThanOrEqual(0); for (const p of await page.locator(".cu-punta").all()) { const b = (await p.boundingBox())!; expect(b.width).toBe(44); expect(b.x + 22).toBeGreaterThan(0); expect(b.x + 22).toBeLessThan(w); } }
    });
});
