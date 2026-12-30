import { gzipSync } from "node:zlib";
import { expect, test, type Page } from "@playwright/test";
import { formaDe, HORAS, MALLAS, type DeTiempo } from "../../src/modules/mapa/planeta/tiempo-capas";
import type { Estado, PaisAhora, Planeta, TiempoPlaneta } from "../../src/modules/mapa/planeta/tipos";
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
    fuego: { ...bien("NASA FIRMS"), v: "a1b2c3d4", hecho: T - 10, horas: 24, total: 57_772, ayer: 61_000, paises: [["BR", 9000, 9400], ["AR", 340, 400], ["AO", 200, null]], zonas: [{ la: 7.83, lo: 24.22, d: "a 200 km de Ouadda, República Centroafricana", n: 1421, p: 515, u: T - 200 }] },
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
const argentina: PaisAhora = {
    hecho: T, iso: "AR", nombre: "Argentina", caja: [-73.6, -55, -53.6, -21.8],
    fuego: { ...bien("NASA FIRMS"), total: 340, ayer: 400, zonas: [{ la: -27, lo: -59, d: "a 40 km de Resistencia, Argentina", n: 90, p: 40, u: T - 100 }] },
    sismos: { ...bien("USGS y EMSC"), dia: 1, ayer: 0, lista: [{ id: "us7000zzzz", t: T - 200, la: -31.5, lo: -68.5, k: 110, m: 4.7, s: "USGS", d: "a 12 km de San Juan, Argentina" }] },
    graves: { ...bien("GDACS"), lista: [] },
    cortes: { ...falta("Argentina no publica sus cortes de ruta."), mira: false, cerrados: 0, ayer: null, lista: [] },
    medido: { fuente, estaciones: [{ k: "SAEZ", n: "Buenos Aires", la: -34.8, lo: -58.5, p: 3, t: T - 20, c: 33, v: 18, r: null, d: 90, x: "", a: [30, 25] }, { k: "SAWH", n: "Ushuaia", la: -54.8, lo: -68.3, p: 1, t: T - 25, c: 8, v: 40, r: 60, d: 270, x: "", a: [9, 30] }] },
};
const cuadro = { c: [100, 5], n: [3, 1], p: [9, 2], e: [1, 90], s: [0, 1] };

