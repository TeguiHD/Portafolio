import { gzipSync } from "node:zlib";
import { expect, test, type Page } from "@playwright/test";
import { formaDe, HORAS, MALLAS, type DeTiempo } from "../../src/modules/mapa/planeta/tiempo-capas";
import type { Estado, Planeta, TiempoPlaneta } from "../../src/modules/mapa/planeta/tipos";
import type { Fuente, Hoy } from "../../src/modules/mapa/tipos";

/** «Todo el mundo» en /mapa, con datos fijos. Los servicios y la unión de fuentes se prueban en mapa-planeta-*-logica.spec.ts. */
const T = Math.floor(Date.now() / 60_000), fuente: Fuente = { visto: T - 20, revisado: T, falla: false };
const hoy: Hoy = { hecho: T, fuentes: { focos: fuente, viento: fuente }, fijas: 0, lugares: [{ n: "Placilla", d: 3, la: -33.13, lo: -71.56, f: 2, frp: 12, u: T - 40, s: ["NOAA-21"], w: [20, 90, 30], p: [[-33.13, -71.56, T - 40]], g: null }] };
const bien = (f: string): Estado => ({ estado: "al-dia", fuente: f, respaldo: false, hasta: T - 5, dice: "" });
const falta = (dice: string): Estado => ({ estado: "sin-dato", fuente: "", respaldo: false, hasta: null, dice });
const sismo = (i: number) => ({ id: `us7000ab${10 + i}`, t: T - 200 * (i + 1), la: -20 + i * 6, lo: -170 + i * 40, k: 10, m: 5.9 - i * 0.2, s: "USGS", d: `a ${100 + i} km de Nukualofa, Tonga` });
const planeta: Planeta = {
    hecho: T,
    graves: { ...bien("GDACS"), lista: [
        { id: "gdacs-EQ1", tipo: "sismo", nivel: 3, titulo: "Sismo de magnitud 6,1 o 6,5", d: "a 59 km de Neijiang, China", nota: "6,1 según USGS, 6,5 según EMSC", la: 29.08, lo: 105.64, desde: T - 300, hasta: T - 300, enlace: "https://www.gdacs.org/report.aspx?eventid=1" },
        { id: "gdacs-TC2", tipo: "ciclon", nivel: 2, titulo: "Ciclón Prueba", d: "cerca de Port Louis, Mauricio", nota: "Vientos de hasta 160 km/h", la: -20, lo: 58, desde: T - 4000, hasta: T - 200, enlace: null },
    ] },
    sismos: { ...bien("USGS y EMSC"), lista: Array.from({ length: 7 }, (_, i) => sismo(i)) },
    tsunami: { ...bien("PTWC y NTWC"), avisos: [] },
    fuego: { ...bien("NASA FIRMS"), v: "a1b2c3d4", hecho: T - 10, horas: 24, total: 57_772, zonas: [{ la: 7.83, lo: 24.22, d: "a 200 km de Ouadda, República Centroafricana", n: 1421, p: 515, u: T - 200 }] },
    cortes: {
        ...bien(""), cerrados: 1, aMedias: 1, obras: 778, sinLugar: 34, paises: ["ar", "es"],
        lista: [
            { id: "es-dgt:1", e: "cerrado", titulo: "No se pasa: derrumbe", lugar: "A-1604, km 13,5, Sabiñánigo", de: "Lo informa la DGT", t: T - 120, nota: "", pais: "es", enlace: null, la: 42.4, lo: -0.3 },
            { id: "es-dgt:3", e: "a-medias", titulo: "Se pasa a medias: nieve", lugar: "A-139, Benasque", de: "Lo informa la DGT", t: T - 30, nota: "Solo a ciertas horas.", pais: "es", enlace: "https://www.dgt.es/x", la: 42.6, lo: 0.5 },
        ],
        aChile: [{ id: "ar-rutas:9", e: "cerrado", titulo: "No se pasa: sin causa informada", lugar: "Ruta Nacional 150, San Juan, Arrequintin a límite con Chile", de: "Lo informa Vialidad Nacional de Argentina", t: T - 300, nota: "", pais: "ar", enlace: null }],
    },
};
const CORRIDA = Math.floor((T - 400) / 180) * 180;
const tiempo: TiempoPlaneta = {
    ...bien("GFS de la NOAA"), hasta: CORRIDA, tiempo: {
        v: "2026122906", corrida: CORRIDA, ciudades: 7342, horas: Array.from({ length: HORAS }, (_, i) => CORRIDA + i * 180), lugares: [["Jartum, Sudán", 15.5, 32.5], ["Yakutsk, Rusia", 62, 129.7], ["Base Mirni, Antártica", -66.5, 93], ["Betanzos, Bolivia", -19.5, -65.5]],
        extremos: { temperatura: Array.from({ length: HORAS }, (_, i) => [[0, 40 + i / 10]]), frio: Array.from({ length: HORAS }, () => [[1, -45]]), viento: Array.from({ length: HORAS }, () => [[2, 88]]), lluvia: Array.from({ length: HORAS }, () => [[3, 24]]) },
    },
};
/** Una capa pareja: 24°, viento del oeste a 30 km/h o 6 mm. */
const pareja = (k: DeTiempo) => { const { nx, ny } = MALLAS[k], n = nx * ny; return gzipSync(k === "temperatura" ? Buffer.alloc(n, 24 / formaDe(k).escala) : k === "viento" ? Buffer.concat([Buffer.alloc(n, 30), Buffer.alloc(n)]) : Buffer.from(new Int16Array(n).fill(60).buffer)); };
const cuadro = { c: [100, 5], n: [3, 1], p: [9, 2], e: [1, 90], s: [0, 1] };

