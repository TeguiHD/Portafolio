import { expect, test, type Page } from "@playwright/test";
import { PALABRAS } from "../../src/modules/juegos/garabato/palabras";
import { salas } from "./sala-de-prueba";

/** Garabato en la página: con gente conectada y en una sola pantalla. Las reglas y los mensajes se prueban en garabato-logica.spec.ts. */
const abrir = async (page: Page, url = "/juegos/garabato") => { await page.goto(url); await expect(page.locator(".gb-lienzo")).toBeVisible(); };
/** Cuánta tinta hay en la hoja: los puntos que no son blancos. */
const tinta = (page: Page) => page.locator(".gb-lienzo").evaluate((c: HTMLCanvasElement) => { const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i]! + d[i + 1]! + d[i + 2]! < 700) n++; return n / (d.length / 4); });
async function raya(page: Page, y = 0.4) { const c = (await page.locator(".gb-lienzo").boundingBox())!; await page.mouse.move(c.x + c.width * 0.2, c.y + c.height * y); await page.mouse.down(); await page.mouse.move(c.x + c.width * 0.5, c.y + c.height * (y + 0.2), { steps: 8 }); await page.mouse.move(c.x + c.width * 0.8, c.y + c.height * y, { steps: 8 }); await page.mouse.up(); }

test("al llegar, la hoja trae un dibujo a medio adivinar que no tapa el botón, y se va al empezar", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 }); await abrir(page); const muestra = page.locator(".gb-muestra"), boton = page.getByRole("button", { name: "Crear la sala aquí" });
    // Lo más abajo que llega el dibujo, en píxeles de la página: tiene que quedar sobre las letras y el botón.
    const fondo = () => muestra.evaluate((c: HTMLCanvasElement) => { const { data, width, height } = c.getContext("2d")!.getImageData(0, 0, c.width, c.height), r = c.getBoundingClientRect(); for (let y = height - 1; y >= 0; y--) for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3]! > 40) { const alto = Math.min(r.height, (r.width * height) / width); return r.top + (r.height - alto) / 2 + (y / height) * alto; } return 0; });
    await expect.poll(async () => { const a = await fondo(); await page.waitForTimeout(250); return a > 0 && a === (await fondo()); }).toBe(true);
    expect(await fondo()).toBeLessThan((await page.locator(".gb-pista").boundingBox())!.y + 2); expect((await page.locator(".gb-pista").boundingBox())!.y).toBeLessThan((await boton.boundingBox())!.y);
    await page.locator(".pt-segmentos label", { hasText: "En una pantalla" }).click(); await expect(muestra).toHaveCount(0);
});

test("en una pantalla: dos equipos se turnan, se dibuja, se deshace y se suma", async ({ page }) => {
    const errores: string[] = []; page.on("pageerror", (e) => errores.push(e.message)); await abrir(page); await page.locator(".pt-segmentos label", { hasText: "En una pantalla" }).click(); await page.getByRole("button", { name: "Empezar", exact: true }).click();
    const palabra = page.locator(".gb-elige strong"); await expect(page.locator(".gb-elige")).toContainText("el equipo rojo"); await page.getByRole("button", { name: "Ver la palabra" }).click(); const una = (await palabra.textContent())!; expect(PALABRAS).toContain(una); await page.getByRole("button", { name: "Otra palabra" }).click(); await expect(palabra).not.toHaveText(una); const otra = (await palabra.textContent())!;
    await page.getByRole("button", { name: "Dibujar", exact: true }).click(); await expect(page.locator(".gb-reloj")).toHaveText(/^(80|79)$/); await expect(page.locator("body")).not.toContainText(`Que nadie más mire`); expect(await tinta(page)).toBe(0);
    await raya(page); await expect.poll(() => tinta(page)).toBeGreaterThan(0.001); const con = await tinta(page); await page.getByRole("button", { name: "Grueso" }).click(); await raya(page, 0.6); await expect.poll(() => tinta(page)).toBeGreaterThan(con); await page.getByRole("button", { name: "Deshacer" }).click(); await expect.poll(async () => Math.abs((await tinta(page)) - con)).toBeLessThan(0.0005);
    await page.getByRole("button", { name: "Borrar" }).click(); await page.getByRole("button", { name: "¿Borrar?" }).click(); await expect.poll(() => tinta(page)).toBe(0);
    await page.getByRole("button", { name: "Adivinaron" }).click(); await expect(page.locator(".pt-estado")).toHaveText(`Era ${otra}`); await expect(page.locator(".pt-marcador")).toContainText("Rojo1"); await page.getByRole("button", { name: "Sigue el otro equipo" }).click(); await expect(page.locator(".gb-elige")).toContainText("el equipo azul"); expect(errores).toEqual([]);
});

