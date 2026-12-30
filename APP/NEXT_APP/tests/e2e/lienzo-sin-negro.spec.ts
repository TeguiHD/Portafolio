import { expect, test, type Page } from "@playwright/test";

/**
 * Cambiar el tamaño de un lienzo lo borra, y uno opaco queda negro. En los juegos 3D el tamaño cambia al bajar la nitidez en un equipo lento y al
 * cambiar la ventana: si después no se dibuja en la misma vuelta, la mesa entera parpadea en negro. Aquí el equipo es lento a propósito.
 */
interface Cuenta { cambios: number; negros: number }
const JUEGOS: { ruta: string; mover: (p: Page) => Promise<void> }[] = [
    { ruta: "taca-taca", mover: async () => {} },
    { ruta: "pool", mover: async (p) => { for (let i = 0; i < 9; i++) await p.keyboard.press("ArrowUp"); await p.keyboard.press("Space"); } },
    { ruta: "rayuela", mover: async () => {} },
    { ruta: "dudo", mover: async () => {} },
];
for (const { ruta, mover } of JUEGOS) test(`${ruta}: al cambiar de tamaño, el lienzo nunca se muestra borrado`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.addInitScript({ content: `(() => {
        const cuenta = window.lienzos = { cambios: 0, negros: 0 }, usados = new WeakSet(), borrados = new WeakSet();
        for (const n of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"]) { const f = WebGL2RenderingContext.prototype[n]; WebGL2RenderingContext.prototype[n] = function (...a) { if (!this.getParameter(this.FRAMEBUFFER_BINDING)) { usados.add(this.canvas); borrados.delete(this.canvas); } return f.apply(this, a); }; }
        const d = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, "width");
        Object.defineProperty(HTMLCanvasElement.prototype, "width", { ...d, set(v) { d.set.call(this, v); if (!usados.has(this)) return; cuenta.cambios++; borrados.add(this); queueMicrotask(() => { if (borrados.has(this)) { cuenta.negros++; borrados.delete(this); } }); } });
        const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => setTimeout(() => raf(f), 45); window.cancelAnimationFrame = (n) => clearTimeout(n);
    })()` });
    await page.goto(`/juegos/${ruta}`);
    await page.getByRole("button", { name: "Empezar", exact: true }).first().click();
    const cuenta = () => page.evaluate(() => (window as unknown as { lienzos: Cuenta }).lienzos);
    await expect(page.locator("html")).not.toHaveAttribute("data-crece");
    await mover(page);
    const antes = (await cuenta()).cambios;
    await expect.poll(async () => (await cuenta()).cambios, { timeout: 45_000 }).toBeGreaterThan(antes);
    await page.setViewportSize({ width: 1000, height: 700 }); await page.waitForTimeout(900);
    expect((await cuenta()).negros).toBe(0);
});
