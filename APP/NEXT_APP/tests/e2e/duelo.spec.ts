import { expect, test, type Browser, type Page } from "@playwright/test";
import { salas } from "./sala-de-prueba";

/**
 * Los cinco juegos de tablero de a dos en el mismo equipo y por enlace: los turnos, lo que ve cada lado, rendirse, la
 * revancha, recargar a media partida, y que la partida contra el bot siga donde quedó.
 */
test.use({ serviceWorkers: "block" });

const estado = (p: Page) => p.locator(".pt-estado");
const fin = (p: Page) => p.getByRole("dialog");
const modo = (p: Page, nombre: string) => p.getByRole("radio", { name: nombre, exact: true }).check({ force: true });
const quieta = (p: Page) => expect(p.locator("html")).not.toHaveAttribute("data-crece");
const boton = (p: Page, inicio: string) => p.locator(".pt-mesa").getByRole("button", { name: new RegExp(`^${inicio}`) });
/** Toca, en orden, las casillas que empiezan con esos nombres. */
async function tocar(p: Page, ...nombres: string[]) { await quieta(p); for (const n of nombres) await boton(p, n).click(); }

interface Caso {
    slug: string; nombre: string; casillas: number;
    /** Cuatro jugadas, una por lado: qué se toca y cómo se ve después desde el lado que jugó y desde el otro. */
    jugadas: { toca: string[]; mia: [string, RegExp]; suya: [string, RegExp] }[];
}
const g = (f: number, c: number) => `Fila ${f}, columna ${c}:`;
const CASOS: Caso[] = [
    { slug: "gato", nombre: "Gato", casillas: 9, jugadas: [
        { toca: [g(2, 2)], mia: [g(2, 2), /: X$/], suya: [g(2, 2), /: X$/] }, { toca: [g(1, 1)], mia: [g(1, 1), /: O$/], suya: [g(1, 1), /: O$/] },
        { toca: [g(1, 2)], mia: [g(1, 2), /: X$/], suya: [g(1, 2), /: X$/] }, { toca: [g(3, 2)], mia: [g(3, 2), /: O$/], suya: [g(3, 2), /: O$/] },
    ] },
    { slug: "cuatro-en-linea", nombre: "Cuatro en línea", casillas: 7, jugadas: [
        { toca: ["Columna 4,"], mia: ["Columna 4,", /quedan 5/], suya: ["Columna 4,", /quedan 5/] }, { toca: ["Columna 4,"], mia: ["Columna 4,", /quedan 4/], suya: ["Columna 4,", /quedan 4/] },
        { toca: ["Columna 1,"], mia: ["Columna 1,", /quedan 5/], suya: ["Columna 1,", /quedan 5/] }, { toca: ["Columna 7,"], mia: ["Columna 7,", /quedan 5/], suya: ["Columna 7,", /quedan 5/] },
    ] },
    { slug: "damas", nombre: "Damas", casillas: 64, jugadas: [
        { toca: ["c3,", "d4,"], mia: ["d4,", /tu peón/], suya: ["d4,", /peón de tu rival/] }, { toca: ["b6,", "a5,"], mia: ["a5,", /tu peón/], suya: ["a5,", /peón de tu rival/] },
        { toca: ["g3,", "h4,"], mia: ["h4,", /tu peón/], suya: ["h4,", /peón de tu rival/] }, { toca: ["h6,", "g5,"], mia: ["g5,", /tu peón/], suya: ["g5,", /peón de tu rival/] },
    ] },
    { slug: "reversi", nombre: "Reversi", casillas: 64, jugadas: [
        { toca: ["d3,"], mia: ["d4,", /tuya/], suya: ["d4,", /de tu rival/] }, { toca: ["c3,"], mia: ["c3,", /tuya/], suya: ["c3,", /de tu rival/] },
        { toca: ["c4,"], mia: ["c4,", /tuya/], suya: ["c4,", /de tu rival/] }, { toca: ["e3,"], mia: ["e3,", /tuya/], suya: ["e3,", /de tu rival/] },
    ] },
    { slug: "ajedrez", nombre: "Ajedrez", casillas: 64, jugadas: [
        { toca: ["e2,", "e4,"], mia: ["e4,", /peón blanco/], suya: ["e4,", /peón blanco/] }, { toca: ["e7,", "e5,"], mia: ["e5,", /peón negro/], suya: ["e5,", /peón negro/] },
        { toca: ["g1,", "f3,"], mia: ["f3,", /caballo blanco/], suya: ["f3,", /caballo blanco/] }, { toca: ["b8,", "c6,"], mia: ["c6,", /caballo negro/], suya: ["c6,", /caballo negro/] },
    ] },
];

async function silencio(p: Page) { await p.route("**/api/analytics**", (r) => r.fulfill({ status: 204 })); }

