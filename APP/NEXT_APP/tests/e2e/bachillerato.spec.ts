import { expect, test, type Page } from "@playwright/test";
import { CATEGORIAS, LETRAS } from "../../src/modules/juegos/bachillerato/motor";
import { PALABRAS } from "../../src/modules/juegos/bachillerato/palabras";
import { salas } from "./sala-de-prueba";

/** Bachillerato en la página: la práctica, contra el bot y con gente conectada. Las reglas se prueban en bachillerato-logica.spec.ts. */
const abrir = async (page: Page, url = "/juegos/bachillerato") => { await page.goto(url); await expect(page.locator(".bc-hoja")).toBeVisible(); };
const casillas = (page: Page) => page.locator(".bc-casilla input"), basta = (page: Page) => page.getByRole("button", { name: /^¡Basta!/ }), estado = (page: Page) => page.locator(".pt-estado");
const letra = async (page: Page) => { await expect(estado(page)).toHaveText(/^Todo con [A-V]$/, { timeout: 10_000 }); return (await page.locator(".bc-letra").textContent())!; };
/** Una respuesta buena por casilla; `cual` elige otra palabra de la lista. */
const respuestas = (l: string, cual = 0) => CATEGORIAS.map((c) => PALABRAS[c.id][LETRAS.indexOf(l)]![cual]!);
const llenar = async (page: Page, hoja: string[]) => { for (const [i, t] of hoja.entries()) await casillas(page).nth(i).fill(t); };

test("la primera vez enseña: faltan tres, Enter pasa a la que falta y se ve cómo se cuentan los puntos", async ({ page }) => {
    const errores: string[] = []; page.on("pageerror", (e) => errores.push(e.message)); await abrir(page); await page.getByRole("button", { name: "Aprender jugando" }).click();
    await expect(page.locator(".bc-letra")).toHaveText("M"); await expect(casillas(page).nth(2)).toBeFocused(); await expect(page.locator(".bc-reloj")).toHaveText(""); await expect(basta(page)).toContainText("3 de 6");
    // Una palabra con otra letra se avisa al salir de la casilla, no mientras se escribe.
    await page.keyboard.type("perro"); await expect(page.locator(".bc-casilla[data-mal]")).toHaveCount(0); await page.keyboard.press("Enter"); await expect(casillas(page).nth(3)).toBeFocused(); await expect(page.locator(".bc-casilla[data-mal]")).toContainText("Debe partir con M"); await expect(casillas(page).nth(2)).toHaveAttribute("aria-invalid", "true");
    await page.keyboard.type("mote"); await page.keyboard.press("Enter"); await page.keyboard.type("Médico"); await page.keyboard.press("Enter"); await expect(casillas(page).nth(2)).toBeFocused(); await casillas(page).nth(2).fill("mono"); await expect(page.locator(".bc-casilla[data-mal]")).toHaveCount(0); await page.keyboard.press("Enter"); await expect(basta(page)).toBeFocused(); await page.keyboard.press("Enter");
    const nombre = page.getByRole("group", { name: "Nombre con M" }); await expect(nombre.locator(".bc-vale")).toHaveText(["5", "5"]); await expect(page.getByRole("group", { name: "Animal con M" }).locator(".bc-vale")).toHaveText(["10", "10"]); await expect(page.locator(".bc-guia")).toContainText("vale 5");
    // El botón queda donde estaba ¡Basta!: un segundo toque apurado no se salta la revisión.
    await page.getByRole("button", { name: "Ahora con reloj" }).click(); await expect(estado(page)).toHaveText("Así se cuentan los puntos"); await page.waitForTimeout(750); await page.getByRole("button", { name: "Ahora con reloj" }).click(); await letra(page); await expect(page.locator(".bc-reloj")).toHaveText(/^(80|79|78)$/); await expect(casillas(page).first()).toBeFocused(); await expect(casillas(page).first()).toHaveValue("");
    await page.reload(); await expect(page.getByRole("button", { name: "Empezar", exact: true })).toBeVisible(); expect(errores).toEqual([]);
});

