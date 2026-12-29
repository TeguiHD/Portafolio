import { expect, test, type Page } from "@playwright/test";
import type { Lecturas, Resumen } from "../../src/modules/mapa/ambiente/resumen";
import type { Estado, PaisAhora } from "../../src/modules/mapa/planeta/tipos";

/** Aire, radiación y aguas servidas de otros países en /mapa, con datos fijos. Los lectores y las cuentas se prueban en mapa-ambiente-logica.spec.ts. */
const T = Math.floor(Date.now() / 60_000), bien = (f: string): Estado => ({ estado: "al-dia", fuente: f, respaldo: false, hasta: T - 5, dice: "" });
const BFS = { n: "Bundesamt für Strahlenschutz (BfS)", url: "https://odlinfo.bfs.de/" }, TAMESIS = { n: "Thames Water", url: "https://www.thameswater.co.uk/edm-map" };
const radiacion: Resumen = { ...bien(BFS.n), n: 2, menor: 0.06, medio: 0.1, mayor: 0.21, ayer: 0.1, redes: [BFS], paises: ["DE"] };
const vertidos: Resumen = { ...bien(TAMESIS.n), n: 1, menor: 1, medio: 1, mayor: 1, ayer: 4, sensores: 700, mudos: 12, redes: [TAMESIS], paises: ["GB"] };
const pais = (iso: string, nombre: string, caja: PaisAhora["caja"], ambiente: PaisAhora["ambiente"]): PaisAhora => ({
    hecho: T, iso, nombre, caja, ambiente, fuego: { ...bien("NASA FIRMS"), total: 0, ayer: 0, zonas: [] }, sismos: { ...bien("USGS y EMSC"), dia: 0, ayer: 0, lista: [] }, graves: { ...bien("GDACS"), lista: [] },
    cortes: { ...bien(""), estado: "sin-dato", mira: false, cerrados: 0, ayer: null, lista: [] }, medido: { fuente: { visto: T - 20, revisado: T, falla: false }, estaciones: [] },
});
const PAISES: Record<string, PaisAhora> = { DE: pais("DE", "Alemania", [5.9, 47.3, 15, 55], { radiacion }), GB: pais("GB", "Reino Unido", [-8.6, 49.9, 1.8, 60.8], { vertidos }), AR: pais("AR", "Argentina", [-73.6, -55, -53.6, -21.8], {}) };
const LECTURAS: Record<string, Lecturas> = {
    radiacion: { hecho: T, que: "radiacion", redes: [BFS], filas: [["a", "Aachen", 50.8, 6.1, "DE", 0.21, T - 60, 0, 0, 0.21], ["b", "Zwickau", 50.7, 12.5, "DE", 0.12, T - 62, 0, 0, 0.09]] },
    vertidos: { hecho: T, que: "vertidos", redes: [TAMESIS], filas: [["c", "Mogden, río Támesis", 51.46, -0.33, "GB", 130, T - 3, 0, 0, -1]] },
};
async function abre(page: Page, donde: string, lecturas = 200): Promise<string[]> {
    const pedidos: string[] = [];
    await page.route("**/api/mapa/**", (r) => {
        const ruta = new URL(r.request().url()).pathname; if (/^\/api\/mapa\/base\//.test(ruta)) return r.continue();
        const p = /\/pais\/(\w+)$/.exec(ruta), a = /\/ambiente\/(\w+)$/.exec(ruta); if (a) { pedidos.push(a[1]!); return lecturas === 200 ? r.fulfill({ json: LECTURAS[a[1]!] }) : r.fulfill({ status: lecturas, body: "" }); }
        return p && PAISES[p[1]!] ? r.fulfill({ json: PAISES[p[1]!] }) : r.fulfill({ status: 503, body: "" });
    });
    await page.goto(`/mapa${donde}`); return pedidos;
}
const boton = (page: Page, n: string) => page.locator(".mp-lineas h2 > button").filter({ hasText: n }), lista = (page: Page) => page.locator(".mp-abierta > .mp-lista > li > button"), ficha = (page: Page) => page.locator(".mp-ficha");

test("Alemania: la radiación con su cifra, sin color de alarma, y cada estación comparada consigo misma", async ({ page }) => {
    const pedidos = await abre(page, "#pais=DE"); await expect(boton(page, "Radiación")).toContainText("0,10 µSv/h"); expect(pedidos, "las estaciones se piden al abrir la línea").toEqual([]);
    await expect(boton(page, "Radiación").locator(".mp-cambio")).toHaveAttribute("data-tono", "igual");
    await boton(page, "Radiación").click(); await expect(lista(page)).toHaveText([/^ZwickauHace 1 h0,12\sµSv\/h$/, /^AachenHace 1 h0,21\sµSv\/h$/]); expect(pedidos).toEqual(["radiacion"]);
    await expect(page.locator(".mp-abierta")).toContainText("no sirve para comparar un lugar con otro"); await expect(page).toHaveURL(/pais=DE&ver=radiacion/);
    await lista(page).first().click(); await expect(ficha(page)).toContainText(/Ayer a esta hora, 0,09\sµSv\/h/); await expect(ficha(page).getByRole("link", { name: BFS.n })).toHaveAttribute("href", BFS.url);
    expect(await page.locator("main").innerText()).not.toMatch(/peligros|radiación alta|niveles seguros/i);
});
test("Reino Unido: qué desagüe vierte aguas servidas, desde cuándo y quién lo dice; menos que ayer va en verde", async ({ page }) => {
    await abre(page, "#pais=GB&ver=vertidos"); await expect(boton(page, "Aguas servidas")).toContainText("1 vierte"); await expect(boton(page, "Aguas servidas").locator(".mp-cambio")).toHaveAttribute("data-tono", "bien");
    await expect(page.locator(".mp-abierta")).toContainText("no cuánto ni si el agua quedó contaminada"); await lista(page).first().click();
    await expect(ficha(page)).toContainText(/Empezó hace 2 h, según el sensor/); await expect(ficha(page)).toContainText("La compañía todavía no revisa este dato"); await expect(ficha(page).getByRole("link", { name: "Thames Water" })).toBeVisible();
});
test("en Chile se dice qué no se mide en vivo, y dónde están las muestras de agua", async ({ page }) => {
    await abre(page, ""); await expect(page.locator(".mp-ultimo")).toContainText("No encontramos radiación ni agua contaminada medidas en vivo en Chile"); await expect(page.locator(".mp-ultimo").getByRole("link", { name: /^muestras de agua/ })).toHaveAttribute("href", /repositoriodeis\.minsal\.cl/);
});
test("si la lista no baja, la cifra sigue y se dice; y donde nadie mide no hay línea ni cero", async ({ page }) => {
    await abre(page, "#pais=DE&ver=radiacion", 503); await expect(boton(page, "Radiación")).toContainText("0,10 µSv/h"); await expect(page.locator(".mp-abierta")).toContainText("La lista no se pudo bajar");
    await abre(page, "#pais=AR"); await page.reload(); await expect(boton(page, "Sismos")).toBeVisible(); await expect(boton(page, "Radiación")).toHaveCount(0); await expect(page.locator("main")).toContainText(/todavía no tenemos .*radiación/);
});