test("por enlace: uno dibuja, los demás lo ven y adivinan, la palabra no se filtra y el turno pasa", async ({ browser }) => {
    test.setTimeout(100_000); const sala = salas("garabato"), errores: string[] = [], paginas: Page[] = [];
    for (let i = 0; i < 3; i++) { const c = await browser.newContext({ viewport: i === 2 ? { width: 390, height: 844 } : { width: 1280, height: 800 }, serviceWorkers: "block" }); await sala(c); const p = await c.newPage(); p.on("pageerror", (e) => errores.push(e.message)); paginas.push(p); }
    const [ana, beto, caro] = paginas as [Page, Page, Page]; await abrir(ana); await ana.getByRole("textbox", { name: "Cómo te llamas en la sala" }).fill("Ana"); await ana.getByRole("button", { name: "Crear la sala aquí" }).click(); await expect(ana).toHaveURL(/sala=/);
    for (const [p, n] of [[beto, "Beto"], [caro, "Caro"]] as const) { await abrir(p, ana.url()); await p.getByRole("textbox", { name: "Cómo te llamas en la sala" }).fill(n); await p.getByRole("button", { name: "Entrar a jugar" }).click(); }
    await expect(ana.locator(".pt-previa")).toContainText("Son 3"); await ana.locator(".pt-previa").getByRole("button", { name: "Empezar" }).click();
    const dibujaron = new Set<Page>();
    for (let t = 0; t < 2; t++) {
        const elige = async () => (await Promise.all(paginas.map((p) => p.locator(".gb-elige button").count()))).indexOf(3); await expect.poll(elige, { timeout: 20_000 }).toBeGreaterThanOrEqual(0); const d = paginas[await elige()]!, resto = paginas.filter((p) => p !== d); dibujaron.add(d);
        const palabra = (await d.locator(".gb-elige button").first().textContent())!; await d.locator(".gb-elige button").first().click(); await expect(d.locator(".gb-palabra")).toHaveText(palabra); for (const p of resto) { await expect(p.locator(".gb-palabra i")).toHaveCount([...palabra].filter((l) => l !== " ").length); await expect(p.locator(".gb")).not.toContainText(palabra); expect(await tinta(p)).toBe(0); }
        await raya(d); for (const p of resto) await expect.poll(() => tinta(p), { timeout: 8000 }).toBeGreaterThan(0.001); const lado = await Promise.all(paginas.map(tinta)); expect(Math.max(...lado) - Math.min(...lado)).toBeLessThan(0.004);
        const [uno, dos] = resto as [Page, Page], campo = (p: Page) => p.getByRole("textbox", { name: "Escribe qué es" }); await campo(uno).fill("xilófono raro"); await uno.keyboard.press("Enter"); await expect(dos.locator(".gb-dichos")).toContainText("xilófono raro");
        await campo(uno).fill(palabra.toUpperCase()); await uno.keyboard.press("Enter"); await expect(uno.locator(".pt-estado")).toHaveText("La adivinaste"); await expect(campo(uno)).toBeDisabled(); await expect(dos.locator(".gb-dichos")).toContainText("la adivinó"); await expect(dos.locator(".gb")).not.toContainText(palabra);
        await campo(dos).fill(palabra); await dos.keyboard.press("Enter"); for (const p of paginas) await expect(p.locator(".pt-estado")).toHaveText(`Era ${palabra}`); expect(await uno.locator(".gb-gente output").allTextContents()).toEqual(await dos.locator(".gb-gente output").allTextContents());
    }
    expect(dibujaron.size).toBe(2); for (const n of ["Ana", "Beto"]) await expect(caro.locator(".gb-gente")).toContainText(n);
    // Si alguien se va, conserva sus puntos en la lista y el resto sigue.
    await beto.close(); await expect(ana.locator(".gb-gente li", { hasText: "Beto" })).toContainText("se fue", { timeout: 15_000 }); await expect.poll(async () => (await caro.locator(".gb-elige button").count()) + (await ana.locator(".gb-elige button").count()), { timeout: 20_000 }).toBe(3); expect(errores).toEqual([]);
});

test("en un teléfono angosto caben la hoja y el estuche, sin desplazar a lo ancho", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 }); await abrir(page); await page.locator(".pt-segmentos label", { hasText: "En una pantalla" }).click(); await page.getByRole("button", { name: "Empezar", exact: true }).click(); await page.getByRole("button", { name: "Ver la palabra" }).click(); await page.getByRole("button", { name: "Dibujar", exact: true }).click(); await expect(page.locator(".gb-estuche")).toBeVisible(); await expect(page.locator("html[data-crece]")).toHaveCount(0);
    const m = await page.evaluate(() => { const r = [...document.querySelectorAll(".gb-hoja, .gb-estuche, .gb-estuche button, .gb-mando .boton")].map((e) => e.getBoundingClientRect()); return { izq: Math.min(...r.map((x) => x.left)), der: Math.max(...r.map((x) => x.right)), abajo: innerHeight - Math.max(...r.map((x) => x.bottom)), sobra: document.documentElement.scrollWidth - innerWidth }; });
    expect(m.izq).toBeGreaterThanOrEqual(0); expect(m.der).toBeLessThanOrEqual(320); expect(m.abajo).toBeGreaterThanOrEqual(-1); expect(m.sobra).toBeLessThanOrEqual(0);
});
