import { expect, test, type Page } from "@playwright/test";
import { NOMBRES, PARADAS } from "../../src/modules/viaje/paradas";

/**
 * La historia de la portada (src/modules/viaje). Diseño: docs/superpowers/specs/2026-12-22-historia-3d-design.md.
 * La sección publica su estado: data-viva (hay 3D), data-mapa (se ven los nombres del mapa) y --hora (1 de noche, 0 de día).
 */
const historia = (page: Page) => page.locator("#historia");
const lienzo = (page: Page) => page.locator("#historia canvas.hi-lienzo");
/** Deja el texto del paso i al centro, más una fracción de paso. */
const irA = (page: Page, i: number) => page.evaluate(async (s) => {
    const b = document.querySelector(".hi-pasos")!.getBoundingClientRect();
    scrollTo({ top: scrollY + b.top + ((s + 0.5) / 6) * b.height - document.documentElement.clientHeight / 2, behavior: "instant" });
    // Un gesto que llegue en el mismo cuadro que el salto partiría de la posición anterior.
    await new Promise((listo) => requestAnimationFrame(() => requestAnimationFrame(listo)));
}, i);
const horaDe = (page: Page) => historia(page).evaluate((e) => Number((e as HTMLElement).style.getPropertyValue("--hora")));
const viva = async (page: Page) => { await irA(page, 0.1); await expect(historia(page)).toHaveAttribute("data-viva", "", { timeout: 30_000 }); };

test.beforeEach(async ({ page }) => { await page.route("**/api/analytics**", (r) => r.fulfill({ status: 204 })); });

test("con la escena armada, el enlace del texto también se toca", async ({ page }) => {
    await page.goto("/"); await viva(page); await irA(page, 3);
    await page.getByRole("link", { name: "Así lo hago aquí" }).click(); await expect(page).toHaveURL(/\/fallas$/);
});

test("no se arma hasta que la persona empieza a bajar", async ({ page }) => {
    await page.goto("/"); await page.waitForLoadState("load"); await page.waitForTimeout(1200);
    await expect(lienzo(page)).toHaveCount(0);
    await viva(page);
    await expect(lienzo(page)).toHaveCount(1);
});

test("sus láminas no compiten con la portada: se piden después de cargar o al empezar a bajar", async ({ page }) => {
    const pedidas: string[] = []; page.on("request", (r) => { if (r.url().includes("/historia/")) pedidas.push(r.url()); });
    await page.goto("/", { waitUntil: "load" }); expect(pedidas).toEqual([]);
    await page.mouse.wheel(0, 60); await expect.poll(() => pedidas.length).toBeGreaterThan(0);
});

test("sin JavaScript, las láminas están desde el principio", async ({ browser, baseURL }) => {
    const c = await browser.newContext({ javaScriptEnabled: false, baseURL }), p = await c.newPage(); await p.goto("/");
    await expect(p.locator("#historia .hi-lamina").first()).toBeVisible(); await c.close();
});

test("el ramo elegido sigue en el pedido", async ({ page }) => {
    await page.goto("/");
    const pasos = page.locator(".hi-pasos > li");
    await expect(pasos.nth(2)).toContainText("el ramo de girasoles");
    await irA(page, 1); await page.getByRole("radio", { name: "Lirios" }).check({ force: true });
    await expect(pasos.nth(2)).toContainText("el ramo de lirios");
});

test("donde no hay 3D, el ramo elegido también se ve en las imágenes", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" }); await page.goto("/"); await irA(page, 1);
    const imagen = (i: number) => page.locator(".hi-pasos > li").nth(i).locator(".hi-lamina img").first();
    for (const [nombre, archivo] of [["Rosas", "-rosas-"], ["Lirios", "-lirios-"], ["Girasoles", ""]] as const) {
        await page.getByRole("radio", { name: nombre }).check();
        for (const i of [1, 2]) {
            await irA(page, i);
            await expect.poll(() => imagen(i).evaluate((e: HTMLImageElement) => (e.complete && e.naturalWidth > 300 ? e.currentSrc : "")), `${nombre}, paso ${i + 1}`).toMatch(archivo ? new RegExp(`/historia/${i + 1}${archivo}`) : new RegExp(`/historia/${i + 1}-(?:ancha|alta)-`));
        }
        await irA(page, 1);
    }
});