test("antes de la primera letra va la regla, sin ficha vacía, y al empezar la hoja no se mueve dentro del tablero", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("juegos:bachillerato:partida", JSON.stringify({ v: 1, nombre: "", ritmo: "normal", modo: "bot", practico: true })));
    for (const [width, height] of [[1366, 768], [390, 844]] as const) {
        await page.setViewportSize({ width, height }); await abrir(page); await expect(page.locator(".bc-letra")).toHaveCount(0); await expect(page.locator(".bc-guia")).toContainText("Son cinco letras");
        const alto = () => page.locator(".bc-hoja").evaluate((e) => Math.round(e.getBoundingClientRect().top - e.closest(".pt-tablero")!.getBoundingClientRect().top)), antes = await alto();
        await page.getByRole("button", { name: "Empezar", exact: true }).click(); await letra(page); expect(Math.abs((await alto()) - antes), `${width}x${height}`).toBeLessThan(2);
    }
});

test("contra el bot: se grita, se revisa, se puede sacar una propia y la partida termina en cinco letras", async ({ page }) => {
    test.setTimeout(120_000); const errores: string[] = []; page.on("pageerror", (e) => errores.push(e.message)); await page.addInitScript(() => localStorage.setItem("juegos:bachillerato:partida", JSON.stringify({ v: 1, nombre: "", ritmo: "normal", modo: "bot", practico: true })));
    await abrir(page); await page.getByRole("button", { name: "Empezar", exact: true }).click(); const letras = new Set<string>();
    for (let r = 1; r <= 5; r++) {
        const l = await letra(page); letras.add(l); await basta(page).click({ force: true }); await expect(estado(page)).toHaveText(`Todo con ${l}`); const hoja = respuestas(l, r % 3); if (r === 1) hoja[4] = `${l}xilofo`; await llenar(page, hoja); await expect(basta(page)).toContainText("6 de 6"); await basta(page).click(); await expect(estado(page)).toContainText("¡Basta!"); await expect(page.locator(".bc-reloj")).toHaveText(/^[1-8]$/);
        await expect(estado(page)).toHaveText("¿Valen todas?", { timeout: 12_000 }); await expect(page.locator(".bc-dijo")).toHaveCount(12);
        if (r === 1) {
            const cosa = page.getByRole("group", { name: `Cosa con ${l}` }), mia = cosa.getByRole("button"); await expect(cosa).toContainText("No la conozco"); await expect(cosa.locator(".bc-vale").first()).toHaveText("10"); await mia.click(); await expect(cosa.locator(".bc-vale").first()).toHaveText("0"); await expect(mia).toHaveAttribute("aria-pressed", "true"); await expect(cosa).toContainText("La sacaste"); await mia.click(); await expect(cosa.locator(".bc-vale").first()).toHaveText("10");
        }
        await page.waitForTimeout(750); await page.getByRole("button", { name: r < 5 ? "Siguiente letra" : "Ver quién ganó" }).click();
    }
    await expect(page.locator(".bc-inicio")).toContainText(/Ganaste|Gana el bot|Empate/); expect(letras.size).toBe(5); expect(Number(await page.locator(".bc-gente [data-yo] output").textContent())).toBeGreaterThanOrEqual(150); await page.getByRole("button", { name: "Jugar otra" }).click(); await letra(page); await expect(page.locator(".bc-gente output").first()).toHaveText("0"); expect(errores).toEqual([]);
});

