import { expect, test } from "@playwright/test";
import { tarareo } from "./tararea-utils";

/**
 * /ia/tararea: un tarareo pasa a notas con basic-pitch en un Worker. Se prueba con «Estrellita» sintetizada
 * (tests/e2e/tararea-utils.ts): Do Do Sol Sol La La Sol, Fa Fa Mi Mi Re Re Do.
 */
test.use({ serviceWorkers: "block" });

test.describe("/ia/tararea", () => {
    test("página del caso: créditos y permisos; no baja nada al abrirla", async ({ page, request }) => {
        const pedidos: string[] = [];
        page.on("request", (r) => { const p = new URL(r.url()).pathname; if (/^\/ia\/tararea[/.]/.test(p)) pedidos.push(p); });
        const r = await page.goto("/ia/tararea");
        expect(r?.status()).toBe(200);
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://devnico.cl/ia/tararea");
        await expect(page.locator("#creditos")).toContainText("Basic Pitch");
        await expect(page.getByRole("button", { name: "Tararear con el micrófono" })).toBeVisible();
        await page.waitForTimeout(1500);
        expect(pedidos).toEqual([]);
        // Micrófono solo aquí; el Worker con la CSP de los de IA; el modelo con caché de un año.
        const cab = r!.headers();
        expect(cab["permissions-policy"]).toContain("microphone=(self)");
        expect(cab["permissions-policy"]).toContain("camera=()");
        expect(cab["content-security-policy"]).not.toContain("'wasm-unsafe-eval'");
        const w = await request.get("/ia/tararea.worker.js");
        expect(w.headers()["content-security-policy"]).toContain("script-src 'self' 'wasm-unsafe-eval' blob:;");
        for (const ruta of ["/ia/tararea/basic-pitch-0.4.0/nmp.onnx", "/ia/tararea/ort-1.31.0-dev.20260914/ort.wasm.min.mjs"]) {
            const m = await request.get(ruta);
            expect(m.status(), ruta).toBe(200);
            expect(m.headers()["cache-control"], ruta).toBe("public, max-age=31536000, immutable");
        }
    });

    test("pasa «Estrellita» a sus 14 notas, en Do mayor, y baja un MIDI válido", async ({ page }) => {
        test.setTimeout(120_000);
        const fuera: string[] = [];
        page.on("request", (r) => { if (!r.url().startsWith(new URL(page.url() || "http://x").origin) && !/^(data|blob):/.test(r.url())) fuera.push(r.url()); });
        const errores: string[] = [];
        page.on("console", (m) => { if (m.type() === "error") errores.push(m.text()); });
        await page.goto("/ia/tararea");
        fuera.length = 0;
        await page.locator('input[type="file"]').setInputFiles({ name: "estrellita.wav", mimeType: "audio/wav", buffer: tarareo() });
        await expect(page.locator(".ia-lista-notas")).toBeVisible({ timeout: 90_000 });
        await expect(page.locator(".ia-lista-notas")).toHaveText("Do4 Do4 Sol4 Sol4 La4 La4 Sol4 Fa4 Fa4 Mi4 Mi4 Re4 Re4 Do4");
        await expect(page.locator(".ia-nota-rollo")).toHaveCount(14);
        await expect(page.locator(".ia-metricas")).toContainText("Do mayor");
        await expect(page.locator(".ia-metricas")).toContainText("Do4 a La4");
        const descarga = page.waitForEvent("download");
        await page.getByRole("button", { name: "Bajar MIDI" }).click();
        const d = await descarga;
        expect(d.suggestedFilename()).toBe("estrellita.mid");
        const { readFile } = await import("node:fs/promises");
        const b = await readFile((await d.path())!);
        expect(b.subarray(0, 4).toString("latin1")).toBe("MThd");
        expect(b.subarray(14, 18).toString("latin1")).toBe("MTrk");
        // Escuchar: el cabezal avanza y se puede detener.
        await page.getByRole("button", { name: "Escuchar las notas" }).click();
        await expect(page.getByRole("button", { name: "Detener" })).toBeVisible();
        await expect.poll(async () => Number(await page.locator(".ia-rollo-pista").evaluate((e) => getComputedStyle(e).getPropertyValue("--avance")))).toBeGreaterThan(0);
        await page.getByRole("button", { name: "Detener" }).click();
        await expect(page.getByRole("button", { name: "Escuchar las notas" })).toBeVisible();
        expect(fuera).toEqual([]);
        expect(errores.filter((e) => /Content Security Policy|CSP/i.test(e))).toEqual([]);
    });

    test("un audio en silencio lo dice, sin inventar notas", async ({ page }) => {
        await page.goto("/ia/tararea");
        const silencio = tarareo({ notas: [], duraciones: [] });
        await page.locator('input[type="file"]').setInputFiles({ name: "nada.wav", mimeType: "audio/wav", buffer: silencio });
        await expect(page.locator(".ia-error")).toContainText(/No se oye nada|No se encontró una melodía/);
        await expect(page.locator(".ia-nota-rollo")).toHaveCount(0);
    });

    for (const ancho of [360, 1280]) {
        test(`nada se desborda a ${ancho} px, tampoco con el resultado`, async ({ page }) => {
            test.setTimeout(120_000);
            await page.setViewportSize({ width: ancho, height: 800 });
            await page.goto("/ia/tararea");
            await page.locator('input[type="file"]').setInputFiles({ name: "estrellita.wav", mimeType: "audio/wav", buffer: tarareo() });
            await expect(page.locator(".ia-rollo")).toBeVisible({ timeout: 90_000 });
            expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        });
    }
});