/** Dos equipos en la misma sala, con la partida recién abierta. */
async function sentados(browser: Browser, slug: string) {
    const sentar = salas(slug), a = await browser.newContext({ serviceWorkers: "block" }), b = await browser.newContext({ serviceWorkers: "block" }); await sentar(a); await sentar(b);
    const uno = await a.newPage(), dos = await b.newPage(); await silencio(uno); await silencio(dos);
    await uno.goto(`/juegos/${slug}`); await modo(uno, "Por enlace"); await uno.getByRole("button", { name: "Crear una sala" }).click();
    const codigo = (await uno.locator(".pt-codigo output").innerText()).replace(/\s/g, "");
    await dos.goto(`/juegos/${slug}?sala=${codigo}`); await expect(estado(dos)).toHaveText("Te invitaron a jugar"); await dos.getByRole("button", { name: "Entrar a jugar" }).click();
    await expect(estado(uno)).toHaveText("Ya pueden empezar", { timeout: 15_000 }); await expect(estado(dos)).toHaveText("Adentro. Falta que empiece quien creó la sala");
    await uno.getByRole("button", { name: "Empezar", exact: true }).click();
    for (const p of [uno, dos]) { await expect(p.locator(".pt-mesa")).not.toHaveAttribute("inert"); await quieta(p); }
    return { uno, dos, cerrar: async () => { await a.close(); await b.close(); } };
}

for (const c of CASOS) test.describe(c.nombre, () => {
    test("de a dos: se juega por turnos en el mismo equipo y la partida contra el bot no se pierde", async ({ page }) => {
        await silencio(page); await page.goto(`/juegos/${c.slug}`);
        await expect(page.locator(".pt-mesa button")).toHaveCount(c.casillas + (c.slug === "ajedrez" ? 1 : 0));
        await modo(page, "De a dos");
        await expect(page.locator(".pt-mesa button")).toHaveCount(c.casillas);
        await expect(page.getByRole("radiogroup", { name: "Nivel del bot" }).or(page.getByRole("group", { name: "Nivel del bot" }))).toHaveCount(0);
        const quienes: string[] = [];
        for (const j of c.jugadas) { quienes.push(await estado(page).innerText()); await tocar(page, ...j.toca); await expect(boton(page, j.mia[0])).not.toHaveAccessibleName(/vac[ií]a|libre/); }
        expect(quienes[0]).toBe(quienes[2]); expect(quienes[1]).toBe(quienes[3]); expect(quienes[0]).not.toBe(quienes[1]);
        // Deshacer quita una sola jugada, y el turno vuelve a quien la hizo.
        await page.getByRole("button", { name: "Deshacer" }).click(); await expect(estado(page)).toHaveText(quienes[3]!);
        await page.reload(); await expect(page.getByRole("radio", { name: "Contra el bot", exact: true })).toBeChecked();
        await modo(page, "De a dos"); await expect(estado(page)).toHaveText(quienes[3]!);
    });

    test("por enlace: los dos ven las mismas jugadas, quien recarga la recupera, y hay revancha", async ({ browser }) => {
        test.setTimeout(90_000);
        const { uno, dos, cerrar } = await sentados(browser, c.slug), lados = [uno, dos];
        for (const [k, j] of c.jugadas.entries()) {
            const quien = lados[k % 2]!, otro = lados[1 - (k % 2)]!;
            await expect(estado(quien)).toHaveText(/^Te toca/); await expect(estado(otro)).not.toHaveText(/^Te toca/);
            await tocar(quien, ...j.toca);
            await expect(boton(quien, j.mia[0])).toHaveAccessibleName(j.mia[1]); await expect(boton(otro, j.suya[0])).toHaveAccessibleName(j.suya[1]);
        }
        // Recargar: el enlace lleva el código, se vuelve a entrar y la partida sigue donde iba.
        await dos.reload(); await dos.getByRole("button", { name: "Entrar a jugar" }).click();
        for (const j of c.jugadas.slice(-1)) await expect(boton(dos, j.mia[0])).toHaveAccessibleName(j.mia[1], { timeout: 15_000 });
        await expect(estado(uno)).toHaveText(/^Te toca/); await quieta(dos);
        // Rendirse pide confirmación, y los dos lados lo cuentan al revés.
        await dos.getByRole("button", { name: "Rendirse" }).click(); await dos.getByRole("button", { name: "Seguir jugando" }).click(); await expect(fin(dos)).toBeHidden();
        await dos.getByRole("button", { name: "Rendirse" }).click(); await dos.getByRole("button", { name: "Sí, me rindo" }).click();
        await expect(fin(dos)).toContainText("Te rendiste."); await expect(fin(uno)).toContainText("Tu rival se rindió."); await expect(fin(uno).getByRole("heading")).toHaveText("Ganaste");
        await expect(uno.locator(".pt-marcador dd").first()).toHaveText("1"); await expect(dos.locator(".pt-marcador dd").nth(1)).toHaveText("1");
        // La pide quien no creó la sala; ahora le toca partir a su lado.
        await fin(dos).getByRole("button", { name: "Pedir la revancha" }).click();
        for (const p of lados) await expect(fin(p)).toBeHidden({ timeout: 10_000 });
        await expect(estado(dos)).toHaveText(/^Te toca/); await expect(estado(uno)).not.toHaveText(/^Te toca/);
        await cerrar();
    });
});