for (const calma of [false, true]) test(`pedir el ramo lleva a la florería${calma ? " (con menos movimiento, de una vez)" : ""}`, async ({ page }) => {
    test.slow();
    if (calma) await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/"); if (!calma) await viva(page);
    await irA(page, 1); await page.getByRole("radio", { name: "Rosas" }).check();
    await page.getByRole("button", { name: "Pedir el ramo de rosas" }).click();
    const titulo = page.getByRole("heading", { name: "El sistema hace el resto" });
    await expect.poll(() => titulo.evaluate((e) => { const b = e.getBoundingClientRect(); return b.top > 0 && b.bottom < innerHeight; }), { timeout: 12_000 }).toBe(true);
    const otra = page.getByRole("button", { name: "Ver el pedido de nuevo" });
    if (calma) await expect(otra).toBeHidden(); else await otra.click();
});

test("un gesto corta el viaje del pedido: hacia arriba, se vuelve a la escena de donde salió", async ({ page }) => {
    test.slow();
    await page.goto("/"); await viva(page); await irA(page, PARADAS[1]);
    await page.getByRole("button", { name: /^Pedir el ramo/ }).click(); await page.waitForTimeout(1500);
    await page.mouse.move(700, 300); await page.mouse.wheel(0, -60);
    await enParada(page, 1); await page.waitForTimeout(900); await enParada(page, 1);
});

test("si algo más mueve la página a mitad del viaje, no le pelea, y la barra dice dónde quedó", async ({ page }) => {
    test.slow();
    await page.goto("/"); await viva(page); await irA(page, PARADAS[0]);
    await siguiente(page).click(); await page.waitForTimeout(350); await irA(page, PARADAS[4]);
    await page.waitForTimeout(1500); await enParada(page, 4);
    await expect(page.locator(".hi-ruta [aria-current=step]")).toHaveAccessibleName(/^Escena 5/);
});

/** En qué punto va la página, y que esté quieta en la parada i. */
const punto = (page: Page) => page.evaluate(() => { const b = document.querySelector(".hi-pasos")!.getBoundingClientRect(); return ((document.documentElement.clientHeight / 2 - b.top) / b.height) * 6 - 0.5; });
const enParada = (page: Page, i: number) => expect.poll(async () => Math.abs((await punto(page)) - PARADAS[i]!), { message: `quieta en la escena ${i + 1}`, timeout: 9000 }).toBeLessThan(0.012);
const siguiente = (page: Page) => page.locator(".hi-sigue");

test("una vuelta de rueda basta: la página sigue sola hasta la escena que viene, y hacia arriba vuelve", async ({ page }) => {
    test.slow();
    await page.goto("/"); await viva(page); await page.mouse.move(700, 450);
    await page.mouse.wheel(0, 100); await enParada(page, 1);
    await page.waitForTimeout(700); await enParada(page, 1); // y ahí se queda
    for (const i of [2, 3, 4, 5]) { await page.mouse.wheel(0, 100); await enParada(page, i); }
    await page.mouse.wheel(0, -100); await enParada(page, 4);
    // Hacia abajo de la última y hacia arriba de la primera nada tira de vuelta.
    await irA(page, PARADAS[5]); await page.mouse.wheel(0, 300); await page.waitForTimeout(1200); expect(await punto(page)).toBeGreaterThan(5.15);
    await irA(page, PARADAS[0]); await page.mouse.wheel(0, -200); await page.waitForTimeout(1200); expect(await punto(page)).toBeLessThan(-0.05);
});

test("desde la portada, asomarse a la historia la trae entera", async ({ page }) => {
    test.slow();
    await page.goto("/"); await page.mouse.move(700, 450);
    await page.getByRole("link", { name: "Mira una noche de trabajo" }).click();
    await expect.poll(() => punto(page).then((s) => Math.abs(s)), { timeout: 9000 }).toBeLessThan(0.12);
    await irA(page, -0.5); await page.mouse.wheel(0, 100); await enParada(page, 0);
});

