import { expect, test, type BrowserContext, type Page } from "@playwright/test";
// @ts-expect-error La sala de prueba es JavaScript sin tipos: corre el código real del Worker en memoria.
import { mesa } from "../../../../infra/salas/mesa-de-prueba.mjs";

/** Pichanga en la página: contra el bot, de a dos, por enlace (con la sala real del Worker, en memoria) y en el teléfono. */
const RUTA = "/juegos/pichanga";
const cancha = (p: Page) => p.getByRole("group", { name: /^Cancha/ });
const estado = (p: Page) => p.locator(".pt-estado");
const reloj = (p: Page) => p.locator(".pi-tanteo time");
const segundos = async (p: Page) => { const [m, s] = (await reloj(p).textContent())!.split(":").map(Number); return m! * 60 + s!; };
async function abrir(p: Page, busca = "") { await p.goto(RUTA + busca); await expect(p.getByRole("group", { name: "Cómo jugar" })).toBeVisible(); }

type Punta = { alEnviar: (t: string) => void; alCerrar: (codigo: number, motivo: string) => void; recibido: string[]; cierre: { codigo: number; motivo: string } | null };
/** Todas las páginas de la prueba comparten una sala por código, como en producción. */
function salas() {
    const mesas = new Map<string, ReturnType<typeof mesa>>();
    return async (ctx: BrowserContext) => ctx.routeWebSocket(/\/salas\/pichanga\//, async (ws) => {
        const u = new URL(ws.url()), codigo = u.pathname.split("/").pop()!, m = mesas.get(codigo) ?? mesa();
        mesas.set(codigo, m);
        const antes: string[] = []; let punta: Punta | null = null;
        ws.onMessage((t) => { if (punta) m.decir(punta, String(t)); else antes.push(String(t)); });
        ws.onClose(() => { if (punta) void m.salir(punta); });
        const w: Punta = await m.entrar(u.searchParams.get("clave"), u.search.replace(/^\?clave=[^&]+/, ""));
        for (const t of w.recibido) ws.send(t);
        w.alEnviar = (t) => ws.send(t); w.alCerrar = (code, reason) => void ws.close({ code, reason });
        if (w.cierre) { await ws.close({ code: w.cierre.codigo, reason: w.cierre.motivo }); return; }
        punta = w; for (const t of antes) m.decir(w, t);
    });
}

test("contra el bot: empieza, corre el reloj, las teclas no mueven la página y se puede pausar", async ({ page }) => {
    await abrir(page);
    await page.getByRole("button", { name: "Empezar" }).click();
    await expect(estado(page)).toHaveText("En juego");
    await expect(cancha(page)).toBeFocused();
    await page.waitForTimeout(400);
    const y = await page.evaluate(() => scrollY);
    for (const t of ["Space", "ArrowDown", "ArrowDown"]) { await page.keyboard.down(t); await page.waitForTimeout(120); await page.keyboard.up(t); }
    expect(await page.evaluate(() => scrollY)).toBe(y);
    await expect.poll(() => segundos(page), { timeout: 8000 }).toBeLessThan(119);
    await page.keyboard.press("KeyP");
    await expect(estado(page)).toHaveText("En pausa");
    const parado = await reloj(page).textContent();
    await page.waitForTimeout(1300);
    await expect(reloj(page)).toHaveText(parado!);
    await page.getByRole("button", { name: "Seguir" }).click();
    await expect(estado(page)).toHaveText("En juego");
    // Al salir de la cancha con el teclado, se pausa sola.
    await page.getByRole("checkbox", { name: "Sonido" }).focus();
    await expect(estado(page)).toHaveText("En pausa");
});

test("un partido completo: termina, lo dice, lo cuenta en el marcador y ofrece la revancha", async ({ page }) => {
    test.setTimeout(120_000);
    await page.clock.install();
    await abrir(page);
    await page.getByRole("radio", { name: "Difícil" }).check({ force: true });
    await page.getByRole("button", { name: "Empezar" }).click();
    // Sin tocar nada, el bot difícil gana antes de los dos minutos.
    for (let i = 0; i < 40 && (await estado(page).textContent()) !== "Perdiste"; i++) await page.clock.runFor(5000);
    await expect(estado(page)).toHaveText("Perdiste");
    await expect(page.locator(".pt-anuncio")).toHaveText(/^Terminó\. Perdiste \d a \d\.$/);
    await expect(page.locator(".pi-cuenta div", { hasText: "Perdidos" }).locator("dd")).toHaveText("1");
    await page.getByRole("button", { name: "La revancha" }).click();
    await expect(estado(page)).toHaveText("En juego");
    await expect(page.locator(".pi-tanteo b").first()).toHaveText("0");
});

