import { expect, test, type Page } from "@playwright/test";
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

/** Un WAV mono de 8 bits a 8 kHz con un tono suave, de la duración pedida (para archivos largos sin pesar mucho). */
function wavLargo(segundos: number) {
    const hz = 8000, n = hz * segundos, b = Buffer.alloc(44 + n);
    b.write("RIFF", 0); b.writeUInt32LE(36 + n, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
    b.writeUInt32LE(hz, 24); b.writeUInt32LE(hz, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write("data", 36); b.writeUInt32LE(n, 40);
    for (let i = 0; i < n; i++) b[44 + i] = 128 + Math.round(40 * Math.sin((2 * Math.PI * 220 * i) / hz));
    return b;
}

/** Lo que hizo la voz (el <audio>): sonó, terminó, falló o se negó a partir, y hasta qué segundo llegó. */
const espiarVoz = (page: Page) => page.addInitScript(() => {
    const w = window as unknown as { __voz: string[]; __vozHasta: number };
    w.__voz = []; w.__vozHasta = 0;
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
        for (const ev of ["playing", "ended", "error"]) this.addEventListener(ev, () => w.__voz.push(ev));
        this.addEventListener("timeupdate", () => { w.__vozHasta = Math.max(w.__vozHasta, this.currentTime); });
        return play.call(this).catch((e: unknown) => { w.__voz.push("rechazo"); throw e; });
    };
});
const voz = (page: Page) => page.evaluate(() => { const w = window as unknown as { __voz: string[]; __vozHasta: number }; return { eventos: w.__voz, hasta: w.__vozHasta }; });

test.describe("/ia/tararea: casos límite", () => {
    test("escuchar tu voz hasta el final devuelve los controles", async ({ page }) => {
        test.setTimeout(120_000);
        await espiarVoz(page);
        await page.goto("/ia/tararea");
        await page.locator('input[type="file"]').setInputFiles({ name: "estrellita.wav", mimeType: "audio/wav", buffer: tarareo() });
        await expect(page.locator(".ia-lista-notas")).toBeVisible({ timeout: 90_000 });
        await page.getByRole("button", { name: "Escuchar tu voz" }).click();
        await expect(page.getByRole("button", { name: "Detener" })).toBeVisible();
        // «Estrellita» dura unos 7 s: al terminar la voz vuelven los botones.
        await expect(page.getByRole("button", { name: "Escuchar las notas" })).toBeVisible({ timeout: 15_000 });
        await expect(page.getByRole("button", { name: "Escuchar tu voz" })).toBeEnabled();
        // Volvieron porque la voz sonó entera, no porque falló.
        const v = await voz(page);
        expect(v.eventos).toEqual(expect.arrayContaining(["playing", "ended"]));
        expect(v.eventos).not.toContain("error");
        expect(v.eventos).not.toContain("rechazo");
    });

    for (const [boton, espera] of [["Escuchar las notas", 15_000], ["Las dos juntas", 15_000]] as const) {
        test(`«${boton}» hasta el final devuelve los controles y el cabezal llega al final`, async ({ page }) => {
            test.setTimeout(120_000);
            await espiarVoz(page);
            await page.goto("/ia/tararea");
            await page.locator('input[type="file"]').setInputFiles({ name: "estrellita.wav", mimeType: "audio/wav", buffer: tarareo() });
            await expect(page.locator(".ia-lista-notas")).toBeVisible({ timeout: 90_000 });
            const avance = () => page.locator(".ia-rollo-pista").evaluate((e) => Number(getComputedStyle(e).getPropertyValue("--avance") || 0));
            let maximo = 0;
            await page.getByRole("button", { name: boton }).click();
            await expect(page.getByRole("button", { name: "Detener" })).toBeVisible();
            await expect.poll(async () => { maximo = Math.max(maximo, await avance()); return page.getByRole("button", { name: "Detener" }).count(); }, { timeout: espera, intervals: [200] }).toBe(0);
            expect(maximo).toBeGreaterThan(0.9);
            // Juntas, la voz también sonó (casi) hasta el final; solo las notas, no hay voz.
            const v = await voz(page);
            if (boton === "Las dos juntas") {
                expect(v.eventos).toContain("playing");
                expect(v.eventos).not.toContain("rechazo");
                expect(v.eventos).not.toContain("error");
                expect(v.hasta).toBeGreaterThan(5);
            } else expect(v.eventos).toEqual([]);
            await expect(page.getByRole("button", { name: "Escuchar tu voz" })).toBeEnabled();
            await expect(page.getByRole("button", { name: "Las dos juntas" })).toBeEnabled();
        });
    }

    test("un audio de más de 10 minutos se rechaza antes de decodificarlo entero", async ({ page }) => {
        await page.goto("/ia/tararea");
        await page.locator('input[type="file"]').setInputFiles({ name: "largo.wav", mimeType: "audio/wav", buffer: wavLargo(11 * 60) });
        await expect(page.locator(".ia-error")).toContainText("más de 10 minutos", { timeout: 20_000 });
        await expect(page.getByRole("button", { name: "Elegir un audio" })).toBeEnabled();
    });
});
