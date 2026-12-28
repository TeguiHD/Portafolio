import { expect, test, type CDPSession } from "@playwright/test";

/**
 * Irse de un juego que está a toda la ventana, sin achicarlo, no deja nada vivo: ni el vigía del gesto de volver (que se
 * comería el próximo «volver» del teléfono) ni la escena 3D con su contexto gráfico (el navegador solo admite unos 16).
 */
const JUEGOS = [{ slug: "pool", escena: true }, { slug: "rayuela", escena: true }, { slug: "dudo", escena: true }, { slug: "gato", escena: false }];

/** Contextos gráficos vivos después de recoger la basura. Suelta lo que pide: si no, la propia cuenta los retiene. */
async function contextos(c: CDPSession) {
    await c.send("HeapProfiler.collectGarbage");
    const { result } = await c.send("Runtime.evaluate", { expression: "WebGL2RenderingContext.prototype", objectGroup: "cuenta" });
    const { objects } = await c.send("Runtime.queryObjects", { prototypeObjectId: result.objectId!, objectGroup: "cuenta" });
    const { result: n } = await c.send("Runtime.callFunctionOn", { objectId: objects.objectId!, functionDeclaration: "function () { return this.length }", returnByValue: true });
    await c.send("Runtime.releaseObjectGroup", { objectGroup: "cuenta" });
    return n.value as number;
}

for (const { slug, escena } of JUEGOS) test(`${slug}: al irse a otra página en plena partida no queda nada vivo`, async ({ page, context, browserName }) => {
    test.skip(browserName !== "chromium", "CloseWatcher y la cuenta de contextos son de Chrome");
    await page.addInitScript(() => {
        const vivos = new Set<object>(), Base = (window as unknown as { CloseWatcher: new () => EventTarget & { destroy(): void } }).CloseWatcher;
        class Contado extends Base {
            constructor() { super(); vivos.add(this); this.addEventListener("close", () => vivos.delete(this)); }
            destroy() { super.destroy(); vivos.delete(this); }
        }
        Object.assign(window, { CloseWatcher: Contado, vigiasVivos: () => vivos.size });
    });
    const vigias = () => page.evaluate(() => (window as unknown as { vigiasVivos: () => number }).vigiasVivos()), c = await context.newCDPSession(page);
    await page.goto("/juegos");
    for (let vuelta = 0; vuelta < 2; vuelta++) {
        await page.locator(`a.jg-tarjeta[href="/juegos/${slug}#jugar"]`).click(); await page.waitForURL(`**/juegos/${slug}*`);
        if (escena) { await expect(page.locator("main canvas").first()).toBeVisible(); const b = page.getByRole("button", { name: /^(Empezar|Jugar)/ }).first(); await expect(b).toBeEnabled(); await b.click(); expect(await contextos(c)).toBeGreaterThan(0); }
        await expect(page.locator("[data-llena]:popover-open")).toHaveCount(1); expect(await vigias()).toBe(1);
        await page.goBack(); await page.waitForURL("**/juegos"); await expect(page.locator("[data-llena]")).toHaveCount(0);
        expect(await vigias()).toBe(0);
        if (escena) await expect.poll(() => contextos(c), { timeout: 6000 }).toBe(0);
    }
});