/** Devuelve lo que se pidió de todo el mundo. */
async function abre(page: Page, donde = "", p: Planeta | null = planeta, focos = 200): Promise<string[]> {
    const pedidos: string[] = [];
    await page.route("**/api/mapa/**", (r) => {
        const ruta = new URL(r.request().url()).pathname;
        if (ruta.startsWith("/api/mapa/planeta")) {
            pedidos.push(ruta);
            if (ruta.includes("/focos/")) return focos === 200 ? r.fulfill({ contentType: "application/gzip", body: gzipSync(JSON.stringify(cuadro)) }) : r.fulfill({ status: focos, body: "" });
            const capa = /\/tiempo\/2026122906\/(temperatura|viento|lluvia)-\d+\.gz$/.exec(ruta);
            if (capa) return r.fulfill({ contentType: "application/gzip", body: pareja(capa[1] as DeTiempo) });
            if (ruta.endsWith("/tiempo")) return p ? r.fulfill({ json: tiempo }) : r.fulfill({ status: 503, body: "" });
            return p ? r.fulfill({ json: p }) : r.fulfill({ status: 503, body: "" });
        }
        return ruta === "/api/mapa/hoy" ? r.fulfill({ json: hoy }) : r.fulfill({ status: /\/(mundo|capa)\//.test(ruta) ? 204 : 503, body: "" });
    });
    await page.goto(`/mapa${donde}`);
    return pedidos;
}
const alcance = (page: Page, n: "Chile" | "Todo el mundo") => page.locator(".mp-alcance").getByRole("radio", { name: n, exact: true });
const elige = (page: Page, n: string) => page.locator(".mp-mundo").getByRole("radio", { name: new RegExp(`^${n}`) });
const lineas = (page: Page) => page.locator(".mp-mundo .mp-zonas li button"), titulo = (page: Page) => page.locator(".mp-donde h2"), hash = (page: Page) => decodeURIComponent(new URL(page.url()).hash);

test("se pasa a todo el mundo y se vuelve; mirando Chile no se baja nada del mundo hasta el final", async ({ page }) => {
    const pedidos = await abre(page);
    await expect(alcance(page, "Chile")).toBeChecked(); await expect(titulo(page)).toHaveText("Todo Chile"); expect(pedidos).toEqual([]);
    await page.locator(".mp-alcance").getByText("Todo el mundo").click();
    await expect(titulo(page)).toHaveText("Todo el mundo"); await expect(page.locator(".mp-mundo .mp-nombre")).toHaveText(["Lo más grave", "Sismos", "Fuego", "Cortes de ruta", "Temperatura", "Viento", "Lluvia"]);
    await expect(page.locator(".mp-busca")).toBeVisible(); await expect(page.locator(".mp-suelo, .mp-hora")).toHaveCount(0); expect(hash(page)).toBe("#mundo=graves");
    await expect(page.locator(".mp-mundo")).toContainText("No reemplaza a la autoridad de cada país."); await expect(page.locator(".mp-mundo")).toContainText("Esto no es una alerta oficial");
    await page.locator(".mp-alcance").getByText("Chile", { exact: true }).click();
    await expect(page.locator(".mp-mundo")).toHaveCount(0); await expect(page.locator(".mp-fila")).toHaveCount(8); expect(hash(page)).toBe("");
});

test("tocar una línea lleva al lugar, queda en la dirección y el botón vuelve a todo el mundo", async ({ page }) => {
    await abre(page, "#mundo=graves"); await expect(lineas(page)).toHaveText([/^Sismo de magnitud 6,1 o 6,5.*6,1 según USGS, 6,5 según EMSCRojo$/, /^Ciclón Prueba.*Naranjo$/]);
    await lineas(page).nth(1).click();
    await expect(titulo(page)).toHaveText("Ciclón Prueba"); await expect(page.locator(".mp-mundo .mp-sitio")).toContainText("Vientos de hasta 160"); await expect(lineas(page).nth(1)).toHaveAttribute("aria-current", "true"); expect(hash(page)).toBe("#mundo=graves&en=-20.00,58.00");
    const mapa = page.locator(".mp-tela"), c = (await mapa.boundingBox())!;
    await page.getByRole("button", { name: "Todo el mundo" }).click(); await expect(titulo(page)).toHaveText("Todo el mundo"); await expect(alcance(page, "Todo el mundo"), "el teclado sigue donde estaba").toBeFocused(); expect(hash(page)).toBe("#mundo=graves");
    // Se vuelve a acercar y se toca en el mapa: el lugar queda al centro.
    await lineas(page).first().click(); await expect(titulo(page)).toHaveText("Sismo de magnitud 6,1 o 6,5"); await page.waitForTimeout(1500);
    await mapa.click({ position: { x: 12, y: c.height - 60 } }); await expect(titulo(page), "tocar donde no hay nada lo suelta").toHaveText("Todo el mundo");
    await mapa.click({ position: { x: c.width / 2, y: c.height / 2 } }); await expect(titulo(page)).toHaveText("Sismo de magnitud 6,1 o 6,5");
});

test("la lista parte con 5 y se abre entera", async ({ page }) => {
    await abre(page, "#mundo=sismos"); await expect(elige(page, "Sismos")).toBeChecked(); await expect(lineas(page)).toHaveCount(5);
    const mas = page.locator(".mp-mundo .mp-mas"); await expect(mas).toHaveText("Ver los 7"); await mas.click(); await expect(lineas(page)).toHaveCount(7); await expect(mas).toHaveAttribute("aria-expanded", "true");
    await mas.click(); await expect(lineas(page)).toHaveCount(5);
});

test("con el teclado se cambia de alcance, de fila y se llega a un lugar", async ({ page }) => {
    await abre(page); await alcance(page, "Chile").focus(); await page.keyboard.press("ArrowRight");
    await expect(titulo(page)).toHaveText("Todo el mundo"); await expect(alcance(page, "Todo el mundo")).toBeFocused();
    await elige(page, "Lo más grave").focus(); await page.keyboard.press("ArrowDown"); await expect(elige(page, "Sismos")).toBeChecked(); await expect(lineas(page)).toHaveCount(5);
    await lineas(page).first().focus(); await page.keyboard.press("Enter"); await expect(titulo(page)).toHaveText("Magnitud 5,9");
    await expect(page.locator(".mp-tela")).toHaveAttribute("aria-label", /^Mapa del mundo: sismos\./);
});

test("un enlace del mundo abre el mundo, los viejos siguen abriendo Chile y cambiarlo a mano funciona", async ({ page }) => {
    await abre(page, "#mundo=sismos&en=-20.00,-170.00"); await expect(titulo(page)).toHaveText("Magnitud 5,9");
    await page.evaluate(() => { location.hash = "#ver=sismos"; }); await expect(page.locator(".mp-mundo")).toHaveCount(0); await expect(page.getByRole("radio", { name: /^Sismos/ })).toBeChecked();
    await page.evaluate(() => { location.hash = "#mundo=fuego"; }); await expect(elige(page, "Fuego")).toBeChecked();
});

test("buscar una comuna desde el mundo vuelve a Chile", async ({ page }) => {
    await abre(page, "#mundo=graves"); await expect(lineas(page)).toHaveCount(2);
    await page.getByRole("combobox", { name: "Comuna o coordenadas" }).fill("temuco"); await page.getByRole("button", { name: "Ir", exact: true }).click();
    await expect(titulo(page)).toHaveText("Temuco"); await expect(page.locator(".mp-mundo")).toHaveCount(0); expect(hash(page)).toMatch(/^#en=-38/);
});

test("sin datos lo dice y no muestra un cero; en fuego, que el mapa vacío no es que no haya incendios", async ({ page }) => {
    const sin: Planeta = { ...planeta, graves: { ...falta("No hay dato de lo más grave."), lista: [] }, sismos: { ...falta("No hay dato de sismos."), lista: [] }, fuego: { ...planeta.fuego, ...falta("No hay dato de focos."), v: null, total: 0, zonas: [] }, cortes: { ...planeta.cortes, ...falta("No hay dato de cortes."), cerrados: 0, aMedias: 0, obras: 0, sinLugar: 0, paises: [], lista: [], aChile: [] } };
    await abre(page, "#mundo=fuego", sin);
    await expect(page.locator(".mp-mundo .mp-cifra")).toHaveText([...Array(4).fill(/Sin datos por ahora/), /40/, /88/, /24/]); await expect(page.locator(".mp-mundo .mp-cifra b"), "solo el pronóstico, que llega aparte").toHaveCount(3);
    await expect(page.locator(".mp-mundo .mp-zonas")).toContainText("No hay dato de focos."); await expect(page.locator(".mp-mundo .mp-zonas")).toContainText("Que el mapa esté vacío no significa que no haya incendios.");
});

test("los cortes dicen quién los informa, y que de Chile no se sabe", async ({ page }) => {
    await abre(page, "#mundo=cortes"); await expect(elige(page, "Cortes de ruta")).toBeChecked(); const caja = page.locator(".mp-mundo .mp-zonas");
    await expect(lineas(page)).toHaveText([/^A-1604, km 13,5, Sabiñánigo, España.*No se pasa: derrumbe\. Lo informa la DGT, a las/, /^A-139, Benasque, España.*Se pasa a medias: nieve/]);
    await expect(caja).toContainText("De Chile no sabemos: todavía no hay una fuente que se pueda usar."); await expect(caja).toContainText("Ruta Nacional 150, San Juan, Arrequintin a límite con Chile, según Argentina"); await expect(caja).toContainText("No se muestran 778 obras");
    await lineas(page).nth(1).click(); await expect(titulo(page)).toHaveText("Se pasa a medias: nieve"); await expect(page.locator(".mp-mundo .mp-sitio")).toContainText("Solo a ciertas horas"); expect(hash(page)).toBe("#mundo=cortes&en=42.60,0.50");
});

test("con una respuesta guardada de antes, sin cortes, lo demás sigue", async ({ page }) => {
    const { cortes: _, ...vieja } = planeta; await abre(page, "#mundo=cortes", vieja as Planeta);
    await expect(page.locator(".mp-mundo .mp-cifra b")).toHaveCount(6); await expect(page.locator(".mp-mundo .mp-zonas")).toContainText("No sabemos si hay caminos cerrados");
});

test("si el servidor no contesta también lo dice", async ({ page }) => {
    await abre(page, "#mundo=graves", null); await expect(page.locator(".mp-mundo .mp-zonas")).toContainText("No se pudo bajar. Se vuelve a pedir solo."); await expect(page.locator(".mp-mundo .mp-cifra b")).toHaveCount(0);
});

test("si no bajan los focos para dibujar, no se quedan en silencio", async ({ page }) => {
    await abre(page, "#mundo=fuego", planeta, 503); await expect(page.locator(".mp-mundo .mp-zonas")).toContainText("Falta una parte de los focos en el mapa."); await expect(lineas(page), "la lista sigue").toHaveCount(1);
});

test("un boletín de tsunami vigente va arriba, con quién lo emite; sin él no hay nada", async ({ page }) => {
    await abre(page, "#mundo=graves"); await expect(lineas(page)).toHaveCount(2); await expect(page.locator(".mp-tsunami")).toHaveCount(0);
    const con: Planeta = { ...planeta, tsunami: { ...planeta.tsunami, avisos: [{ id: "x", titulo: "Aviso de tsunami", de: "PTWC", emitido: T - 30, hasta: T + 300, enlace: "https://www.tsunami.gov/" }] } };
    await page.unroute("**/api/mapa/**"); await abre(page, "#mundo=graves", con); await page.reload();
    const aviso = page.locator(".mp-tsunami"); await expect(aviso).toContainText("Aviso de tsunami de PTWC"); await expect(aviso).toContainText(/En Chile, sigue al\s*SHOA\s*y a\s*SENAPRED/);
    expect(await aviso.evaluate((a) => !!(a.compareDocumentPosition(document.querySelector(".mp-mundo .mp-filas")!) & Node.DOCUMENT_POSITION_FOLLOWING)), "antes que las filas").toBe(true);
});

for (const ancho of [320, 390, 768, 1280]) test(`a ${ancho} px el mundo cabe y nada se corta`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 800 }); await abre(page, "#mundo=graves"); await expect(lineas(page)).toHaveCount(2);
    for (const n of ["Lo más grave", "Sismos", "Fuego"]) {
        await elige(page, n).check({ force: true }); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), n).toBeLessThanOrEqual(0);
        expect(await page.locator(".mp-nombre, .mp-cifra, .mp-nota, .mp-donde h2, .mp-alcance span").evaluateAll((l) => l.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent)), n).toEqual([]);
    }
    for (const l of await page.locator(".mp-alcance label").all()) { const c = (await l.boundingBox())!; expect(c.height).toBeGreaterThanOrEqual(44); }
});