test("la invitación a bajar no corre nada en la portada: el título a la izquierda, la esquina al lado y el enlace bajo los botones", async ({ page }) => {
    await page.goto("/");
    const caja = async (q: string) => (await page.locator(q).boundingBox())!;
    for (const [ancho, alto] of [[1920, 1080], [1440, 900], [1280, 800], [1100, 762], [1024, 640], [901, 700], [768, 1024], [390, 844], [320, 568]] as const) {
        await page.setViewportSize({ width: ancho, height: alto }); await page.waitForTimeout(150);
        const texto = await caja(".in-texto"), botones = await caja(".in-texto .acciones"), escena = await caja(".in-escena"), enlace = await caja(".in-baja"), donde = `${ancho} × ${alto}`;
        expect(texto.x, donde).toBeLessThanOrEqual((await caja(".in-rejilla")).x + 32);
        if (ancho > 900) { expect(escena.x, donde).toBeGreaterThanOrEqual(texto.x + texto.width); expect(Math.abs(escena.y + escena.height / 2 - texto.y - texto.height / 2), donde).toBeLessThan(alto * 0.12); }
        expect(enlace.y, `${donde}: bajo los botones`).toBeGreaterThanOrEqual(botones.y + botones.height + 8);
        if (ancho >= 1100 && alto >= 761) expect(enlace.y + enlace.height, `${donde}: a la vista sin bajar`).toBeLessThanOrEqual(alto);
        const tapa = enlace.x < escena.x + escena.width && escena.x < enlace.x + enlace.width && enlace.y < escena.y + escena.height && escena.y < enlace.y + enlace.height;
        expect(tapa, `${donde}: el enlace no cae sobre la esquina`).toBe(false);
    }
});

test("la barra dice en qué escena se va, y con «Siguiente» se recorre completa", async ({ page }) => {
    test.slow();
    await page.goto("/"); await viva(page); await page.mouse.move(700, 450); await page.mouse.wheel(0, 0); await irA(page, PARADAS[0]);
    const barra = page.getByRole("navigation", { name: "Escenas de la historia" }), aqui = barra.locator("[aria-current=step]");
    for (let i = 1; i < 6; i++) {
        await siguiente(page).click(); await enParada(page, i);
        await expect(aqui).toHaveAccessibleName(`Escena ${i + 1} de 6: ${NOMBRES[i]}`);
        await expect(barra.getByRole("status")).toHaveText(`Escena ${i + 1} de 6: ${NOMBRES[i]}`);
    }
    await expect(siguiente(page)).toHaveAccessibleName("Seguir a los proyectos");
    await barra.getByRole("button", { name: /^Escena 2 de 6/ }).click(); await enParada(page, 1);
    await barra.getByRole("button", { name: /^Escena 6 de 6/ }).click(); await enParada(page, 5);
    await siguiente(page).click(); await expect(page.locator("#pr-titulo")).toBeInViewport({ timeout: 9000 });
});

test("dos toques seguidos a «Siguiente» son dos escenas, y con el teclado también se pasa", async ({ page }) => {
    test.slow();
    await page.goto("/"); await viva(page); await irA(page, PARADAS[2]); await expect(page.locator(".hi-ruta [aria-current=step]")).toHaveAccessibleName(/^Escena 3/);
    await siguiente(page).click(); await page.waitForTimeout(200); await siguiente(page).click(); await enParada(page, 4);
    await siguiente(page).focus(); await page.keyboard.press("Enter"); await enParada(page, 5);
    await page.evaluate(() => (document.activeElement as HTMLElement).blur()); await page.keyboard.press("PageUp"); await expect.poll(() => punto(page)).toBeLessThan(4.6);
    await enParada(page, 4);
});

test("arrastrar la escena hacia arriba con el mouse, como en un teléfono, pasa a la siguiente", async ({ page }) => {
    test.slow();
    await page.goto("/"); await viva(page); await irA(page, PARADAS[2]); await page.waitForTimeout(600);
    await page.mouse.move(1000, 520); await page.mouse.down(); for (let y = 500; y >= 380; y -= 20) await page.mouse.move(1002, y); await page.mouse.up();
    await enParada(page, 3);
    await page.mouse.move(900, 450); await page.mouse.down(); for (let x = 920; x <= 1060; x += 20) await page.mouse.move(x, 455); await page.mouse.up();
    await page.waitForTimeout(700); await enParada(page, 3); // hacia el lado solo la gira
});

