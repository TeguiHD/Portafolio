import { expect, test, type Page } from "@playwright/test";

/**
 * Jugar a toda la ventana: al empezar, el juego crece hasta los bordes y al volver la página está donde estaba. Se prueba
 * igual para los tableros (crece el juego entero, con su panel) y para las escenas (crece la cancha, la mesa o el cielo).
 */
const TABLEROS = ["gato", "cuatro-en-linea", "damas", "reversi", "sudoku", "buscaminas", "empalme", "colectivo", "la-feria", "comuna", "ajedrez", "cinco-letras", "solitario", "batalla-naval", "garabato", "bachillerato", "antes-o-despues"];
const ESCENAS = ["pichanga", "taca-taca", "guerra-de-agua", "pool", "rayuela", "dudo", "carioca", "volantines"];
const llena = (page: Page) => page.locator("[data-llena]:popover-open");
const quieta = (page: Page) => expect(page.locator("html[data-crece]")).toHaveCount(0);

async function cubre(page: Page) {
    await expect(llena(page)).toHaveCount(1); await quieta(page);
    const [caja, w, h] = await llena(page).evaluate((e) => { const r = e.getBoundingClientRect(); return [[r.left, r.top, r.right, r.bottom].map(Math.round), document.documentElement.clientWidth, innerHeight] as const; });
    expect(caja).toEqual([0, 0, w, h]);
}
/** Nada sobresale a lo ancho y lo que se juega se ve entero, sin desplazar. */
async function cabe(page: Page, que: string) {
    const m = await page.evaluate((sel) => {
        const l = document.querySelector<HTMLElement>("[data-llena]")!, t = l.querySelector<HTMLElement>(sel) ?? l, r = t.getBoundingClientRect();
        return { sobra: l.scrollWidth - l.clientWidth, izq: r.left, der: innerWidth - r.right, arriba: r.top, abajo: innerHeight - r.bottom, area: (r.width * r.height) / (innerWidth * innerHeight), lado: r.width };
    }, que);
    expect(m.sobra).toBeLessThanOrEqual(0); expect(Math.min(m.izq, m.der, m.arriba)).toBeGreaterThanOrEqual(-1);
    return m;
}

for (const slug of TABLEROS) test(`${slug}: desde «Jugar» llena la ventana con su tablero entero, y se vuelve`, async ({ page }) => {
    const errores: string[] = []; page.on("pageerror", (e) => errores.push(e.message));
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(`/juegos/${slug}`); const antes = (await page.locator(".pt-tablero").boundingBox())!;
    await page.goto("/juegos"); await page.locator(`a.jg-tarjeta[href="/juegos/${slug}#jugar"]`).click();
    await cubre(page); expect(new URL(page.url()).pathname + new URL(page.url()).hash).toBe(`/juegos/${slug}`);
    const m = await cabe(page, ".pt-tablero");
    expect(m.abajo).toBeGreaterThanOrEqual(-1); 
    // Garabato y Bachillerato ya se ven casi al máximo en la página, y la línea de Antes o después crece con las cartas, no con la ventana.
    if (!["garabato", "bachillerato", "antes-o-despues"].includes(slug)) expect(m.lado * (768 - m.arriba - m.abajo)).toBeGreaterThan(antes.width * antes.height * 1.15);
    await page.getByRole("button", { name: "Volver a la página" }).click();
    await expect(llena(page)).toHaveCount(0); await quieta(page);
    expect(Math.abs((await page.locator(".pt-tablero").boundingBox())!.width - antes.width)).toBeLessThan(2);
    expect(errores).toEqual([]);
});

for (const slug of ESCENAS) test(`${slug}: «Empezar» llena la ventana; Escape vuelve a la página donde estaba`, async ({ page }) => {
    const errores: string[] = []; page.on("pageerror", (e) => errores.push(e.message));
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(`/juegos/${slug}`); await page.waitForLoadState("networkidle");
    const empezar = page.getByRole("button", { name: "Empezar", exact: true }); await empezar.scrollIntoViewIfNeeded();
    const y = await page.evaluate(() => scrollY), escena = page.locator("[data-momento]").first();
    await empezar.click(); await cubre(page);
    await expect(escena).toHaveAttribute("data-momento", "jugando"); await expect(escena).toBeFocused();
    await page.keyboard.press("Escape");
    if (!["pool", "rayuela", "dudo", "carioca"].includes(slug)) { await expect(escena).toHaveAttribute("data-momento", "pausa"); await page.keyboard.press("Escape"); }
    await expect(llena(page)).toHaveCount(0); await quieta(page);
    expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThan(3); await expect(escena).toBeFocused();
    expect(errores).toEqual([]);
});