test("mirando Chile también se ve un aviso de tsunami del Pacífico, y no uno que es para Alaska", async ({ page }) => {
    const uno = { titulo: "Aviso de tsunami", emitido: T - 30, hasta: T + 300, enlace: "https://www.tsunami.gov/" };
    const pedidos = await abre(page, "", { ...planeta, tsunami: { ...planeta.tsunami, avisos: [{ ...uno, id: "a", de: "Centro del Pacífico (PTWC)" }, { ...uno, id: "b", de: "Centro de Alaska (NTWC)" }] } });
    const aviso = page.locator(".mp-tsunami"); await expect(aviso).toHaveCount(1, { timeout: 12_000 }); await expect(aviso).toContainText("PTWC"); await expect(aviso.getByRole("link", { name: "Qué hacer" })).toHaveAttribute("href", "/emergencia");
    expect(pedidos).toEqual(["/api/mapa/planeta"]);
});

test("el tiempo del mundo: los extremos, un punto cualquiera y las horas, y el enlace lo guarda todo", async ({ page }) => {
    const pedidos = await abre(page, "#mundo=graves"); await expect(elige(page, "Temperatura")).toBeVisible(); await expect(page.locator(".mp-hora")).toHaveCount(0); expect(pedidos.filter((x) => x.endsWith(".gz")), "las capas no se bajan hasta elegirlas").toEqual([]);
    await page.locator(".mp-mundo .mp-fila", { hasText: "Temperatura" }).click(); await expect(elige(page, "Temperatura")).toBeChecked(); await expect(page.locator(".mp-hora label")).toHaveText("Ahora"); await expect(page.locator(".mp-mundo .mp-zonas")).toContainText("Pronóstico en 7.342 ciudades"); await expect(page.locator(".mp-mundo .mp-origen")).toContainText("calculado");
    await lineas(page).filter({ hasText: "Jartum" }).click(); await expect(titulo(page)).toHaveText("Jartum, Sudán"); await expect(page.locator(".mp-mundo .mp-sitio")).toContainText("24° ahora, según el pronóstico."); await expect(lineas(page).filter({ hasText: "Jartum" })).toHaveAttribute("aria-current", "true");
    await page.locator(".mp-hora input").focus(); await page.keyboard.press("ArrowRight"); await page.keyboard.press("ArrowRight"); await expect(page.locator(".mp-hora label")).toHaveText(/ a las \d/); await expect(page.locator(".mp-mundo .mp-sitio")).toContainText(/24° (hoy|mañana) a las/);
    await expect.poll(() => hash(page)).toBe("#mundo=temperatura&en=15.50,32.50&z=6&h=2");
    // De temperatura a viento se conservan el lugar y la hora: es lo que se compara.
    await page.locator(".mp-mundo .mp-fila", { hasText: "Viento" }).click(); await expect(titulo(page)).toHaveText("Jartum, Sudán"); await expect(page.locator(".mp-mundo .mp-sitio")).toContainText("Viento del oeste, 30 km/h"); await expect.poll(() => hash(page)).toBe("#mundo=viento&en=15.50,32.50&z=6&h=2");
    await page.reload(); await expect(page.locator(".mp-mundo .mp-sitio")).toContainText("Viento del oeste, 30 km/h"); await expect(titulo(page), "el enlace lleva el punto y no el nombre").toHaveText("15.50, 32.50"); await expect(page.locator(".mp-hora input")).toHaveValue("2");
    await page.locator(".mp-mundo .mp-fila", { hasText: "Sismos" }).click(); await expect(page.locator(".mp-hora")).toHaveCount(0); await expect(titulo(page)).toHaveText("Todo el mundo"); expect(hash(page)).toBe("#mundo=sismos");
});

test("un toque en el mapa dice qué se pronostica ahí", async ({ page }) => {
    await abre(page, "#mundo=lluvia"); await expect(page.locator(".mp-hora")).toBeVisible(); const b = (await page.locator(".mp-tela").boundingBox())!;
    await page.waitForTimeout(500); await page.mouse.click(b.x + b.width * 0.4, b.y + b.height * 0.4); await expect(page.locator(".mp-mundo .mp-sitio")).toContainText("6,0 mm de lluvia en estas 3 horas, según el pronóstico."); await expect(titulo(page)).toHaveText(/^-?\d+\.\d\d, -?\d+\.\d\d$/);
    await page.getByRole("button", { name: "Todo el mundo" }).click(); await expect(titulo(page)).toHaveText("Todo el mundo"); expect(hash(page)).toBe("#mundo=lluvia");
});
