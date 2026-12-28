import { expect, test, type Page } from "@playwright/test";
import { JUEGOS } from "../../src/lib/juegos";
import { fechaChile } from "../../src/modules/juegos/comun/fecha";
import { delDia } from "../../src/modules/juegos/sudoku/motor";

/** /juegos: los retos del día (abren el del día, se encienden al resolverlos, racha y compartir) y el filtro por con quién se juega. */
test.use({ serviceWorkers: "block" });
test.beforeEach(async ({ page }) => { await page.route("**/api/analytics**", (r) => r.fulfill({ status: 204 })); });
const ampolleta = (p: Page, nombre: string) => p.locator(".rt li").filter({ hasText: nombre });

test("siete retos; el Sudoku del día se abre, se resuelve y queda encendido", async ({ page }) => {
    await page.goto("/juegos"); await expect(page.locator(".rt li")).toHaveCount(7); await expect(page.locator(".rt li[data-hecho]")).toHaveCount(0);
    await ampolleta(page, "Sudoku").getByRole("link").click(); await expect(page).toHaveURL(/\/juegos\/sudoku\?reto/);
    await expect(page.getByRole("radio", { name: "Del día" })).toBeChecked();
    // Queda a una casilla de resolverse: se escribe la última.
    const hoy = fechaChile(), { puzzle, solucion } = delDia(hoy), falta = puzzle.findIndex((v) => !v);
    await expect.poll(() => page.evaluate(() => localStorage.getItem("juegos:sudoku:partida") ?? "")).toContain(hoy);
    await page.evaluate(([valores, i]) => {
        const g = JSON.parse(localStorage.getItem("juegos:sudoku:partida")!); g.partida.valores = valores.map((v, k) => (k === i ? 0 : v)); g.partida.notas = valores.map(() => 0);
        addEventListener("pagehide", () => localStorage.setItem("juegos:sudoku:partida", JSON.stringify(g)), { once: true });
    }, [[...solucion], falta] as const);
    await page.reload(); await page.locator(".pt-tablero").getByRole("button").nth(falta).click(); await page.keyboard.press(String(solucion[falta]));
    await expect(page.getByRole("dialog")).toContainText("Resolviste el del día");
    await page.goto("/juegos"); const s = ampolleta(page, "Sudoku"); await expect(s).toHaveAttribute("data-hecho", ""); await expect(s).toContainText(/En \d+:\d\d, resuelto/);
});

test("la racha y el texto para compartir", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const hoy = fechaChile(), ayer = fechaChile(Date.parse(`${hoy}T12:00:00Z`) - 86_400_000);
    await page.addInitScript(([h, a]) => localStorage.setItem("juegos:retos", JSON.stringify({ v: 1, dias: { [a]: { comuna: "En 2 intentos" }, [h]: { comuna: "En 4 intentos", empalme: "En 6 uniones" } } })), [hoy, ayer] as const);
    await page.goto("/juegos"); await expect(page.locator(".rt li[data-hecho]")).toHaveCount(2); await expect(page.locator(".rt-pie")).toContainText("Llevas 2 días seguidos.");
    await page.locator(".rt-pie").getByRole("button", { name: "Compartir" }).click(); await expect(page.locator(".rt-pie")).toContainText("Copiado");
    const t = await page.evaluate(() => navigator.clipboard.readText()); expect(t).toContain("2 de 7\n⚫⚫💡⚫💡⚫⚫"); expect(t).toContain("Comuna: En 4 intentos"); expect(t).toContain("/juegos#hoy");
});

for (const [slug, nombre] of [["empalme", "Del día"], ["colectivo", "Del día"], ["la-feria", "La del día"], ["comuna", "La del día"]] as const) test(`desde los retos, ${slug} se abre en el del día aunque la última partida fuera otra`, async ({ page }) => {
    await page.goto(`/juegos/${slug}`); await page.locator(".pt-segmentos input").first().check({ force: true });
    await page.goto(`/juegos/${slug}?reto#jugar`); await expect(page.getByRole("radio", { name: nombre })).toBeChecked();
});

test("el filtro muestra solo los que se juegan así, con teclado y sin JavaScript", async ({ page, browser, baseURL }) => {
    const cuantos = (v: string) => JUEGOS.filter((j) => (j.con as readonly string[]).includes(v)).length, visibles = (p: Page) => p.locator(".jg-lista > li:visible");
    await page.goto("/juegos"); await expect(visibles(page)).toHaveCount(JUEGOS.length);
    for (const [v, nombre] of [["solo", "A solas"], ["bot", "Contra el bot"], ["duo", "De a dos, aquí mismo"], ["linea", "En línea"]] as const) {
        await page.getByRole("radio", { name: nombre }).check({ force: true }); await expect(visibles(page)).toHaveCount(cuantos(v)); await expect(page.locator(".jg-filtro input:checked + span small")).toHaveText(String(cuantos(v)));
    }
    await page.keyboard.press("ArrowRight"); await expect(page.getByRole("radio", { name: "Da lo mismo" })).toBeChecked(); await expect(visibles(page)).toHaveCount(JUEGOS.length);
    const ctx = await browser.newContext({ javaScriptEnabled: false, baseURL }), sin = await ctx.newPage(); await sin.goto("/juegos");
    await sin.locator('.jg-filtro input[value="duo"]').check({ force: true }); await expect(visibles(sin)).toHaveCount(cuantos("duo")); await ctx.close();
});

test("cada juego que se puede jugar con alguien ofrece ese modo en su página", async ({ page }) => {
    for (const j of JUEGOS.filter((x) => x.tipo === "propio" && x.con.includes("duo") && x.con.includes("linea"))) {
        await page.goto(`/juegos/${j.slug}`); for (const m of [j.slug === "garabato" ? "En una pantalla" : "De a dos", "Por enlace"]) await expect(page.getByRole("radio", { name: m, exact: true }), j.slug).toHaveCount(1);
    }
});