test("el nivel y el sonido quedan guardados", async ({ page }) => {
    await abrir(page);
    await page.getByRole("radio", { name: "Medio" }).check({ force: true });
    await page.getByRole("checkbox", { name: "Sonido" }).uncheck();
    await page.reload();
    await expect(page.getByRole("radio", { name: "Medio" })).toBeChecked();
    await expect(page.getByRole("checkbox", { name: "Sonido" })).not.toBeChecked();
});

test("de a dos en el mismo equipo: turquesa contra naranjo", async ({ page }) => {
    await abrir(page);
    await page.getByRole("radio", { name: "De a dos", exact: true }).check({ force: true });
    await page.getByRole("button", { name: "Empezar" }).click();
    await expect(page.locator(".pi-tanteo")).toContainText("Turquesa");
    await expect(page.locator(".pi-tanteo")).toContainText("Naranjo");
    await expect(estado(page)).toHaveText("En juego");
});

test("por enlace: dos personas entran a la misma sala y juegan el mismo partido", async ({ browser }) => {
    const sentar = salas(), a = await browser.newContext(), b = await browser.newContext();
    await sentar(a); await sentar(b);
    const uno = await a.newPage(), dos = await b.newPage();
    await abrir(uno);
    await uno.getByRole("radio", { name: "Por enlace" }).check({ force: true });
    await uno.getByRole("button", { name: "Crear una sala" }).click();
    await expect(estado(uno)).toHaveText("Comparte el enlace y espera a que lleguen");
    await expect(uno).toHaveURL(/\?sala=[2-9A-HJKMNP-Z]{6}$/);
    const busca = new URL(uno.url()).search;
    // Quien recibe el enlace llega con el código puesto y decide entrar.
    await abrir(dos, busca);
    await dos.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(estado(dos)).toHaveText("Adentro. Falta que empiece quien creó la sala");
    await expect(estado(uno)).toHaveText("Ya pueden empezar");
    await uno.getByRole("button", { name: "Empezar" }).click();
    await expect(estado(dos)).toHaveText("En juego");
    await expect.poll(() => segundos(dos), { timeout: 10_000 }).toBeLessThan(118);
    expect(Math.abs((await segundos(uno)) - (await segundos(dos)))).toBeLessThanOrEqual(1);
    // Si quien lleva el partido se va, el otro se entera.
    await a.close();
    await expect(estado(dos)).toHaveText("Quien creó la sala perdió la conexión", { timeout: 20_000 });
    await b.close();
});

test("por enlace: un código mal escrito y una sala que no existe se explican", async ({ page, context }) => {
    await salas()(context);
    await abrir(page);
    await page.getByRole("radio", { name: "Por enlace" }).check({ force: true });
    const campo = page.getByLabel("¿Te invitaron? Escribe el código");
    // El panel no se sale por la derecha con el formulario abierto.
    const panel = (await page.locator(".pt-panel").boundingBox())!, entrar = (await page.getByRole("button", { name: "Entrar", exact: true }).boundingBox())!;
    expect(entrar.x + entrar.width).toBeLessThanOrEqual(panel.x + panel.width + 1); expect(panel.x + panel.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    await campo.fill("hola"); await campo.press("Enter");
    await expect(page.getByText("El código tiene seis letras y números, como K7M 2QX.")).toBeVisible();
    await campo.fill("k7m 2qx"); await campo.press("Enter");
    await expect(page.getByRole("alert").filter({ hasText: "Esa sala no existe o ya se cerró." })).toBeVisible();
});

for (const [nombre, viewport] of [["parado", { width: 360, height: 740 }], ["acostado", { width: 740, height: 360 }]] as const) {
    test(`teléfono ${nombre}: la cancha llena la pantalla, se juega con los dedos y se puede salir`, async ({ browser }) => {
        const ctx = await browser.newContext({ viewport, hasTouch: true, isMobile: true }), page = await ctx.newPage();
        await abrir(page);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
        await page.getByRole("button", { name: "Empezar" }).tap();
        await expect(estado(page)).toHaveText("En juego");
        const caja = (await cancha(page).boundingBox())!;
        expect([Math.round(caja.width), Math.round(caja.height)]).toEqual([viewport.width, viewport.height]);
        for (const b of ["Patear", "Pique", "Pausa"]) {
            const c = (await page.getByRole("button", { name: b, exact: true }).boundingBox())!;
            expect(Math.min(c.width, c.height), b).toBeGreaterThanOrEqual(44);
            expect(c.x >= 0 && c.y >= 0 && c.x + c.width <= viewport.width && c.y + c.height <= viewport.height, b).toBe(true);
        }
        await page.getByRole("button", { name: "Pausa", exact: true }).tap();
        await expect(page.getByRole("button", { name: "Seguir" })).toBeVisible();
        await page.getByRole("button", { name: "Salir", exact: true }).tap();
        await expect.poll(async () => (await cancha(page).boundingBox())!.width).toBeLessThan(viewport.width);
        await ctx.close();
    });
}