test("en el teléfono, un deslizamiento corto lleva a la escena que viene y uno fuerte no se salta ninguna de paso", async ({ browser, baseURL }) => {
    test.slow();
    const c = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), page = await c.newPage();
    await page.route("**/api/analytics**", (r) => r.fulfill({ status: 204 }));
    await page.goto("/"); await viva(page); await irA(page, PARADAS[0]); await page.waitForTimeout(400);
    // Toques de verdad, cuadro a cuadro: es la única forma en que el navegador mueve la página como con un dedo.
    const cdp = await c.newCDPSession(page), toque = (type: "touchStart" | "touchMove" | "touchEnd", y?: number) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: y === undefined ? [] : [{ x: 195, y }] });
    const desliza = async (px: number, cuadros = 10) => {
        const y = px < 0 ? 800 : 200; await toque("touchStart", y);
        for (let k = 1; k <= cuadros; k++) { await toque("touchMove", y + (px * k) / cuadros); await page.waitForTimeout(16); }
        await toque("touchEnd");
    };
    await desliza(-150); await enParada(page, 1);
    await desliza(-150); await enParada(page, 2);
    await desliza(150); await enParada(page, 1);
    await irA(page, PARADAS[2]); await page.waitForTimeout(300); await desliza(-700, 8); await page.waitForTimeout(40); await desliza(-420, 5); await enParada(page, 3);
    await c.close();
});

test("con menos movimiento la página no se mueve sola, y los botones llevan de una vez", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" }); await page.goto("/"); await irA(page, PARADAS[0]);
    await page.mouse.move(700, 450); await page.mouse.wheel(0, 200); await page.waitForTimeout(1000);
    const s = await punto(page); expect(s).toBeGreaterThan(0.12); expect(s).toBeLessThan(0.6);
    await page.locator(".hi-ruta").getByRole("button", { name: /^Escena 4 de 6/ }).click(); await page.waitForTimeout(60);
    expect(Math.abs((await punto(page)) - PARADAS[3])).toBeLessThan(0.02);
});

for (const [ancho, alto] of [[320, 568], [360, 640], [390, 844], [768, 1024], [844, 390], [1024, 640], [1440, 900], [1920, 1080]] as const) {
    test(`la barra cabe y no tapa el texto de ninguna escena (${ancho} × ${alto})`, async ({ browser, baseURL }) => {
        test.slow();
        // En pantallas de teléfono, con dedo: ahí todos los botones del sitio crecen a 44 px.
        const dedo = Math.min(ancho, alto) < 500, c = await browser.newContext({ baseURL, viewport: { width: ancho, height: alto }, isMobile: dedo, hasTouch: dedo }), page = await c.newPage();
        await page.route("**/api/analytics**", (r) => r.fulfill({ status: 204 })); await page.goto("/"); await viva(page);
        for (let i = 0; i < 6; i++) {
            await irA(page, PARADAS[i]!); await page.waitForTimeout(120);
            const b = (await page.locator(".hi-ruta").boundingBox())!, t = (await page.locator(".hi-pasos > li").nth(i).locator(".hi-texto").boundingBox())!;
            expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width, `escena ${i + 1}: a lo ancho`).toBeLessThanOrEqual(ancho); expect(b.y + b.height, `escena ${i + 1}: a lo alto`).toBeLessThanOrEqual(alto);
            const fin = await page.locator(".hi-pasos > li").nth(i).evaluate((li) => Math.max(...[...li.querySelectorAll<HTMLElement>(".hi-texto > *")].filter((e) => getComputedStyle(e).visibility === "visible").map((e) => e.getBoundingClientRect().bottom)));
            expect(fin, `escena ${i + 1}: el texto termina antes de la barra`).toBeLessThanOrEqual(b.y + 1); expect(t.y, `escena ${i + 1}: el texto parte en pantalla`).toBeGreaterThanOrEqual(0);
            const corrida = await page.locator(".hi-pasos").evaluate((ol, n) => { const o = ol.getBoundingClientRect(), r = ol.children[n]!.getBoundingClientRect(); return Math.abs(r.top + r.height / 2 - (o.top + ((n + 0.5) / 6) * o.height)); }, i);
            expect(corrida, `escena ${i + 1}: está donde la busca su parada`).toBeLessThanOrEqual(2);
        }
        // El espacio que guarda por los enlaces queda después de la escena: la escena termina junto con la lista y su texto no sube sobre el mapa.
        const [finLista, finEscena] = await page.evaluate(() => { const h = document.querySelector("#historia")!, l = h.querySelector(".hi-pasos")!; scrollTo({ top: scrollY + h.getBoundingClientRect().bottom, behavior: "instant" }); return [l.getBoundingClientRect().bottom, h.querySelector(".hi-escena")!.getBoundingClientRect().bottom]; });
        expect(Math.abs(finLista! - finEscena!), "la escena termina con su último texto").toBeLessThanOrEqual(2); await irA(page, PARADAS[5]!);
        const barra = (await page.locator(".hi-ruta").boundingBox())!;
        for (const q of await page.locator(".hi-ruta button").all()) { const b = (await q.boundingBox())!; expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(24); expect(b.x + b.width, "dentro de la barra").toBeLessThanOrEqual(barra.x + barra.width); }
        expect(await siguiente(page).evaluate((e) => e.scrollWidth - e.clientWidth), "«Siguiente» cabe en su botón").toBeLessThanOrEqual(0);
        await c.close();
    });
}

