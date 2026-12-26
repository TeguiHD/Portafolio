import { expect, test, type Page } from "@playwright/test";
import { fechaChile } from "../../src/modules/juegos/comun/fecha";
import { delDia, escrita, RESPUESTAS, significa } from "../../src/modules/juegos/palabra/motor";

/** Cinco letras en la página. Las reglas y las listas se prueban en palabra-logica.spec.ts. */
const abrir = async (page: Page) => { await page.goto("/juegos/cinco-letras"); await expect(page.getByRole("button", { name: "Probar", exact: true })).toBeEnabled(); };
const fila = (page: Page, n: number) => page.getByRole("list", { name: "Tus intentos" }).getByRole("listitem").nth(n - 1);
/** Con el teclado del equipo. Playwright no sabe apretar la ñ: se manda el mismo evento que da un teclado en español. */
const escribir = async (page: Page, palabra: string) => { for (const l of palabra) if (l === "ñ") await page.evaluate(() => document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "ñ", bubbles: true }))); else await page.keyboard.press(l); await page.keyboard.press("Enter"); };
const otras = (meta: string, n: number) => RESPUESTAS.filter((p) => p !== meta).slice(0, n);
const guardada = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("juegos:cinco-letras:partida")!) as { suelta: { meta: string } });

test("la del día: se encuentra, cuenta la racha, sigue ahí al recargar y enciende su reto", async ({ page }) => {
    const errores: string[] = []; page.on("pageerror", (e) => errores.push(e.message)); const meta = delDia(fechaChile()), [mala] = otras(meta, 1);
    await abrir(page); await escribir(page, mala!); await expect(fila(page, 1)).toHaveAttribute("aria-label", /^Intento 1: /); await expect(page.locator(".pt-estado")).toHaveText("Intento 2 de 6");
    await escribir(page, meta); await expect(page.locator(".pt-estado")).toHaveText("La encontraste", { timeout: 8000 }); await expect(fila(page, 2).locator('[data-m="2"]')).toHaveCount(5);
    await expect(page.locator(".pt-marcador")).toContainText("Racha1"); await expect(page.getByRole("button", { name: "Probar", exact: true })).toBeDisabled();
    await page.keyboard.press("Escape"); await page.reload(); await expect(page.locator(".pt-estado")).toHaveText("La encontraste"); await expect(page.locator(".pt-marcador")).toContainText("Racha1");
    await page.goto("/juegos"); const reto = page.locator(".rt li", { hasText: "Cinco letras" }); await expect(reto).toHaveAttribute("data-hecho", ""); await expect(reto).toContainText("En 2 intentos"); expect(errores).toEqual([]);
});

test("avisa lo que falta sin gastar intentos, y las teclas de la pantalla no repiten la letra al apretar Enter", async ({ page }) => {
    await abrir(page); const aviso = page.locator(".cq-aviso"); await page.keyboard.press("Enter"); await expect(aviso).toHaveText("Escribe una palabra de cinco letras.");
    for (const l of "casa") await page.getByRole("button", { name: l, exact: true }).click(); await page.keyboard.press("Enter"); await expect(aviso).toHaveText("Falta una letra."); await expect(fila(page, 1)).toHaveAttribute("aria-label", "Intento 1: casa");
    await page.getByRole("button", { name: "Borrar una letra" }).click(); await page.keyboard.press("Backspace"); await page.keyboard.type("xxx"); await page.keyboard.press("Enter"); await expect(aviso).toHaveText("«caxxx» no está en el diccionario."); await expect(fila(page, 1)).toHaveAttribute("aria-label", "Intento 1: caxxx");
});

test("una chilena que no sale: se dice cuál era y qué significa, y se puede seguir con otra", async ({ page }) => {
    await abrir(page); await page.locator(".pt-segmentos label", { hasText: "Chilenas" }).click(); const { meta } = (await guardada(page)).suelta;
    await page.getByRole("button", { name: "Ver una letra" }).click(); await expect(page.getByRole("button", { name: "Pista usada" })).toBeDisabled(); await expect(fila(page, 1).locator("[data-pista]")).toHaveCount(1);
    for (const [i, p] of otras(meta, 6).entries()) { await escribir(page, p); await expect(fila(page, i + 1)).toHaveAttribute("aria-label", new RegExp(`^Intento ${i + 1}: ${p[0]}`, "i")); if (i === 2) await expect(page.locator(".cq-que")).toHaveText(significa(meta)!); }
    await expect(page.locator(".pt-estado")).toHaveText(`Era ${escrita(meta)}`, { timeout: 8000 }); await expect(page.locator(".cq-fin")).toContainText(significa(meta)!);
    await page.getByRole("button", { name: "Otra palabra" }).click(); await expect(fila(page, 1)).toHaveAttribute("aria-label", "Intento 1: vacío"); expect((await guardada(page)).suelta.meta).not.toBe(meta);
});

test("en un teléfono angosto caben las filas y el teclado, sin desplazar", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 }); await abrir(page); await page.getByRole("button", { name: "Pantalla completa" }).click(); await expect(page.locator("[data-llena]:popover-open")).toHaveCount(1); await expect(page.locator("html[data-crece]")).toHaveCount(0);
    const m = await page.evaluate(() => { const r = document.querySelector(".cq-mesa")!.getBoundingClientRect(), t = [...document.querySelectorAll(".cq-tecla")].map((e) => e.getBoundingClientRect()); return { abajo: innerHeight - r.bottom, sobra: document.documentElement.scrollWidth - innerWidth, der: Math.max(...t.map((x) => x.right)), izq: Math.min(...t.map((x) => x.left)), alto: Math.min(...t.map((x) => x.height)) }; });
    expect(m.sobra).toBeLessThanOrEqual(0); expect(m.abajo).toBeGreaterThanOrEqual(-1); expect(m.izq).toBeGreaterThanOrEqual(0); expect(m.der).toBeLessThanOrEqual(320); expect(m.alto).toBeGreaterThanOrEqual(40);
});