test("por enlace: nadie ve las hojas antes, se vota entre todos y los puntos calzan en cada pantalla", async ({ browser }) => {
    test.setTimeout(100_000); const sala = salas("bachillerato"), errores: string[] = [], paginas: Page[] = [];
    for (let i = 0; i < 3; i++) { const c = await browser.newContext({ viewport: i === 2 ? { width: 390, height: 844 } : { width: 1280, height: 800 }, serviceWorkers: "block" }); await sala(c); const p = await c.newPage(); p.on("pageerror", (e) => errores.push(e.message)); paginas.push(p); }
    const [ana, beto, caro] = paginas as [Page, Page, Page]; await abrir(ana); await ana.locator(".pt-segmentos label", { hasText: "Por enlace" }).click(); await ana.getByRole("textbox", { name: "Cómo te llamas en la sala" }).fill("Ana"); await ana.getByRole("button", { name: "Crear la sala aquí" }).click(); await expect(ana).toHaveURL(/sala=/);
    for (const [p, n] of [[beto, "Beto"], [caro, "Caro"]] as const) { await abrir(p, ana.url()); await p.getByRole("textbox", { name: "Cómo te llamas en la sala" }).fill(n); await p.getByRole("button", { name: "Entrar a jugar" }).click(); }
    await expect(ana.locator(".pt-previa")).toContainText("Son 3"); await ana.locator(".pt-previa").getByRole("button", { name: "Empezar" }).click();
    const l = await letra(ana), rara = `${l}zzgato`, hojas = [respuestas(l, 0), respuestas(l, 1), respuestas(l, 0)]; hojas[1]![2] = rara; for (const p of [beto, caro]) expect(await letra(p)).toBe(l);
    await Promise.all([llenar(ana, hojas[0]!.slice(0, 5)), llenar(beto, hojas[1]!), llenar(caro, hojas[2]!)]); await expect(ana.locator(".bc-gente li", { hasText: "Beto" })).toContainText("6 de 6"); for (const p of [ana, caro]) await expect(p.locator(".bc")).not.toContainText(rara);
    await beto.getByRole("button", { name: /^¡Basta!/ }).click(); for (const p of [ana, caro]) await expect(estado(p)).toHaveText("Beto: ¡Basta!"); await casillas(ana).nth(5).fill(hojas[0]![5]!);
    for (const p of paginas) await expect(estado(p)).toHaveText("¿Valen todas?", { timeout: 14_000 }); const animal = (p: Page) => p.getByRole("group", { name: `Animal con ${l}` }); for (const p of paginas) { await expect(p.locator(".bc-dijo")).toHaveCount(18); await expect(animal(p)).toContainText(rara); }
    // Una sola persona no basta para sacarla; dos de dos, sí. Quien la escribió no la puede tocar.
    await expect(animal(beto).getByRole("button", { name: rara })).toHaveCount(0); await animal(ana).getByRole("button", { name: rara }).click(); await expect(animal(beto)).toContainText("Una persona dice que no vale"); await expect(animal(beto).locator("li", { hasText: rara }).locator(".bc-vale")).toHaveText("10");
    await animal(caro).getByRole("button", { name: rara }).click(); for (const p of paginas) await expect(animal(p).locator("li", { hasText: rara }).locator(".bc-vale")).toHaveText("0"); const tabla = (p: Page) => p.locator(".bc-vale").allTextContents(); expect(await tabla(beto)).toEqual(await tabla(ana)); expect(await tabla(caro)).toEqual(await tabla(ana));
    // Si alguien se va, no frena a los demás.
    await caro.close(); await expect(ana.locator(".bc-gente li", { hasText: "Caro" })).toContainText("se fue", { timeout: 15_000 }); for (const p of [ana, beto]) await p.getByRole("button", { name: "Siguiente letra" }).click(); for (const p of [ana, beto]) { expect(await letra(p)).not.toBe(l); await expect(p.locator(".bc-gente")).toContainText("Caro"); await expect(casillas(p).first()).toHaveValue(""); } expect(await ana.locator(".bc-gente output").allTextContents()).toEqual(await beto.locator(".bc-gente output").allTextContents()); expect(errores).toEqual([]);
});

for (const [width, height] of [[320, 640], [390, 844], [844, 390], [1366, 768]] as const) test(`en ${width}×${height} caben la letra, las seis casillas y el botón, y nada se sale a lo ancho`, async ({ page }) => {
    await page.setViewportSize({ width, height }); await abrir(page); await page.getByRole("button", { name: "Aprender jugando" }).click(); await expect(basta(page)).toBeVisible(); await page.waitForTimeout(500);
    const medir = () => page.evaluate(() => { const r = [...document.querySelectorAll(".bc-cinta, .bc-hoja, .bc-casilla, .bc-mando button, .bc-revision li")].map((e) => e.getBoundingClientRect()); return { izq: Math.min(...r.map((q) => q.left)), der: Math.max(...r.map((q) => q.right)), arriba: Math.min(...r.map((q) => q.top)), abajo: Math.max(...r.map((q) => q.bottom)), sobra: document.documentElement.scrollWidth - innerWidth }; });
    let m = await medir(); expect(m.izq).toBeGreaterThanOrEqual(0); expect(m.der).toBeLessThanOrEqual(width); expect(m.sobra).toBeLessThanOrEqual(0); expect(m.abajo - m.arriba).toBeLessThanOrEqual(height);
    for (const [i, t] of [[2, "murciélago"], [3, "marraqueta"], [5, "mueblista"]] as const) await casillas(page).nth(i).fill(t); await basta(page).click(); await expect(page.getByRole("button", { name: "Ahora con reloj" })).toBeInViewport(); m = await medir(); expect(m.izq).toBeGreaterThanOrEqual(0); expect(m.der).toBeLessThanOrEqual(width); expect(m.sobra).toBeLessThanOrEqual(0);
});