// El velo de la pausa es oscuro en los dos temas: el botón de salir va siempre en claro.
for (const slug of ["pichanga", "taca-taca", "guerra-de-agua", "volantines"]) test(`${slug}: en pausa y con tema claro, el botón de salir se lee`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("tema", "claro"));
    await page.goto(`/juegos/${slug}`); await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Empezar", exact: true }).click(); await cubre(page); await page.keyboard.press("Escape");
    const salir = page.getByRole("button", { name: /^Salir/ }); await expect(salir).toBeVisible();
    const tinta = await salir.evaluate((b) => { const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!; c.fillStyle = getComputedStyle(b).color; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data.slice(0, 3)]; });
    expect(Math.min(...tinta)).toBeGreaterThan(200);
});

test("sin venir de «Jugar», crece con la primera jugada; si la persona lo achica, no vuelve a crecer solo", async ({ page }) => {
    await page.goto("/juegos/gato"); await page.waitForLoadState("networkidle");
    await expect(llena(page)).toHaveCount(0);
    await page.getByRole("gridcell").nth(4).click(); await cubre(page);
    await expect(page.getByRole("button", { name: "Pantalla completa" })).toHaveCount(0);
    await page.keyboard.press("Escape"); await expect(llena(page)).toHaveCount(0); await quieta(page);
    await page.getByRole("button", { name: "Partida nueva" }).click(); await page.getByRole("gridcell").first().click();
    await page.waitForTimeout(400); await expect(llena(page)).toHaveCount(0);
    await page.getByRole("button", { name: "Pantalla completa" }).click(); await cubre(page);
    expect(await page.evaluate(() => !!document.activeElement?.closest("[data-llena]"))).toBe(true);
});

test("a toda la ventana, tocar una parte vacía no lo achica ni pierde el siguiente clic", async ({ page }) => {
    test.setTimeout(90_000); // Abre todos los tableros: con el equipo ocupado no alcanza en 30 s.
    for (const slug of TABLEROS) {
        await page.goto(`/juegos/${slug}#jugar`); await expect(llena(page), slug).toHaveCount(1); await quieta(page);
        await page.mouse.click(4, 716); await page.waitForTimeout(150); await expect(llena(page), slug).toHaveCount(1); await quieta(page);
    }
    // Un clic veloz sobre el dibujo de una opción, sin esperar a que el puntero se quede quieto.
    await page.goto("/juegos/gato#jugar"); await expect(llena(page)).toHaveCount(1); await quieta(page); await page.getByRole("gridcell").nth(4).focus();
    const c = (await page.getByRole("radio", { name: "De a dos", exact: true }).boundingBox())!; await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2); await page.mouse.down(); await page.mouse.up();
    await expect(page.getByRole("radio", { name: "De a dos", exact: true })).toBeChecked(); await expect(llena(page)).toHaveCount(1);
});

test("una segunda pulsación mientras crece no juega otra casilla", async ({ page }) => {
    await page.goto("/juegos/buscaminas"); await page.waitForLoadState("networkidle");
    const c = (await page.locator(".pt-tablero").boundingBox())!;
    await page.mouse.dblclick(c.x + c.width * 0.3, c.y + c.height * 0.6); await cubre(page);
    await expect(page.locator("dialog[open]")).toHaveCount(0);
});

test("con menos movimiento el cambio es inmediato", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/juegos/damas#jugar"); await expect(llena(page)).toHaveCount(1); await expect(page.locator("html[data-crece]")).toHaveCount(0);
    await page.keyboard.press("Escape"); await expect(llena(page)).toHaveCount(0);
});

for (const [nombre, width, height] of [["ventana chica", 620, 480], ["teléfono", 390, 844], ["teléfono acostado", 844, 390], ["tableta", 820, 1180], ["cine", 3840, 2160], ["reloj", 240, 280]] as const)
    test(`cabe en ${nombre} (${width}×${height})`, async ({ page }) => {
        test.setTimeout(90_000); await page.setViewportSize({ width, height });
        for (const slug of ["cuatro-en-linea", "sudoku", "la-feria", "cinco-letras", "solitario", "batalla-naval", "garabato", "bachillerato", "pichanga", "guerra-de-agua", "pool", "rayuela", "dudo", "carioca"]) {
            await page.goto(`/juegos/${slug}#jugar`);
            if (ESCENAS.includes(slug)) await page.getByRole("button", { name: "Empezar", exact: true }).click();
            await cubre(page); const m = await cabe(page, ".pt-tablero");
            if (ESCENAS.includes(slug)) expect(m.area).toBeGreaterThan(0.99);
            // En pantallas anchas, el tablero ocupa casi todo el alto; en las altas, casi todo el ancho.
            else if (width > 300) expect(Math.max(m.lado / width, 1 - (m.arriba + Math.max(0, m.abajo)) / height), slug).toBeGreaterThan(0.62);
        }
    });

test("dentro del modo escritorio la ventana ya es el juego: no crece", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto("/escritorio?abrir=juegos/gato"); await page.getByRole("gridcell").nth(4).click();
    await page.waitForTimeout(400); await expect(llena(page)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Pantalla completa" })).toHaveCount(0);
});