/** Devuelve lo que se pidió de todo el mundo. */
async function abre(page: Page, donde = "", p: Planeta | null = planeta, { focos = 200, suyo = argentina as PaisAhora | null } = {}): Promise<string[]> {
    const pedidos: string[] = [];
    await page.route("**/api/mapa/**", (r) => {
        const ruta = new URL(r.request().url()).pathname;
        if (ruta.startsWith("/api/mapa/pais/")) { pedidos.push(ruta); return suyo && ruta.endsWith("/AR") ? r.fulfill({ json: suyo }) : r.fulfill({ status: 503, body: "" }); }
        if (ruta.startsWith("/api/mapa/planeta")) {
            pedidos.push(ruta);
            if (ruta.includes("/focos/")) return focos === 200 ? r.fulfill({ contentType: "application/gzip", body: gzipSync(JSON.stringify(cuadro)) }) : r.fulfill({ status: focos, body: "" });
            const capa = /\/tiempo\/2026122906\/(temperatura|viento|lluvia)-\d+\.gz$/.exec(ruta);
            if (capa) return r.fulfill({ contentType: "application/gzip", body: pareja(capa[1] as DeTiempo) });
            if (ruta.endsWith("/aurora")) return r.fulfill({ json: { ...bien("NOAA, clima espacial"), para: T + 40, valores: Buffer.alloc(361 * 181, 35).toString("base64") } });
            if (ruta.endsWith("/tiempo")) return p ? r.fulfill({ json: tiempo }) : r.fulfill({ status: 503, body: "" });
            return p ? r.fulfill({ json: p }) : r.fulfill({ status: 503, body: "" });
        }
        return ruta === "/api/mapa/hoy" ? r.fulfill({ json: hoy }) : r.fulfill({ status: /\/(mundo|capa)\//.test(ruta) ? 204 : 503, body: "" });
    });
    await page.goto(`/mapa${donde}`);
    return pedidos;
}
const pais = (page: Page) => page.getByRole("combobox", { name: "Qué lugar ver" }), nombres = (page: Page) => page.locator(".mp-lineas .mp-nombre"), hash = (page: Page) => decodeURIComponent(new URL(page.url()).hash);
const fila = (page: Page, n: string) => page.locator(".mp-lineas > li").filter({ has: page.locator(".mp-nombre", { hasText: new RegExp(`^${n}$`) }) }), boton = (page: Page, n: string) => fila(page, n).locator("h2 button");
const elige = async (page: Page, n: string) => { await boton(page, n).click(); await expect(boton(page, n)).toHaveAttribute("aria-expanded", "true"); };
const abierta = (page: Page) => page.locator(".mp-abierta"), lista = (page: Page) => page.locator(".mp-abierta > .mp-lista > li > button"), ultimo = (page: Page) => page.locator(".mp-ultimo > .mp-lista > li > button"), ficha = (page: Page) => page.locator(".mp-ficha"), lugar = (page: Page) => page.getByRole("combobox", { name: "Comuna, ciudad o coordenadas" });

test("desde el título se pasa a otro país o a todo el mundo y se vuelve; mirando Chile no se baja nada de afuera hasta el final", async ({ page }) => {
    const pedidos = await abre(page); await expect(pais(page)).toHaveValue("CL"); expect(pedidos).toEqual([]);
    await expect(pais(page).locator("optgroup").first().locator("option")).toHaveText(["Argentina", "Bolivia", "Perú"]); expect(await pais(page).locator("option").count(), "todos los países").toBeGreaterThan(200);
    await pais(page).selectOption("AR"); await expect(page.locator("h1")).toHaveText("Ahora en Argentina"); await expect(nombres(page)).toHaveText(["Fuego", "Sismos", "Alertas graves", "Temperatura", "Viento", "Lluvia"]); expect(hash(page)).toBe("#pais=AR"); expect(pedidos).toContain("/api/mapa/pais/AR");
    await expect(page.locator(".mp-ultimo")).toContainText("De Argentina todavía no tenemos caminos cortados, aire, radiación, aguas servidas, cortes de luz ni ríos."); await expect(page.locator(".mp-ultimo")).toContainText("Esto no es una alerta oficial"); await expect(page.locator(".mp-ultimo h2")).toHaveText("Lo principal");
    await pais(page).selectOption("mundo"); await expect(nombres(page)).toHaveText(["Alertas graves", "Sismos", "Caminos", "Fuego", "Temperatura", "Viento", "Lluvia"]); expect(hash(page)).toMatch(/^#mundo=/);
    await pais(page).selectOption("CL"); await expect(nombres(page)).toHaveCount(9); expect(hash(page)).toBe("");
});

test("de un país se ve lo medido ahí, contra ayer, y lo que se toca dice qué es, a qué hora y de quién", async ({ page }) => {
    await abre(page, "#pais=AR&ver=viento"); await expect(pais(page)).toHaveValue("AR"); await expect(boton(page, "Viento")).toHaveAttribute("aria-expanded", "true");
    await expect(boton(page, "Viento")).toContainText("40 km/h"); await expect(fila(page, "Viento").locator(".mp-cambio")).toContainText("10"); await expect(fila(page, "Fuego").locator(".mp-cambio")).toHaveAttribute("data-tono", "bien");
    await expect(lista(page)).toHaveText([/^UshuaiaHace 2\d min40\skm\/h$/, /^Buenos AiresHace 2\d min18\skm\/h$/]);
    await lista(page).first().click(); await expect(ficha(page)).toContainText("Ráfagas de 60 km/h"); await expect(ficha(page)).toContainText(/hace 2\d min/); await expect(ficha(page).getByRole("link", { name: "Aeropuerto, por la NOAA" })).toHaveAttribute("href", "https://aviationweather.gov/data/metar/?ids=SAWH");
    expect(hash(page)).toBe("#pais=AR&ver=viento&en=-54.80,-68.30");
    await page.reload(); await expect(ficha(page).locator("h2")).toHaveText("40 km/h en Ushuaia");
});

test("si un país no contesta lo dice, y un país inventado abre el mundo", async ({ page }) => {
    await abre(page, "#pais=AR", planeta, { suyo: null }); await expect(boton(page, "Fuego")).toContainText("Sin datos"); await expect(page.locator(".mp-lineas .mp-cifra b")).toHaveCount(0);
    await page.evaluate(() => { location.hash = "#pais=ZZ"; }); await expect(pais(page)).toHaveValue("mundo"); await expect(boton(page, "Sismos")).toContainText("7 en 24 h");
});

test("tocar una línea de la lista lleva al lugar, abre su ficha y queda en la dirección; en el mapa, también", async ({ page }) => {
    await abre(page, "#mundo=graves"); await expect(lista(page)).toHaveText([/^Sismo de magnitud 6,1 o 6,5.*Rojo$/, /^Ciclón Prueba.*Naranjo$/]);
    await lista(page).nth(1).click(); await expect(ficha(page)).toContainText("Vientos de hasta 160"); await expect(ficha(page)).toContainText("GDACS"); await expect(lista(page).nth(1)).toHaveAttribute("aria-expanded", "true"); expect(hash(page)).toBe("#mundo=graves&en=-20.00,58.00");
    await lista(page).nth(1).click(); await expect(ficha(page)).toHaveCount(0); expect(hash(page)).toBe("#mundo=graves");
    // Se acerca y se toca en el mapa: el lugar queda al centro.
    await lista(page).first().click(); await expect(ficha(page)).toBeVisible(); await page.waitForTimeout(1500);
    const mapa = page.locator(".mp-tela"), c = (await mapa.boundingBox())!;
    await mapa.click({ position: { x: 12, y: c.height - 60 } }); await expect(ficha(page), "tocar donde no hay nada la cierra").toHaveCount(0);
    await mapa.click({ position: { x: c.width / 2, y: c.height / 2 } }); await expect(ficha(page).locator("h2")).toHaveText("Sismo de magnitud 6,1 o 6,5");
    await ficha(page).getByRole("button", { name: "Cerrar" }).click(); await expect(ficha(page)).toHaveCount(0);
});

test("la lista parte con 5 y se abre entera", async ({ page }) => {
    await abre(page, "#mundo=sismos"); await expect(lista(page)).toHaveCount(5);
    const mas = abierta(page).locator(".mp-mas"); await expect(mas).toHaveText("Ver los 7"); await mas.click(); await expect(lista(page)).toHaveCount(7); await expect(mas).toHaveAttribute("aria-expanded", "true");
    await mas.click(); await expect(lista(page)).toHaveCount(5);
});

test("del fuego del mundo se pasa a un país con un toque", async ({ page }) => {
    await abre(page, "#mundo=fuego"); await expect(lista(page).first()).toHaveText(/^Brasil9\.000/); await lista(page).filter({ hasText: "Argentina" }).click();
    await expect(pais(page)).toHaveValue("AR"); await expect(boton(page, "Fuego")).toContainText("340 focos");
});

test("con el teclado se cambia de lugar, se abre una línea y se llega a un dato", async ({ page }) => {
    await abre(page, "#mundo=todo"); await boton(page, "Sismos").focus(); await page.keyboard.press("Enter"); await expect(lista(page)).toHaveCount(5); await expect(boton(page, "Sismos")).toBeFocused();
    await lista(page).first().focus(); await page.keyboard.press("Enter"); await expect(ficha(page)).toContainText("Nukualofa"); await page.keyboard.press("Tab"); await expect(ficha(page).locator(":focus")).toHaveCount(1);
    await expect(page.locator(".mp-tela")).toHaveAttribute("aria-label", /^Mapa de todo el mundo: sismos\./);
});

test("un enlace del mundo abre el mundo, los viejos siguen abriendo Chile y cambiarlo a mano funciona", async ({ page }) => {
    await abre(page, "#mundo=sismos&en=-20.00,-170.00"); await expect(ficha(page).locator("h2")).toHaveText("Sismo de 5,9");
    await page.evaluate(() => { location.hash = "#ver=sismos"; }); await expect(pais(page)).toHaveValue("CL"); await expect(boton(page, "Sismos")).toHaveAttribute("aria-expanded", "true"); await expect(ficha(page)).toHaveCount(0);
    await page.evaluate(() => { location.hash = "#mundo=fuego"; }); await expect(pais(page)).toHaveValue("mundo"); await expect(boton(page, "Fuego")).toHaveAttribute("aria-expanded", "true");
});

test("buscar una comuna desde otro país vuelve a Chile", async ({ page }) => {
    await abre(page, "#pais=AR"); await expect(boton(page, "Fuego")).toContainText("340"); await lugar(page).fill("temuco"); await lugar(page).press("Enter");
    await expect(lugar(page)).toHaveValue("Temuco"); await expect(pais(page)).toHaveValue("CL"); expect(hash(page)).toMatch(/^#en=-38/);
});

test("sin datos lo dice y no muestra un cero; en fuego, que el mapa vacío no es que no haya incendios", async ({ page }) => {
    const sin: Planeta = { ...planeta, graves: { ...falta("No hay dato de lo más grave."), lista: [] }, sismos: { ...falta("No hay dato de sismos."), lista: [] }, fuego: { ...planeta.fuego, ...falta("No hay dato de focos."), v: null, total: 0, ayer: null, paises: [], zonas: [] }, cortes: { ...planeta.cortes, ...falta("No hay dato de cortes."), cerrados: 0, aMedias: 0, obras: 0, sinLugar: 0, paises: [], lista: [], aChile: [] } };
    await abre(page, "#mundo=fuego", sin);
    await expect(page.locator(".mp-lineas .mp-cifra")).toHaveText([...Array(4).fill("Sin datos"), /40/, /88/, /24/]); await expect(page.locator(".mp-lineas .mp-cifra b"), "solo el pronóstico, que llega aparte").toHaveCount(3);
    await expect(abierta(page)).toContainText("No hay dato de focos."); await expect(abierta(page)).toContainText("Que el mapa esté vacío no significa que no haya incendios.");
});

test("los cortes dicen quién los informa, y que de Chile no se sabe", async ({ page }) => {
    await abre(page, "#mundo=cortes"); await expect(lista(page)).toHaveText([/^A-1604, km 13,5, Sabiñánigo, España.*No se pasa: derrumbe/, /^A-139, Benasque, España.*Se pasa a medias: nieve/]);
    await expect(abierta(page)).toContainText("De Chile no sabemos: todavía no hay una fuente que se pueda usar."); await expect(abierta(page)).toContainText("Ruta Nacional 150, San Juan, Arrequintin a límite con Chile, según Argentina"); await expect(abierta(page)).toContainText("No se muestran 778 obras");
    await lista(page).nth(1).click(); await expect(ficha(page)).toContainText("Solo a ciertas horas"); await expect(ficha(page)).toContainText("DGT"); await expect(ficha(page)).toContainText(/hace 3\d min/); expect(hash(page)).toBe("#mundo=cortes&en=42.60,0.50");
});

test("con una respuesta guardada de antes, sin cortes, lo demás sigue", async ({ page }) => {
    const { cortes: _, ...vieja } = planeta; await abre(page, "#mundo=cortes", vieja as Planeta);
    await expect(page.locator(".mp-lineas .mp-cifra b")).toHaveCount(6); await expect(abierta(page)).toContainText("No sabemos si hay caminos cerrados");
});

test("si el servidor no contesta también lo dice", async ({ page }) => {
    await abre(page, "#mundo=graves", null); await expect(abierta(page)).toContainText("No se pudo bajar. Se vuelve a pedir solo."); await expect(page.locator(".mp-lineas .mp-cifra b")).toHaveCount(0);
});

test("si no bajan los focos para dibujar, no se quedan en silencio", async ({ page }) => {
    await abre(page, "#mundo=fuego", planeta, { focos: 503 }); await expect(abierta(page)).toContainText("Falta una parte de los focos en el mapa."); await expect(lista(page).first(), "la lista sigue").toBeVisible();
});

test("un boletín de tsunami vigente va arriba, con quién lo emite; sin él no hay nada", async ({ page }) => {
    await abre(page, "#mundo=graves"); await expect(lista(page)).toHaveCount(2); await expect(page.locator(".mp-tsunami")).toHaveCount(0);
    const con: Planeta = { ...planeta, tsunami: { ...planeta.tsunami, avisos: [{ id: "x", titulo: "Aviso de tsunami", de: "PTWC", emitido: T - 30, hasta: T + 300, enlace: "https://www.tsunami.gov/" }] } };
    await page.unroute("**/api/mapa/**"); await abre(page, "#mundo=graves", con); await page.reload();
    const aviso = page.locator(".mp-tsunami"); await expect(aviso).toContainText("Aviso de tsunami de PTWC"); await expect(aviso).toContainText(/En Chile, sigue al\s*SHOA\s*y a\s*SENAPRED/);
    expect(await aviso.evaluate((a) => !!(a.compareDocumentPosition(document.querySelector(".mp-lineas")!) & Node.DOCUMENT_POSITION_FOLLOWING)), "antes que las líneas").toBe(true);
});

for (const ancho of [320, 390, 768, 1280]) test(`a ${ancho} px otro país y el mundo caben y nada se corta`, async ({ page }) => {
    const cabe = async (que: string) => {
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), que).toBeLessThanOrEqual(0);
        expect(await page.locator(".mp-nombre, .mp-cifra, .mp-cambio, .mp-ficha h2").evaluateAll((l) => l.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent)), que).toEqual([]);
    };
    await page.setViewportSize({ width: ancho, height: 800 }); await abre(page, "#pais=AR"); await expect(ultimo(page).first()).toBeVisible(); await cabe("Argentina");
    for (const n of ["Fuego", "Viento"]) { await elige(page, n); await cabe(`Argentina, ${n}`); }
    await pais(page).selectOption("mundo"); await expect(ultimo(page).first()).toBeVisible(); await cabe("mundo"); for (const n of ["Alertas graves", "Caminos", "Fuego", "Temperatura"]) { await elige(page, n); await cabe(`mundo, ${n}`); }
});

for (const ancho of [320, 390]) test(`a ${ancho} px, lo atrasado de otro país dice de cuándo es en su línea y nada se corta`, async ({ page }) => {
    const hasta = T - 600, tarde = <X extends Estado>(x: X): X => ({ ...x, estado: "atrasada", hasta, dice: "Este dato está atrasado." }), aguas = { ...tarde(bien("Compañía")), n: 1386, menor: 0, medio: 0, mayor: 0, ayer: 1300, redes: [{ n: "Compañía", url: "https://www.example.org/" }], paises: ["AR"], sensores: 9000, mudos: 100 };
    const suyo: PaisAhora = { ...argentina, fuego: { ...tarde(argentina.fuego), zonas: argentina.fuego.zonas.map((z) => ({ ...z, u: hasta })) }, sismos: tarde(argentina.sismos), graves: tarde(argentina.graves), cortes: { ...tarde(argentina.cortes), mira: true, cerrados: 12, ayer: 3 }, medido: { fuente: { ...fuente, visto: hasta }, estaciones: argentina.medido.estaciones.map((x) => ({ ...x, t: hasta })) }, ambiente: { aire: { ...aguas, mayor: 148 }, radiacion: { ...aguas, medio: 0.12 }, vertidos: aguas } };
    await page.setViewportSize({ width: ancho, height: 800 }); await abre(page, "#pais=AR", planeta, { suyo });
    for (const [n, dice] of [["Fuego", "340 focos, hace 10 h"], ["Sismos", "1 en 24 h, hasta hace 10 h"], ["Alertas graves", "0, hace 10 h"], ["Caminos", "12 cerrados, hace 10 h"], ["Temperatura", "33° máx., hace 10 h"], ["Viento", "40 km/h máx., hace 10 h"], ["Aire", "148 µg/m³ máx., hace 10 h"], ["Radiación", "0,12 µSv/h, hace 10 h"], ["Aguas servidas", "1.386 vierten, hace 10 h"]] as const) await expect(boton(page, n).locator(".mp-cifra"), n).toHaveText(dice);
    expect(await page.locator(".mp-nombre, .mp-cifra, .mp-cambio").evaluateAll((l) => l.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent))).toEqual([]); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test("mirando Chile también se ve un aviso de tsunami del Pacífico, y no uno que es para Alaska", async ({ page }) => {
    const uno = { titulo: "Aviso de tsunami", emitido: T - 30, hasta: T + 300, enlace: "https://www.tsunami.gov/" };
    const pedidos = await abre(page, "", { ...planeta, tsunami: { ...planeta.tsunami, avisos: [{ ...uno, id: "a", de: "Centro del Pacífico (PTWC)" }, { ...uno, id: "b", de: "Centro de Alaska (NTWC)" }] } });
    const aviso = page.locator(".mp-tsunami"); await expect(aviso).toHaveCount(1, { timeout: 12_000 }); await expect(aviso).toContainText("PTWC"); await expect(aviso.getByRole("link", { name: "Qué hacer" })).toHaveAttribute("href", "/emergencia");
    expect(pedidos).toEqual(["/api/mapa/planeta"]);
});

test("el tiempo del mundo: los extremos, un punto cualquiera y las horas, y el enlace lo guarda todo", async ({ page }) => {
    const pedidos = await abre(page, "#mundo=todo"), hora = page.locator(".mp-hora"), sitio = page.locator(".mp-sitio"); await expect(boton(page, "Temperatura")).toContainText("40"); await expect(hora).toHaveCount(0); expect(pedidos.filter((x) => x.endsWith(".gz")), "las capas no se bajan hasta elegirlas").toEqual([]);
    await elige(page, "Temperatura"); await expect(hora.locator("label")).toHaveText("Ahora"); await expect(abierta(page)).toContainText("Pronóstico en 7.342 ciudades"); await expect(abierta(page).locator(".mp-origen")).toContainText("calculado");
    await lista(page).filter({ hasText: "Jartum" }).click(); await expect(lugar(page)).toHaveValue("Jartum, Sudán"); await expect(sitio).toContainText("24° ahora, según el pronóstico.");
    await hora.locator("input").focus(); await page.keyboard.press("ArrowRight"); await page.keyboard.press("ArrowRight"); await expect(hora.locator("label")).toHaveText(/ a las \d/); await expect(sitio).toContainText(/24° (hoy|mañana) a las/);
    await expect.poll(() => hash(page)).toBe("#mundo=temperatura&en=15.50,32.50&z=6&h=2");
    // De temperatura a viento se conservan el lugar y la hora: es lo que se compara.
    await elige(page, "Viento"); await expect(lugar(page)).toHaveValue("Jartum, Sudán"); await expect(sitio).toContainText("Viento del oeste, 30 km/h"); await expect.poll(() => hash(page)).toBe("#mundo=viento&en=15.50,32.50&z=6&h=2");
    await page.reload(); await expect(sitio).toContainText("Viento del oeste, 30 km/h"); await expect(lugar(page), "el enlace lleva el punto y no el nombre").toHaveValue("15.50, 32.50"); await expect(hora.locator("input")).toHaveValue("2");
    await page.getByRole("button", { name: "Quitar 15.50, 32.50" }).click(); await expect(lugar(page)).toHaveValue(""); expect(hash(page)).toMatch(/^#mundo=/);
});

test("un toque en el mapa dice qué se pronostica ahí", async ({ page }) => {
    await abre(page, "#mundo=lluvia"); await expect(page.locator(".mp-hora")).toBeVisible(); const b = (await page.locator(".mp-tela").boundingBox())!;
    await page.waitForTimeout(500); await page.mouse.click(b.x + b.width * 0.4, b.y + b.height * 0.4); await expect(page.locator(".mp-sitio")).toContainText("6,0 mm de lluvia en estas 3 horas, según el pronóstico."); await expect(lugar(page)).toHaveValue(/^-?\d+\.\d\d, -?\d+\.\d\d$/);
});
for (const [iso, n] of [["GB", "Reino Unido"], ["US", "Estados Unidos"], ["CL", "Chile"]] as const) test(`en un teléfono el título muestra «${n}» entero`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 }); await abre(page); await pais(page).selectOption(iso); await expect(page.locator(".mp-pais")).toHaveAttribute("data-n", n);
    const sobra = await pais(page).evaluate((s: HTMLSelectElement, t) => { const c = document.createElement("canvas").getContext("2d")!, e = getComputedStyle(s); c.font = `${e.fontWeight} ${e.fontSize} ${e.fontFamily}`; return s.clientWidth - parseFloat(e.paddingRight) - c.measureText(t).width - t.length * (parseFloat(e.letterSpacing) || 0); }, n);
    expect(sobra).toBeGreaterThanOrEqual(-1);
});

