import { expect, test, type Page } from "@playwright/test";

/** /ia/tararea con un micrófono falso de Chromium: el ciclo de vida de la grabación. */
test.use({
    serviceWorkers: "block",
    launchOptions: { args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] },
    permissions: ["microphone"],
});

test.describe("/ia/tararea: micrófono", () => {
    /** Registra cada flujo del micrófono; el permiso tarda 400 ms en llegar, como cuando el navegador pregunta. */
    async function vigilarMicrofono(page: Page) {
        await page.addInitScript(() => {
            const md = navigator.mediaDevices;
            const original = md.getUserMedia.bind(md);
            const w = window as unknown as { __flujos: MediaStream[] };
            w.__flujos = [];
            md.getUserMedia = async (c) => {
                await new Promise((r) => setTimeout(r, 400));
                const s = await original(c);
                w.__flujos.push(s);
                return s;
            };
        });
    }
    const vivos = (page: Page) => page.evaluate(() =>
        (window as unknown as { __flujos: MediaStream[] }).__flujos.flatMap((s) => s.getTracks()).filter((t) => t.readyState === "live").length);

    test("dos toques seguidos piden el micrófono una vez, y Detener lo suelta", async ({ page }) => {
        await vigilarMicrofono(page);
        await page.goto("/ia/tararea");
        const boton = page.getByRole("button", { name: "Tararear con el micrófono" });
        await boton.click();
        await boton.click({ timeout: 300 }).catch(() => {});
        await page.getByRole("button", { name: "Detener y pasar a notas" }).click();
        await page.waitForTimeout(800);
        expect(await page.evaluate(() => (window as unknown as { __flujos: MediaStream[] }).__flujos.length)).toBe(1);
        await expect.poll(() => vivos(page)).toBe(0);
    });

    test("salir de la página mientras graba suelta el micrófono y no empieza a analizar", async ({ page }) => {
        await vigilarMicrofono(page);
        const worker: string[] = [];
        page.on("request", (r) => { if (r.url().includes("/ia/tararea.worker.js") || r.url().includes("/ia/tararea/")) worker.push(r.url()); });
        await page.goto("/ia/tararea");
        await page.getByRole("button", { name: "Tararear con el micrófono" }).click();
        await expect(page.getByRole("button", { name: "Detener y pasar a notas" })).toBeVisible();
        await page.waitForTimeout(1200);
        // «Todos los casos» navega dentro de la aplicación: el componente se desmonta sin recargar la página.
        await page.getByRole("link", { name: "Todos los casos" }).click();
        await expect(page).toHaveURL(/\/ia$/);
        await page.waitForTimeout(2500);
        expect(await vivos(page)).toBe(0);
        expect(worker).toEqual([]);
    });
});