test("la hora del cuento corre con el scroll y vuelve al tema de la página", async ({ page }) => {
    test.slow();
    await page.goto("/"); await page.evaluate(() => { document.documentElement.dataset.tema = "claro"; }); await viva(page);
    const reloj = page.locator(".hi-reloj");
    await irA(page, 1); await expect(reloj).toHaveText(/^22:4\d$/); await expect.poll(() => horaDe(page)).toBe(1);
    await irA(page, 3); await expect(reloj).toHaveText(/^03:1\d$/); await expect.poll(() => horaDe(page)).toBe(1);
    await irA(page, 4); await expect(reloj).toHaveText(/^07:3\d$/); await expect.poll(() => horaDe(page)).toBe(0);
    await irA(page, 1); await expect.poll(() => horaDe(page)).toBe(1);
    await irA(page, 5); await expect.poll(() => horaDe(page)).toBe(0);
    await page.evaluate(() => { document.documentElement.dataset.tema = "oscuro"; });
    await expect.poll(() => horaDe(page)).toBe(1);
});

test("se elige el ramo tocándolo en el dibujo", async ({ page }) => {
    test.slow();
    await page.goto("/"); await viva(page); await irA(page, 1.05); await page.waitForTimeout(2500);
    const c = (await lienzo(page).boundingBox())!;
    let punto: [number, number] | null = null;
    for (let x = 0.97; x > 0.55 && !punto; x -= 0.03) {
        await page.mouse.move(c.x + c.width * x, c.y + c.height * 0.48); 
        // El dibujo responde cuando pinta el cuadro siguiente: en un equipo ocupado tarda más.
        const hay = await expect(lienzo(page)).toHaveAttribute("data-pieza", /lirios/, { timeout: 900 }).then(() => true, () => false);
        if (hay) punto = [c.x + c.width * x, c.y + c.height * 0.48];
    }
    expect(punto, "los lirios están a la vista").not.toBeNull();
    await page.mouse.click(...punto!);
    await expect(page.getByRole("radio", { name: "Lirios" })).toBeChecked();
});

/** Qué parte de la escena está en rojo: la luz de alarma de la sala. */
const rojo = (page: Page) => lienzo(page).evaluate((e: HTMLCanvasElement) => {
    const c = document.createElement("canvas"); c.width = 160; c.height = 100; const x = c.getContext("2d")!; x.drawImage(e, 0, 0, 160, 100);
    const d = x.getImageData(0, 0, 160, 100).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i]! > 90 && d[i]! > 1.7 * d[i + 1]! && d[i]! > 1.5 * d[i + 2]!) n++;
    return n / 16_000;
});

test("un equipo se bota con el botón o tocándolo: se prende la alarma y se vuelve a levantar solo", async ({ page }) => {
    test.slow();
    await page.goto("/"); await viva(page); await irA(page, PARADAS[3]); await expect(page.locator(".hi-reloj")).toHaveText(/^03:1\d$/);
    const prende = () => expect.poll(() => rojo(page), { timeout: 12_000, intervals: [120] }).toBeGreaterThan(0.007), apaga = () => expect.poll(() => rojo(page), { timeout: 20_000 }).toBeLessThan(0.002);
    await prende(); await apaga(); // la primera falla pasa sola
    await page.getByRole("button", { name: "Botar otro equipo" }).click(); await prende(); await apaga();
    const c = (await lienzo(page).boundingBox())!; let donde: [number, number] | null = null;
    for (let y = 0.3; y < 0.75 && !donde; y += 0.07) for (let x = 0.5; x < 0.95 && !donde; x += 0.04) {
        await page.mouse.move(c.x + c.width * x, c.y + c.height * y); await page.waitForTimeout(90);
        if (/^Botar el equipo/.test((await lienzo(page).getAttribute("data-pieza")) ?? "")) donde = [c.x + c.width * x, c.y + c.height * y];
    }
    expect(donde, "hay un equipo a la vista").not.toBeNull();
    await page.mouse.click(...donde!); await prende();
});