test("la tormenta solar dice su nivel, qué puede fallar y la probabilidad de aurora donde se toca", async ({ page }) => {
    const pedidos = await abre(page, "#mundo=todo", { ...planeta, solar: { ...bien("NOAA, clima espacial"), g: 3, r: 0, s: 0, manana: 1 } });
    await expect(boton(page, "Tormenta solar")).toContainText("Fuerte, nivel 3"); expect(pedidos, "el mapa de auroras no se baja sin abrir la línea").not.toContain("/api/mapa/planeta/aurora");
    await elige(page, "Tormenta solar"); expect(hash(page)).toBe("#mundo=solar");
    await expect(abierta(page)).toContainText(/Fuerte, nivel 3 de 5\. El GPS y la radio de onda corta pueden fallar a ratos\. Mañana se espera una leve\./);
    await expect(abierta(page)).toContainText(/35\s% en Punta Arenas y 35\s% en Puerto Williams/); await expect(abierta(page)).toContainText("Solo se ve de noche y con el cielo despejado.");
    await page.locator(".mp-tela").click({ position: { x: 120, y: 120 } }); await expect(page.locator(".mp-sitio")).toContainText(/35\s% de probabilidad de aurora/);
});
test("sin respuesta de la NOAA la tormenta solar queda sin datos, y una respuesta de antes no trae la línea", async ({ page }) => {
    await abre(page, "#mundo=solar", { ...planeta, solar: { ...falta("Ahora no contesta el centro de clima espacial de la NOAA."), g: 0, r: 0, s: 0, manana: null } });
    await expect(boton(page, "Tormenta solar")).toContainText("Sin datos"); await expect(boton(page, "Tormenta solar")).not.toContainText("Sin tormenta"); await expect(abierta(page)).toContainText("Ahora no contesta");
});
test("la ficha de un país trae sus avisos de salud para viajar y con qué hace su electricidad", async ({ page }) => {
    const aviso = (que: string, nivel: 1 | 2 | 3 | 4, parte = false) => ({ que, nivel, t: T - 1440, enlace: `https://wwwnc.cdc.gov/travel/notices/level${nivel}/${encodeURIComponent(que)}`, ...(parte && { parte: true as const }) });
    const con = (avisos: ReturnType<typeof aviso>[]): PaisAhora => ({ ...argentina, viaje: { ...bien("CDC"), avisos, casiTodos: ["sarampión"] }, luzDe: { anio: 2025, partes: [["gas", 52.7], ["agua", 17.1], ["viento", 12.2], ["nuclear", 7], ["petróleo", 3.9], ["sol", 3.4], ["biomasa", 1.9], ["carbón", 1.8]] } });
    await abre(page, "#pais=AR", planeta, { suyo: con([aviso("ébola", 4, true), aviso("fiebre amarilla", 2), aviso("dengue", 1)]) }); const u = page.locator(".mp-ultimo");
    await expect(u).toContainText("Si viajas: el CDC de Estados Unidos pide no ir por ébola en una parte del país. También avisa de fiebre amarilla y dengue. No reemplaza a tu médico. El aviso de sarampión es para casi todo el mundo.");
    await expect(u).toContainText(/Su electricidad en 2025: 53\s% gas, 17\s% agua, 12\s% viento y 18\s% otras, según Ember\./);
    await page.unrouteAll({ behavior: "ignoreErrors" }); await abre(page, "?x#pais=AR", planeta, { suyo: con([]) }); await expect(page.locator(".mp-ultimo")).toContainText("no tiene un aviso de salud para este país.");
});