test("contra el bot, de a dos y otra vez contra el bot: cada partida queda donde iba", async ({ page }) => {
    await silencio(page); await page.goto("/juegos/gato"); await expect(page.locator(".pt")).toBeVisible(); await modo(page, "Fácil");
    await tocar(page, g(2, 2)); await expect(estado(page)).toHaveText(/^Te toca/, { timeout: 8000 });
    const fichas = () => page.locator(".gt-casilla > svg").count(); expect(await fichas()).toBe(2);
    await modo(page, "De a dos"); expect(await fichas()).toBe(0); await tocar(page, g(1, 1)); await expect(boton(page, g(1, 1))).toHaveAccessibleName(/: X$/);
    await modo(page, "Contra el bot"); expect(await fichas()).toBe(2); await expect(boton(page, g(2, 2))).toHaveAccessibleName(/: X$/);
});

test("una opción tocada antes de que el juego responda no se pierde", async ({ page }) => {
    await silencio(page);
    // El código del juego llega tarde, como en un teléfono lento: la página ya se ve y ya se puede tocar.
    let soltar = () => {}; const espera = new Promise<void>((ok) => { soltar = ok; });
    await page.route("**/_next/static/**/*.js", async (r) => { await espera; await r.continue(); });
    await page.goto("/juegos/gato", { waitUntil: "commit" }); await page.getByRole("radio", { name: "De a dos", exact: true }).click({ force: true }); soltar();
    await expect(estado(page)).toHaveText("Juega el jugador 1. Va con X.", { timeout: 15_000 }); await expect(page.getByRole("radio", { name: "De a dos", exact: true })).toBeChecked();
});

test("de a dos el marcador es de cada jugador y se turnan para partir", async ({ page }) => {
    await silencio(page); await page.goto("/juegos/gato"); await modo(page, "De a dos");
    await tocar(page, g(1, 1), g(2, 1), g(1, 2), g(2, 2), g(1, 3));
    await expect(fin(page).getByRole("heading")).toHaveText("Ganó el jugador 1");
    await fin(page).getByRole("button", { name: "Jugar otra" }).click();
    await expect(page.locator(".pt-marcador")).toContainText("Jugador 1 (X)1"); await expect(estado(page)).toHaveText(/O\.$/);
});

test("en el tablero de quien entra invitado, su color va abajo", async ({ browser }) => {
    for (const [slug, propia] of [["damas", "h8,"], ["ajedrez", "h8,"]] as const) {
        const { uno, dos, cerrar } = await sentados(browser, slug), y = async (p: Page) => (await boton(p, propia).boundingBox())!.y - (await p.locator(".pt-mesa").boundingBox())!.y;
        expect(await y(dos)).toBeGreaterThan((await y(uno)) + 100); await cerrar();
    }
});

test("si el rival se va, se avisa y la partida lo espera", async ({ browser }) => {
    const { uno, dos, cerrar } = await sentados(browser, "gato");
    await tocar(uno, g(2, 2)); await expect(boton(dos, g(2, 2))).toHaveAccessibleName(/: X$/);
    const url = dos.url(); await dos.goto("about:blank");
    await expect(estado(uno)).toHaveText("Tu rival perdió la conexión. La partida lo espera.", { timeout: 20_000 });
    await dos.goto(url); await dos.getByRole("button", { name: "Entrar a jugar" }).click();
    await expect(estado(dos)).toHaveText(/^Te toca/, { timeout: 15_000 }); await expect(boton(dos, g(2, 2))).toHaveAccessibleName(/: X$/);
    await cerrar();
});

test("un código que no existe lo dice y deja crear otra sala", async ({ page, context }) => {
    await salas("damas")(context); await silencio(page); await page.goto("/juegos/damas?sala=K7M2QX");
    await page.getByRole("button", { name: "Entrar a jugar" }).click();
    await expect(estado(page)).toHaveText("Esa sala no existe o ya se cerró.", { timeout: 15_000 });
    await expect(page.getByRole("button", { name: "Crear la sala aquí" })).toBeVisible();
});

test("en un teléfono, el juego por enlace no se sale por los lados", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, serviceWorkers: "block" }), page = await ctx.newPage(); await silencio(page);
    for (const c of CASOS) for (const m of ["De a dos", "Por enlace"]) {
        await page.goto(`/juegos/${c.slug}`); await modo(page, m);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${c.slug}, ${m}`).toBeLessThanOrEqual(0);
    }
    await ctx.close();
});