// En pantallas táctiles el sitio da 44 px a los botones: el sudoku y el ajedrez llegaron a cortar su última fila por eso.
for (const [width, height] of [[320, 640], [360, 740], [390, 844], [844, 390], [820, 1180]] as const)
    test(`con el dedo, las casillas caben en su tablero (${width}×${height})`, async ({ browser }) => {
        test.setTimeout(90_000);
        const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true }), page = await ctx.newPage();
        for (const slug of ["sudoku", "ajedrez", "buscaminas", "damas", "reversi", "cuatro-en-linea"]) for (const cola of ["", "#jugar"]) {
            await page.goto("about:blank"); await page.goto(`/juegos/${slug}${cola}`); await expect(page.locator(".pt-tablero button").first()).toBeAttached();
            if (cola) await expect(page.locator(".pt[data-llena]")).toHaveCount(1);
            await expect(page.locator("html[data-crece]")).toHaveCount(0);
            const sobra = await page.evaluate(() => {
                const T = document.querySelector(".pt-tablero")!.getBoundingClientRect(), W = document.documentElement.clientWidth;
                const casillas = [...document.querySelectorAll('.pt-tablero button:is([class$="-celda"], [class$="-casilla"], [class$="-columna"])')].map((e) => e.getBoundingClientRect());
                const panel = [...document.querySelectorAll(".pt-panel *")].map((e) => e.getBoundingClientRect()).filter((q) => q.width);
                return { cuantas: casillas.length, tablero: Math.max(-T.left, T.right - W), casillas: Math.max(...casillas.map((q) => Math.max(q.right - T.right, q.bottom - T.bottom))), panel: Math.max(...panel.map((q) => q.right - W)) };
            });
            expect(sobra.cuantas, slug).toBeGreaterThan(6);
            for (const k of ["tablero", "casillas", "panel"] as const) expect(sobra[k], `${slug}${cola}: ${k}`).toBeLessThanOrEqual(1.5);
        }
        await ctx.close();
    });

for (const [ancho, alto] of [[390, 844], [844, 390], [320, 568]] as const) for (const juego of ["pichanga", "taca-taca", "guerra-de-agua", "pool", "rayuela", "dudo", "carioca"]) test(`${juego} por enlace a ${ancho} × ${alto}: la tarjeta de la sala cabe en la cancha`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: ancho, height: alto }, hasTouch: true, isMobile: true }), page = await ctx.newPage();
    await page.goto(`/juegos/${juego}?sala=ABC234`); const tarjeta = page.locator(".pt-previa"); await expect(tarjeta).toBeVisible();
    // El marcador en cero no se asoma detrás de la tarjeta (en el Pool la regla vivía en una hoja que no carga).
    await expect(page.locator(".pi-tanteo, .po-tanteo, .ra-tanteo, .du-gente").first()).toBeHidden();
    for (const paso of ["invitado", "crear"]) {
        if (paso === "crear") { await page.goto(`/juegos/${juego}#jugar`); await page.getByRole("radio", { name: "Por enlace" }).check(); await expect(tarjeta).toBeVisible(); }
        expect(await tarjeta.evaluate((t) => { const c = t.parentElement!.getBoundingClientRect(), r = t.getBoundingClientRect(); return r.top >= c.top - 1 && r.bottom <= c.bottom + 1 && r.left >= c.left - 1 && r.right <= c.right + 1; }), paso).toBe(true);
    }
    await ctx.close();
});

/** Pierde la tarjeta de video como lo hace el navegador (memoria, controlador que se reinicia) y, si se pide, la devuelve. */
const perderGrafica = (page: Page, vuelve: boolean) => page.locator("[data-momento] > canvas").first().evaluate((c: HTMLCanvasElement, v) => { const e = c.getContext("webgl2")!.getExtension("WEBGL_lose_context")!; e.loseContext(); if (v) setTimeout(() => e.restoreContext(), 300); }, vuelve);
for (const juego of ["pool", "rayuela", "dudo", "taca-taca"]) test(`${juego}: si la tarjeta de video se pierde y vuelve, la mesa se dibuja sola`, async ({ page }) => {
    const lienzo = page.locator("[data-momento] > canvas").first(), error = page.getByText("No se pudo dibujar la mesa en 3D"), pintando = () => lienzo.evaluate((c: HTMLCanvasElement) => { const g = c.getContext("webgl2"); return !!g && !g.isContextLost() && g.getParameter(g.CURRENT_PROGRAM) !== null; });
    await page.goto(`/juegos/${juego}`); await expect.poll(pintando, { timeout: 15_000 }).toBe(true);
    await perderGrafica(page, true); await expect.poll(pintando, { timeout: 6_000 }).toBe(true); await page.waitForTimeout(1800); await expect(error).toHaveCount(0);
    // Si no vuelve, se dice.
    await perderGrafica(page, false); await expect(error).toBeVisible({ timeout: 6_000 }); await expect(page.getByRole("button", { name: "Reintentar" })).toBeVisible();
});
