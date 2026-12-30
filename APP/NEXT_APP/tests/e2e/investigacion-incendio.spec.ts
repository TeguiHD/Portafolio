import { expect, test, type Page } from "@playwright/test";
import { LINEAS } from "../../src/lib/investigacion";

/** /investigacion/incendio: se elige un incendio y una hora, y se ve qué estaba marcado y qué se quemó. */
const RUTA = "/investigacion/incendio", elige = (page: Page, n: string | RegExp) => page.locator(".fg").getByRole("radio", { name: n }).check(), cifras = (page: Page) => page.locator(".fg-tabla b").allTextContents().then((l) => l.slice(0, 4).map((t) => t.replace(/\u00a0/g, " ")));

test("cambiar de incendio, de hora y de forma de marcar cambia la lámina y las cifras", async ({ page }) => {
    await page.goto(RUTA);
    await expect(page.locator(".fg-cuando")).toContainText("2 de febrero de 2023, 16:00 horas"); expect(await cifras(page)).toEqual(["68 %", "58 %", "60 %", "63 %"]);
    const marca = page.locator(".fg-mapa .fg-marca"), antes = await marca.getAttribute("d");
    await elige(page, /^Igual hacia todos lados/); expect(await marca.getAttribute("d")).not.toBe(antes); expect(await cifras(page), "las cifras de los dos quedan a la vista").toEqual(["68 %", "58 %", "60 %", "63 %"]);
    await elige(page, "Viña del Mar, 2024"); await expect(page.locator(".fg-cuando")).toContainText("hacia el noreste"); expect(await cifras(page)).toEqual(["59 %", "50 %", "39 %", "66 %"]); await expect(page.locator(".fg-lugar", { hasText: "Quilpué" })).toBeVisible();
    await elige(page, "La peor"); expect(await cifras(page), "sin nada marcado no se inventa un porcentaje").toEqual(["0 %", "nada marcado", "0 %", "nada marcado"]);
});
test("mover el viento cambia lo marcado y sus cifras, y cambiar de incendio vuelve al viento de ese día", async ({ page }) => {
    await page.goto(RUTA); const mio = page.locator(".fg-tabla label").nth(2), marca = page.locator(".fg-mapa .fg-marca"), fuerza = page.getByRole("slider", { name: /Fuerza/ }), antes = await mio.innerText(); await expect(fuerza).toHaveValue("20");
    await fuerza.fill("45"); await expect(page.getByRole("radio", { name: /^Con tu viento/ })).toBeChecked(); await expect(mio).not.toHaveText(antes); const d = await marca.getAttribute("d");
    const punta = page.locator(".fg-punta"); await page.locator(".fg-mapa").evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" })); const c = (await punta.boundingBox())!, m = (await page.locator(".fg-mapa").boundingBox())!; await page.mouse.move(c.x + 22, c.y + 22); await page.mouse.down(); await page.mouse.move(m.x + m.width / 2, m.y + m.height * 0.8, { steps: 4 }); await page.mouse.up();
    await expect(page.locator(".fg-viento b").nth(1)).toHaveText("el sur"); expect(await marca.getAttribute("d")).not.toBe(d); await elige(page, "Penco, 2026"); await expect(fuerza).toHaveValue("9");
});
test("se maneja con el teclado", async ({ page }) => {
    await page.goto(RUTA); await page.getByRole("radio", { name: "Tomé, 2023" }).focus(); await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("radio", { name: "Viña del Mar, 2024" })).toBeChecked(); await expect(page.locator(".fg-cuando")).toContainText("2024");
});
test("nada se mueve al elegir, nada se corta y nada se desborda", async ({ page }) => {
    for (const ancho of [320, 360, 390, 768, 1280]) {
        await page.setViewportSize({ width: ancho, height: 900 }); await page.goto(RUTA); await page.evaluate(() => document.fonts.ready);
        const alto = () => page.locator(".fg").evaluate((e) => Math.round(e.getBoundingClientRect().height)), primero = await alto();
        for (const n of ["Santa Juana, 2023", "Tomé, 2023", "Viña del Mar, 2024", "Penco, 2026"]) for (const h of ["Una típica", "La peor"]) {
            await elige(page, n); await elige(page, h); expect(await alto(), `${ancho} px, ${n}, ${h}`).toBe(primero);
            const malos = await page.locator(".fg-mapa").evaluate((m) => { const c = m.getBoundingClientRect(), l = [...m.querySelectorAll<HTMLElement>("span")].filter((s) => s.offsetWidth).map((s) => ({ n: s.textContent!, r: s.getBoundingClientRect() })); return [...l.filter(({ r }) => r.left < c.left || r.right > c.right || r.top < c.top || r.bottom > c.bottom).map((x) => `${x.n} se sale`), ...l.flatMap((a, i) => l.slice(i + 1).filter((b) => a.r.left < b.r.right && b.r.left < a.r.right && a.r.top + 2 < b.r.bottom && b.r.top + 2 < a.r.bottom).map((b) => `${a.n} tapa a ${b.n}`))]; });
            expect(malos, `${ancho} px, ${n}, ${h}`).toEqual([]);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${ancho} px`).toBeLessThanOrEqual(0);
    }
});
test("dice arriba que no alcanza, y a quién llamar", async ({ page }) => {
    await page.goto(RUTA); await expect(page.locator("#resultado")).toContainText("No alcanza para avisarle a nadie"); await expect(page.locator("#limites")).toContainText("130 de CONAF"); await expect(page.locator("#resultado").getByRole("link", { name: "el mapa en vivo" })).toHaveAttribute("href", "/mapa");
});
test("en cada estudio, cómo se mide y los estudios de otros van plegados, se abren con el teclado y siguen en la página para quien busca", async ({ page }) => {
    test.setTimeout(90_000);
    for (const l of LINEAS.filter((x) => x.ruta !== "/investigacion/hmi/planta" && x.ruta !== "/investigacion/lecturas")) {
        await page.goto(l.ruta, { waitUntil: "domcontentloaded" }); const filas = page.locator("details.inv-pliega"); expect(await filas.count(), l.ruta).toBeGreaterThan(0);
        for (const f of await filas.all()) { expect(await f.evaluate((d) => (d as HTMLDetailsElement).open), l.ruta).toBe(false); expect(await f.locator("summary :is(h1, h2, h3)").count(), "un título dentro de la fila se pierde para algunos lectores de pantalla").toBe(0); expect((await f.textContent())!.split(/\s+/).length, `${l.ruta}: el texto sigue en el HTML`).toBeGreaterThan(25); }
        await expect(page.locator("#limites, #fuentes").first(), l.ruta).toBeAttached();
    }
    await page.goto(RUTA); const uno = page.locator("details.inv-pliega").first(); await uno.locator("summary").focus(); await page.keyboard.press("Enter"); await expect(uno.locator("li").first()).toBeVisible();
});