for (const [nombre, ancho, alto] of [["teléfono", 390, 844], ["escritorio", 1440, 900]] as const) {
    test(`al final es un mapa: los nombres se ven, no se tapan y llevan a su sección (${nombre})`, async ({ page }) => {
        test.slow();
        await page.setViewportSize({ width: ancho, height: alto });
        await page.goto("/"); await viva(page); await irA(page, 5);
        await expect(historia(page)).toHaveAttribute("data-mapa", "", { timeout: 30_000 });
        await page.waitForTimeout(1500);
        const nombres = page.locator(".hi-mapa a"), cajas = [];
        for (let i = 0; i < 6; i++) { await expect(nombres.nth(i)).toBeVisible(); cajas.push((await nombres.nth(i).boundingBox())!); }
        for (const [i, a] of cajas.entries()) {
            expect(a.x).toBeGreaterThanOrEqual(0); expect(a.x + a.width).toBeLessThanOrEqual(ancho);
            for (const b of cajas.slice(i + 1)) expect(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y, "dos nombres se tapan").toBe(true);
        }
        const texto = (await page.locator(".hi-pasos > li:last-child .hi-texto").boundingBox())!;
        for (const a of cajas) expect(a.x + a.width <= texto.x || texto.x + texto.width <= a.x || a.y + a.height <= texto.y || texto.y + texto.height <= a.y, "un nombre tapa el texto").toBe(true);
        await nombres.filter({ hasText: "Inteligencia artificial" }).click();
        await expect(page).toHaveURL(/\/servicios\/inteligencia-artificial$/);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Inteligencia artificial para tu trabajo diario");
    });
}

test("con menos movimiento quedan las láminas y todo el texto a la vista", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    for (let i = 0; i < 6; i++) {
        await irA(page, i);
        const paso = page.locator(".hi-pasos > li").nth(i);
        await expect(paso.locator(".hi-texto")).toHaveCSS("opacity", "1");
        const img = paso.locator(".hi-lamina img").locator("visible=true").first();
        await expect.poll(() => img.evaluate((e: HTMLImageElement) => e.complete && e.naturalWidth)).toBeGreaterThan(300);
    }
    await expect(lienzo(page)).toHaveCount(0);
    for (const n of await page.locator(".hi-mapa a").all()) await expect(n).toBeVisible();
});

test("pausar el movimiento a mitad de camino devuelve las láminas sin mover la página", async ({ page }) => {
    await page.goto("/"); await viva(page); await irA(page, 2);
    const alto = () => page.locator("#historia .hi-pasos > li").nth(2).evaluate((e) => e.getBoundingClientRect().top), antes = await alto();
    await page.evaluate(() => { document.documentElement.dataset.pausa = "1"; dispatchEvent(new Event("movimiento")); });
    await expect(lienzo(page)).toHaveCount(0); await expect(historia(page)).not.toHaveAttribute("data-viva", "");
    expect(Math.abs((await alto()) - antes), "lo que se estaba leyendo no se corre").toBeLessThan(2);
});

test("«Saltar la historia» lleva a los proyectos", async ({ page }) => {
    await page.goto("/"); await irA(page, 0);
    await page.getByRole("link", { name: "Saltar la historia" }).click();
    await expect(page).toHaveURL(/#proyectos$/);
    await expect(page.locator("#pr-titulo")).toBeInViewport();
});

test("el botón deshace la esquina en partículas y vuelve a armarse", async ({ page }) => {
    test.slow();
    await page.goto("/");
    const c = page.locator("canvas.esquina"); await expect(c).toHaveAttribute("data-estado", "lista", { timeout: 30_000 });
    await page.getByRole("button", { name: /en partículas/ }).click();
    await expect(c).not.toHaveAttribute("data-fase", "solida", { timeout: 10_000 });
    await expect(c).toHaveAttribute("data-fase", "solida", { timeout: 30_000 });
});
