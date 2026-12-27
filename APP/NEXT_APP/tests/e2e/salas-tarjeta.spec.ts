import { expect, test, type Page } from "@playwright/test";
import { salas } from "./sala-de-prueba";

/**
 * La tarjeta de antes de empezar, con la sala llena y llegando desde /juegos (no recargando): los puestos y el botón
 * caben adentro en cualquier pantalla. El 26-12-2026 cuatro personas en un teléfono se salían por la derecha.
 */
const TAMANOS = [[1366, 768], [390, 844], [320, 640], [844, 390], [768, 1024]] as const;
const seSale = (page: Page) => page.locator(".pt-previa").evaluate((caja) => {
    const c = caja.getBoundingClientRect(), padre = caja.parentElement!.getBoundingClientRect(), s = getComputedStyle(caja), izq = c.left + parseFloat(s.paddingLeft) - 1, der = c.right - parseFloat(s.paddingRight) + 1, r: string[] = [];
    for (const e of caja.querySelectorAll("ul, li, b, p, button")) { const b = e.getBoundingClientRect(); if (b.width && (b.left < izq || b.right > der || b.top < c.top || b.bottom > c.bottom)) r.push(`${e.tagName} ${Math.round(b.left - izq)}/${Math.round(der - b.right)}`); }
    if (c.left < padre.left - 1 || c.right > padre.right + 1 || c.top < padre.top - 1 || c.bottom > padre.bottom + 1) r.push(`la tarjeta (${Math.round(c.width)}x${Math.round(c.height)}) no cabe en la cancha (${Math.round(padre.width)}x${Math.round(padre.height)})`);
    return r;
});

for (const { slug, cuantos } of [{ slug: "gato", cuantos: [2] }, { slug: "carioca", cuantos: [3, 4] }, { slug: "dudo", cuantos: [4, 5, 6] }, { slug: "pichanga", cuantos: [2] }, { slug: "guerra-de-agua", cuantos: [2, 6] }, { slug: "batalla-naval", cuantos: [2] }, { slug: "garabato", cuantos: [3, 8] }, { slug: "bachillerato", cuantos: [3, 8] }]) {
    test(`${slug}: con la sala llena, los puestos y el botón caben en la tarjeta`, async ({ browser }) => {
        test.setTimeout(90_000);
        const sentar = salas(slug), nueva = async (width: number, height: number) => { const c = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce", serviceWorkers: "block" }); await sentar(c); return c.newPage(); };
        const uno = await nueva(1366, 768);
        await uno.goto("/juegos");
        await uno.locator(`a.jg-tarjeta[href^="/juegos/${slug}"]`).first().click();
        await uno.waitForURL(new RegExp(`/juegos/${slug}`));
        await uno.locator(".pt-segmentos label", { hasText: "Por enlace" }).click();
        await uno.getByRole("button", { name: "Crear la sala aquí" }).click();
        const codigo = (await uno.locator(".pt-codigo output").textContent())!.replace(/\s/g, ""), otros: Page[] = [];
        for (const n of cuantos) {
            while (otros.length < n - 1) { const p = await nueva(360, 480); await p.goto(`/juegos/${slug}?sala=${codigo}`); await p.getByRole("button", { name: "Entrar a jugar" }).click(); otros.push(p); }
            await expect(uno.locator(".pt-sala .pt-puestos li:not([data-vacio]), .pt-panel .pt-puestos li:not([data-vacio])").nth(n - 1)).toBeAttached();
            for (const [width, height] of TAMANOS) {
                await uno.setViewportSize({ width, height });
                await expect(uno.locator(".pt-previa").getByRole("button", { name: "Empezar" })).toBeVisible();
                await expect.poll(() => seSale(uno), { message: `${n} personas a ${width}x${height}`, timeout: 3000 }).toEqual([]);
            }
            // El ícono y el texto van al medio del botón, no pegados a la izquierda.
            const corrido = await uno.locator(".pt-previa .boton.lleno").evaluate((b) => { const r = document.createRange(); r.selectNodeContents(b); const t = r.getBoundingClientRect(), c = b.getBoundingClientRect(); return Math.abs((t.left + t.right) / 2 - (c.left + c.right) / 2); });
            expect(corrido, "el texto del botón, al medio").toBeLessThan(2);
        }
        for (const p of [uno, ...otros]) await p.context().close();
    });
}
