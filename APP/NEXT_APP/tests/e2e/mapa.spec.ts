import { gzipSync } from "node:zlib";
import { expect, test, type Page } from "@playwright/test";
import type { Cabecera, Ficha, Indice } from "../../src/modules/mapa/bitacora/lector";
import { proyecta } from "../../src/modules/mapa/mercator";
import { escribeCapa, LINEA } from "../../src/modules/mapa/mvt";
import type { Aire, CabeceraTiempo, Fuente, Hoy, Luz, Medido, Rios, SerieTiempo, Sismos } from "../../src/modules/mapa/tipos";
import { empaca } from "./bitacora-prueba";

/** /mapa con datos fijos: lo que hay que ver no puede depender de si hoy hay un incendio. Los servicios de verdad se prueban en mapa-logica.spec.ts. */
const T = Math.floor(Date.now() / 60_000), fuente: Fuente = { visto: T - 20, revisado: T, falla: false };
const NX = 45, NY = 161, HORAS = Array.from({ length: 6 }, (_, i) => T - 60 + i * 180);
const VALPARAISO: [number, number] = [-33.13, -71.56], TEMUCO: [number, number] = [-38.73, -72.67];
const hoy: Hoy = { hecho: T, fuentes: { focos: fuente, viento: fuente }, fijas: 0, lugares: [
    { n: "Placilla", d: 3, la: VALPARAISO[0], lo: VALPARAISO[1], f: 2, frp: 12, u: T - 40, s: ["NOAA-21"], w: [20, 90, 30], p: [[...VALPARAISO, T - 40], [VALPARAISO[0] + 0.004, VALPARAISO[1], T - 40]], g: 38_400 },
    { n: "Temuco", d: 4, la: TEMUCO[0], lo: TEMUCO[1], f: 1, frp: 5, u: T - 300, s: ["NOAA-20"], w: [12, 180, 20], p: [[...TEMUCO, T - 300]], g: null },
] };
const sismos: Sismos = { hecho: T, fuente, sismos: [{ t: T - 90, m: 4.6, k: 60, la: -22.46, lo: -68.93, n: "Calama", d: 5 }] };
const aire: Aire = { hecho: T, fuente, estaciones: [{ k: "1", n: "Las Encinas", la: -38.748, lo: -72.62, c: "Temuco", m: [{ q: "mp25", x: 71, u: "µg/m³", h: 24, t: T - 60, atrasado: false }] }, { k: "2", n: "Parque O’Higgins", la: -33.464, lo: -70.661, c: "Santiago", m: [{ q: "mp25", x: 18, u: "µg/m³", h: 24, t: T - 60, atrasado: false }] }] };
const luz: Luz = { hecho: T, fuente, total: 1250, comunas: [[5101, 1200], [13101, 50]], sinUbicar: { nombres: 0, clientes: 0 } };
const medido: Medido = { hecho: T, fuente, estaciones: [{ k: "SCEL", t: T - 20, c: 24, v: 13, r: null, d: 210, x: "" }, { k: "SCTE", t: T - 20, c: 11, v: 35, r: 50, d: 330, x: "lluvia" }] };
const rios: Rios = { hecho: T, fuente, alertas: [] };
const tiempo: CabeceraTiempo = { hecho: T, fuente, v: "prueba", corrida: T - 300, lat0: -17, lon0: -77, paso: 0.25, nx: NX, ny: NY, horas: HORAS, capas: [{ k: "viento", unidad: "km/h", octetos: 1, escala: 1, canales: 2 }, { k: "temperatura", unidad: "°", octetos: 1, escala: 0.5, canales: 1 }, { k: "lluvia", unidad: "mm", octetos: 1, escala: 0.2, canales: 1 }] };
/** Llueve 5 mm al sur del paralelo 38; desde la tercera hora, 10 mm al sur del 33. */
const campo = (k: string, h: number) => {
    const n = NX * NY, b = Buffer.alloc(k === "viento" ? n * 2 : n);
    for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) b.writeInt8(k === "viento" ? 15 : k === "temperatura" ? 40 : -17 - y * 0.25 < (h >= 2 ? -33 : -38) ? (h >= 2 ? 50 : 25) : 0, y * NX + x);
    return b;
};
const serie: SerieTiempo = { v: "prueba", corrida: T - 300, la: -33, lo: -71.5, horas: HORAS, viento: HORAS.map(() => 15), rumbo: HORAS.map(() => 90), rafaga: HORAS.map(() => 25), temperatura: HORAS.map(() => 20), humedad: HORAS.map(() => 60), lluvia: HORAS.map(() => 0) };

async function abre(page: Page, donde = "", cambios: Record<string, unknown> = {}) {
    const json: Record<string, unknown> = { hoy, sismos, aire, luz, rios, medido, ...cambios };
    await page.route("**/api/mapa/**", (r) => {
        const u = new URL(r.request().url()), [, , , k = "", , hora] = u.pathname.split("/"), q = u.searchParams, capa = /^(\w+)-(\d+)\.gz$/.exec(hora ?? "");
        if (k === "mundo" || k === "capa") return r.fulfill({ status: 204 });
        if (k === "tiempo" && capa) return r.fulfill({ contentType: "application/gzip", body: gzipSync(campo(capa[1]!, Number(capa[2]))) });
        const x = k === "tiempo" ? (q.has("nodo") ? serie : tiempo) : json[k];
        return x === null ? r.fulfill({ status: 503, body: "" }) : r.fulfill({ json: x });
    });
    await page.goto(`/mapa${donde}`);
}
const fila = (page: Page, n: string) => page.locator(".mp-fila", { hasText: n }), elige = (page: Page, n: string) => page.getByRole("radio", { name: new RegExp(`^${n}`) });
const zonas = (page: Page) => page.locator(".mp-zonas li button"), lugar = (page: Page) => page.locator(".mp-donde h2");

test("al elegir un indicador quedan solo las comunas con algo activo, y tocar una lleva a ella", async ({ page }) => {
    await abre(page); await elige(page, "Fuego").check({ force: true });
    await expect(page.locator(".mp-zonas")).toContainText("Con focos de calor en 24 horas: 2 comunas");
    await expect(zonas(page)).toHaveText([/^Valparaíso38 mil personas a menos de 5 km2 focos/, /^Temuco1 foco/]);
    await elige(page, "Aire").check({ force: true }); await expect(zonas(page), "Santiago está bajo la norma").toHaveText([/^Temuco71 µg\/m³/]);
    await elige(page, "Ríos").check({ force: true }); await expect(page.locator(".mp-zonas")).toContainText("ninguna comuna");
    await elige(page, "Sismos").check({ force: true }); await expect(zonas(page)).toHaveText([/^Calama4,6 hace 1 h$/]);
    await zonas(page).first().click(); await expect(lugar(page)).toHaveText("Calama");
    await page.getByRole("button", { name: "Todo Chile" }).click(); await expect(lugar(page)).toHaveText("Todo Chile");
});

test("la hora mueve a la vez la fila, la lista y la dirección", async ({ page }) => {
    await abre(page); await elige(page, "Lluvia").check({ force: true });
    const hora = page.locator(".mp-hora input"), cuantas = async () => Number(/(\d+) comunas/.exec((await page.locator(".mp-zonas").textContent())!)?.[1] ?? 0);
    await expect.poll(cuantas).toBeGreaterThan(50); const antes = await cuantas(); await expect(fila(page, "Lluvia")).toContainText("5");
    await hora.fill("2"); await expect.poll(cuantas, "llueve también en el centro").toBeGreaterThan(antes + 100); await expect(fila(page, "Lluvia")).toContainText("10");
    expect(new URL(page.url()).hash).toContain("h=2"); expect(new URL(page.url()).hash).toContain("ver=lluvia");
});

test("se llega por nombre, por coordenadas o por un enlace, y lo que cae fuera de Chile se abre en todo el mundo", async ({ page }) => {
    await abre(page, "#ver=luz&en=-33.04,-71.6"); await expect(elige(page, "Luz")).toBeChecked(); await expect(lugar(page)).toHaveText("Valparaíso");
    const caja = page.getByRole("combobox", { name: "Comuna o coordenadas" }), ir = page.getByRole("button", { name: "Buscar", exact: true });
    await caja.fill("temuco"); await ir.click(); await expect(lugar(page)).toHaveText("Temuco");
    await caja.fill("33°27'S 70°40'O"); await ir.click(); await expect(lugar(page)).toHaveText("Santiago");
    await caja.fill("12, 34, 56"); await ir.click(); await expect(page.locator(".mp-busca [role=status]:not(.ub-voz)")).toContainText("no se entienden"); await expect(lugar(page)).toHaveText("Santiago");
    await caja.fill("48.85, 2.35"); await ir.click(); await expect(lugar(page)).toHaveText("48.85000, 2.35000"); await expect(page.locator(".mp-mundo")).toBeVisible(); await expect.poll(() => new URL(page.url()).hash).toBe("#mundo=graves&en=48.85000,2.35000&z=16");
    await caja.fill("18.9402, 72.8356"); await ir.click(); await expect(lugar(page), "Bombay, no el mar frente a Arica").toHaveText("18.94020, 72.83560"); await caja.fill("33.45, 70.67"); await ir.click(); await expect(lugar(page)).toHaveText("Santiago");
    await caja.fill("temuco"); await ir.click(); await expect(lugar(page)).toHaveText("Temuco"); await expect(page.locator(".mp-mundo")).toHaveCount(0);
});

test("con mi ubicación llega a la comuna, dice qué tan fina es y el enlace no la lleva", async ({ browser }) => {
    const c = await browser.newContext({ permissions: ["geolocation"], geolocation: { latitude: -33.04123, longitude: -71.60456, accuracy: 38 } }), page = await c.newPage(), salen: string[] = [];
    page.on("request", (r) => salen.push(r.url() + (r.postData() ?? ""))); await abre(page); await expect(page.locator("main")).toContainText("Tu ubicación se usa en tu equipo y esta página no la manda.");
    await page.getByRole("button", { name: "Mi ubicación" }).click(); await expect(lugar(page)).toHaveText("Valparaíso"); await expect(page.locator(".mp-detalle")).toContainText("Ubicación lista, con un error de unos 40 m.");
    await expect.poll(() => new URL(page.url()).hash).toMatch(/en=/); const [la, lo] = /en=([-\d.]+),([-\d.]+)/.exec(page.url())!.slice(1).map(Number) as [number, number];
    expect(Math.hypot(la + 33.04123, lo + 71.60456), "el enlace lleva el centro de la comuna").toBeGreaterThan(0.001); expect(salen.filter((u) => /33[.,]0412|71[.,]6045/.test(u)), "ningún pedido lleva el punto").toEqual([]);
    await c.setGeolocation({ latitude: -33.45, longitude: -70.66, accuracy: 24_000 }); await page.getByRole("button", { name: "Mi ubicación" }).click(); await expect(page.locator(".mp-detalle")).toContainText("Ubicación muy aproximada, con un error de unos 24 km.");
    await c.setGeolocation({ latitude: 40.41234, longitude: -3.70456, accuracy: 30 }); await page.getByRole("button", { name: "Mi ubicación" }).click(); await expect(lugar(page)).toHaveText("Tu ubicación"); await expect(page.locator(".mp-detalle")).toContainText("Ubicación lista, con un error de unos 30 m.");
    await expect.poll(() => new URL(page.url()).hash, "el enlace lleva la zona").toBe("#mundo=graves&en=40.40,-3.70"); expect(salen.filter((u) => /40[.,]4123|3[.,]7045/.test(u))).toEqual([]);
    await c.close();
});

test("sin permiso dice por qué, no mueve la página y se puede seguir; al permitirla después, la usa sola", async ({ browser }) => {
    const c = await browser.newContext(), page = await c.newPage(); await abre(page); await page.waitForTimeout(600);
    const alto = () => page.locator(".mp-marco").evaluate((e) => e.getBoundingClientRect().top + scrollY), antes = await alto();
    await page.getByRole("button", { name: "Mi ubicación" }).click(); const falla = page.locator(".ub-falla"); await expect(falla).toContainText("También puedes escribir tu comuna."); expect(await alto(), "el aviso va encima, no empuja").toBe(antes);
    await falla.getByRole("button", { name: "Cerrar" }).click(); await expect(falla).toHaveCount(0);
    await page.getByRole("button", { name: "Mi ubicación" }).click(); await expect(falla).toBeVisible();
    await c.setGeolocation({ latitude: -33.04, longitude: -71.6, accuracy: 20 }); await c.grantPermissions(["geolocation"]);
    if (await falla.getByRole("button", { name: "Volver a intentar" }).count()) await falla.getByRole("button", { name: "Volver a intentar" }).click();
    await expect(lugar(page)).toHaveText("Valparaíso", { timeout: 10_000 }); await expect(falla).toHaveCount(0); await c.close();
});

test("si una fuente no contesta, su fila lo dice, no muestra un cero y las demás siguen", async ({ page }) => {
    await abre(page, "", { luz: null });
    await expect(page.locator(".mp-detalle")).toContainText("Sin datos por ahora de luz."); await expect(fila(page, "Luz").locator(".mp-cifra b")).toHaveCount(0);
    await elige(page, "Luz").check({ force: true }); await expect(page.locator(".mp-zonas")).not.toContainText("comuna");
});

test("de entrada se ve lo último de todo, con su cifra y hace cuánto, y tocar una línea lleva allá", async ({ page }) => {
    await abre(page); await expect(elige(page, "Todo\\s*\\d")).toBeChecked(); const l = page.locator(".mp-detalle .mp-lista li button");
    await expect(l).toHaveText([/^Valparaíso1\.200 clientes sin luzhace 2\d min$/, /^Placilla2 focos de calorhace 4\d min$/, /^Temuco71 µg\/m³ de polvo finohace 1 h$/, /^CalamaSismo de 4,6 a 60 km de profundidadhace 1 h$/, /^Temuco1 foco de calorhace 5 h$/]);
    await l.filter({ hasText: "Calama" }).click(); await expect(lugar(page)).toHaveText("Calama");
});

test("viento y temperatura de ahora son lo medido en los aeropuertos; para más tarde se dice pronóstico", async ({ page }) => {
    await abre(page, "#ver=temperatura"); await expect(zonas(page)).toHaveText([/^Santiago24°$/, /^Puerto Montt11°$/]); await expect(fila(page, "Viento").locator(".mp-cifra b")).toHaveText("35");
    await page.locator(".mp-hora input").fill("2"); await expect(page.locator(".mp-zonas")).toContainText("pronóstico"); await expect(zonas(page).filter({ hasText: "24°" }), "lo medido no se corre a otra hora").toHaveCount(0);
});

test("el nombre que va en el mar también se toca", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 }); await abre(page, "#ver=sismos"); await expect(zonas(page)).toHaveCount(1);
    const tela = page.locator(".mp-tela"), b = (await tela.boundingBox())!;
    // El único sismo es el de Calama: su nombre queda a la izquierda, en el mar, a la altura del punto.
    await expect(async () => {
        for (let y = 90; y < b.height * 0.5; y += 14) { await tela.click({ position: { x: b.width * 0.47, y } }); if (await expect(lugar(page)).toHaveText("Calama", { timeout: 400 }).then(() => true, () => false)) return; if (await page.getByRole("button", { name: "Todo Chile" }).count()) await page.getByRole("button", { name: "Todo Chile" }).click(); }
        expect(await lugar(page).textContent()).toBe("Calama");
    }).toPass({ timeout: 25_000 });
});

test("si una fuente rechaza un pedido por un momento, se vuelve a pedir sola", async ({ page }) => {
    const veces = { lluvia: 0, luz: 0 };
    await abre(page);
    await page.route(/\/api\/mapa\/(luz$|tiempo\/.*lluvia)/, (r) => { const k = r.request().url().includes("lluvia") ? "lluvia" : "luz"; return ++veces[k] === 1 ? r.fulfill({ status: 429, body: "" }) : r.fallback(); });
    await page.reload(); await expect(fila(page, "Lluvia")).toContainText("Sin datos");
    await expect(fila(page, "Lluvia").locator(".mp-cifra b"), "vuelve sin recargar").toHaveCount(1, { timeout: 12_000 }); await expect(fila(page, "Luz").locator(".mp-cifra b")).toHaveCount(1, { timeout: 30_000 });
    expect(veces.lluvia, "sin insistir de más").toBeLessThanOrEqual(3); expect(veces.luz).toBe(2);
});

test("si el fondo no baja, no se pide sin parar", async ({ page }) => {
    const pedidas = new Map<string, number>(); await abre(page);
    await page.route("**/api/mapa/mundo/**", (r) => { const u = r.request().url(); pedidas.set(u, (pedidas.get(u) ?? 0) + 1); return r.fulfill({ status: 503, body: "" }); });
    await elige(page, "Viento").check({ force: true }); for (let i = 0; i < 4; i++) { await page.getByRole("button", { name: "Acercar" }).click(); await page.waitForTimeout(400); }
    expect(pedidas.size).toBeGreaterThan(0); expect(Math.max(...pedidas.values())).toBe(1);
});

/** Lluvia de los últimos 800 días: 1 mm diario en Valparaíso, y 2 mm los últimos siete. Santiago no tiene estación. */
async function conPasado(page: Page) {
    const DIAS = 800, ayer = Math.floor(Date.now() / 86_400_000) - 1, f = (d: number) => new Date(d * 86_400_000).toISOString().slice(0, 10), primero = f(ayer - DIAS + 1), hasta = f(ayer);
    const comunes = { nombre: "Lluvia", unidad: "mm", dia: "lluvia" as const, primero, hasta, provisorio: hasta, fuente: "DMC" }, cabecera: Cabecera = { v: 1, k: "lluvia", tipo: "u16", escala: 0.1, desde: 0, ausente: 65535, dias: DIAS, comunas: [5101, 13101], licencia: "", ...comunes };
    const ficha: Ficha = { ...comunes, resumen: "suma", umbral: { absoluto: 5, relativo: 0.2, dias: 1 }, enlace: "https://climatologia.meteochile.gob.cl/", nota: "", estimadas: [], trozos: [{ archivo: "lluvia-2026.bin.gz", primero, dias: DIAS, hasta, octetos: 1, v: "aa" }] };
    const indice: Indice = { v: 1, comunas: [{ codigo: 5101, nombre: "Valparaíso", region: 5 }, { codigo: 13101, nombre: "Santiago", region: 13 }], indicadores: { lluvia: ficha } };
    const datos = gzipSync(empaca(cabecera, Array.from({ length: DIAS * 2 }, (_, i) => (i >= DIAS ? null : i >= DIAS - 7 ? 2 : 1))));
    await page.route("**/api/mapa/bitacora/**", (r) => (r.request().url().includes("indice.json") ? r.fulfill({ json: indice }) : r.fulfill({ contentType: "application/gzip", body: datos })));
}

test("con la bitácora se elige una semana y se compara con la misma del año anterior; «Ahora» vuelve", async ({ page }) => {
    await abre(page); await expect(page.locator(".mp-cuando"), "sin bitácora no se ofrecen fechas").toHaveCount(0);
    await conPasado(page); await page.reload(); await expect(page.locator(".mp-cuando")).toBeVisible();
    await page.getByText("7 días", { exact: true }).click(); await expect(page.getByText("Comparar con")).toBeVisible();
    await elige(page, "Lluvia").check({ force: true }); await expect(page).toHaveURL(/de=\d{4}-\d\d-\d\d&a=/);
    await page.locator(".mp-zonas li button").first().click(); await expect(lugar(page)).toHaveText("Valparaíso");
    await expect(fila(page, "Lluvia").locator(".mp-cifra b"), "2 mm por 7 días").toHaveText("14"); await expect(page.locator(".mp-zonas")).toContainText(/\b7\b/);
    await page.getByText("Ahora", { exact: true }).click(); await expect(page.getByText("Comparar con")).toHaveCount(0); await expect(page).not.toHaveURL(/de=/);
});

test("cada indicador enlaza a su fuente y el fuego dice a quién llamar", async ({ page }) => {
    await abre(page, "#ver=fuego"); await expect(page.getByRole("link", { name: "130" })).toHaveAttribute("href", "tel:130"); await expect(page.getByRole("link", { name: "132" })).toHaveAttribute("href", "tel:132");
    for (const n of ["Fuego", "Viento", "Temperatura", "Lluvia", "Aire", "Luz", "Ríos", "Sismos"]) { await elige(page, n).check({ force: true }); await expect(page.locator(".mp .mp-origen a").first(), n).toHaveAttribute("href", /^https:\/\//); }
});

for (const ancho of [320, 390, 768, 1280]) test(`a ${ancho} px cabe y nada se corta`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 800 }); await abre(page); await expect(page.locator(".mp-lista li").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(await page.locator(".mp-nombre, .mp-cifra, .mp-nota, .mp-donde h2").evaluateAll((l) => l.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent))).toEqual([]);
    // Con un lugar elegido hay más en la misma línea: ni el panel ni sus botones se salen del margen, y el texto del botón queda al centro.
    await page.goto("/mapa#en=-20.2133,-70.1524"); await expect(lugar(page)).toHaveText("Iquique");
    expect(await page.locator(".mp-donde > *, .mp-busca, .mp-detalle, .mp-suelo").evaluateAll((l) => { const m = document.querySelector("h1")!.getBoundingClientRect().left; return l.filter((e) => e.getBoundingClientRect().right > innerWidth - m + 1).map((e) => e.className); })).toEqual([]);
    expect(await page.locator(".mp-donde .boton").evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e); const t = r.getBoundingClientRect(), b = e.getBoundingClientRect(); return Math.abs(t.left - b.left - (b.right - t.right)); })).toBeLessThan(2);
});

test("el fondo se elige, viaja en el enlace y si le falta una parte lo dice: un hueco no es «aquí no hay nada»", async ({ page }) => {
    await abre(page);
    let mala = true; const pedidas: string[] = [];
    await page.route("**/api/mapa/capa/tsunami/**", (r) => { pedidas.push(r.request().url()); return r.fulfill({ status: mala ? 503 : 204, body: "" }); });
    const fondo = (n: string) => page.getByRole("group", { name: "Fondo del mapa" }).getByRole("radio", { name: n }), panel = page.locator(".mp-suelo");
    await expect(fondo("Relieve")).toBeChecked(); await expect(panel).not.toContainText("Falta una parte");
    await fondo("tsunami").check({ force: true });
    await expect(panel).toContainText("no quiere decir que esté a salvo"); await expect(panel).toContainText("Falta una parte de este fondo");
    expect(new URL(page.url()).hash).toBe("#fondo=tsunami");
    const n = pedidas.length; await page.waitForTimeout(3000); expect(pedidas.length, "mientras falla no se insiste sin parar").toBe(n);
    mala = false; await expect(panel, "se recupera sola").not.toContainText("Falta una parte", { timeout: 15_000 });
    await fondo("Relieve").check({ force: true }); expect(new URL(page.url()).hash).toBe("");
});

test("con los relaves de fondo, tocar uno dice cuál es sin decir si es seguro", async ({ page }) => {
    await page.route("**/mapa/relaves.json", (r) => r.fulfill({ json: [["Tranque Uno", "La Faena", "Taltal", "Abandonado", 1_250_000, -39.4, -71.6]] }));
    await abre(page, "#fondo=relaves&en=-39.40000,-71.60000&z=9");
    const panel = page.locator(".mp-suelo"), tela = page.locator(".mp-tela");
    await expect(panel).toContainText("Toca un cuadrado");
    // El mapa parte centrado en el depósito.
    const c = (await tela.boundingBox())!;
    await expect(async () => { await tela.click({ position: { x: c.width / 2, y: c.height / 2 } }); await expect(panel).toContainText("Tranque Uno, faena La Faena, en Taltal. Abandonado, con 1,3 millones de m³ autorizados.", { timeout: 1000 }); }).toPass({ timeout: 15_000 });
    await expect(panel.getByRole("link", { name: "Hasta dónde llega un derrame" })).toHaveAttribute("href", "/investigacion/relaves"); await expect(panel).toContainText("no dice si es seguro");
});

test("«saltar al contenido» no borra la vista que se había elegido", async ({ page }) => {
    await abre(page, "#ver=luz&en=-33.45000,-70.66000&z=15"); await expect(lugar(page)).toHaveText("Santiago"); await expect(elige(page, "Luz")).toBeChecked();
    await page.evaluate(() => { location.hash = "contenido"; }); await page.waitForTimeout(300);
    await expect(lugar(page)).toHaveText("Santiago"); await expect(elige(page, "Luz")).toBeChecked();
});

test("de cerca se dice la esquina con las calles que el mapa ya bajó, y el enlace guarda el punto exacto", async ({ page }) => {
    test.skip(!(await page.request.get("/api/mapa/mundo/calles/14/4976/9811.gz")).ok(), "este servidor no tiene los mapas de calles");
    await page.goto("/mapa#en=-33.43721,-70.65052&z=16"); await expect(lugar(page)).toHaveText("Santiago");
    await expect(page.locator(".mp-sitio b")).toHaveText(/21 de Mayo/, { timeout: 15_000 }); expect(new URL(page.url()).hash).toBe("#en=-33.43721,-70.65052&z=16");
});

test.describe("las calles de fuera de Chile", () => {
    const TOKIO = "/mapa#en=35.6812,139.7671&z=16", cortaPropias = (page: Page) => page.route("**/api/mapa/mundo/**", (r) => (/\/calles\/([89]|1\d)\//.test(r.request().url()) || r.request().url().includes("/casas/") ? r.fulfill({ status: 404, body: "" }) : r.continue()));
    // Una avenida que cruza la tesela a la altura del punto pedido, como la entrega OpenFreeMap: el dibujo por un lado y el nombre por otro.
    const Y = Math.round(((proyecta(35.6812, 139.7671)[1] * 2 ** 14) % 1) * 4096), CALLE = Int32Array.of(-80, Y, 4176, Y);
    const UNA = Buffer.concat([escribeCapa("transportation_name", [{ tipo: LINEA, p: { class: "primary", name: "Avenida de Prueba" }, trazos: [CALLE] }]), escribeCapa("transportation", [{ tipo: LINEA, p: { class: "primary" }, trazos: [CALLE] }])]);
    const conOfm = async (page: Page, r: { status: number; body: Buffer | string } = { status: 200, body: UNA }) => { const pedidas: string[] = []; await page.route("https://tiles.openfreemap.org/**", (x) => { pedidas.push(x.request().url()); return x.fulfill({ ...r, headers: { "access-control-allow-origin": "*", "content-type": "application/x-protobuf" } }); }); return pedidas; };

    test("sin aceptar no sale ningún pedido, y lo dice con un botón", async ({ page }) => {
        const pedidas = await conOfm(page); await cortaPropias(page); await page.goto(TOKIO);
        await expect(page.locator(".mp-sin")).toBeVisible({ timeout: 15_000 });
        // Sin bajar la página se ve el botón entero: si queda fuera, el mapa parece roto.
        await expect(page.getByRole("button", { name: "Ver las calles" })).toBeInViewport({ ratio: 1 });
        await expect(page.locator(".mp-sin")).toContainText("recibe tu dirección IP y la zona que miras"); expect(pedidas).toEqual([]);
        await page.getByRole("button", { name: "Todo el mundo" }).click(); await expect(page.locator(".mp-sin")).toBeHidden(); expect(pedidas).toEqual([]);
    });
    test("al aceptar llegan, se recuerda al volver, y se quitan desde los créditos", async ({ page }) => {
        const pedidas = await conOfm(page); await cortaPropias(page); await page.goto(TOKIO);
        await page.locator(".mp-sin").getByRole("button", { name: "Ver las calles" }).click(); await expect(page.locator(".mp-sin")).toBeHidden({ timeout: 15_000 }); await expect(page.locator(".mp-mundo .mp-sitio b")).toHaveText("Avenida de Prueba.", { timeout: 15_000 });
        expect(pedidas.length).toBeGreaterThan(0); for (const u of pedidas) expect(u).toMatch(/^https:\/\/tiles\.openfreemap\.org\/planet\/latest\/14\/\d+\/\d+\.pbf$/); expect(new Set(pedidas).size, "ninguna dos veces").toBe(pedidas.length);
        await page.reload(); const antes = pedidas.length; await expect.poll(() => pedidas.length, { timeout: 15_000 }).toBeGreaterThan(antes); await expect(page.locator(".mp-sin")).toBeHidden();
        await page.getByRole("button", { name: "Quitar estas calles" }).click(); await expect(page.locator(".mp-sin")).toBeVisible({ timeout: 15_000 }); expect(await page.evaluate(() => localStorage.getItem("mapa-calles-afuera"))).toBeNull();
    });
    test("si la fuente no responde, lo dice y no queda pidiendo sin parar", async ({ page }) => {
        const pedidas = await conOfm(page, { status: 503, body: "" }); await cortaPropias(page); await page.addInitScript(() => localStorage.setItem("mapa-calles-afuera", "si")); await page.goto(TOKIO);
        await expect(page.locator(".mp-sin")).toBeVisible({ timeout: 15_000 }); await expect(page.locator(".mp-sin")).toContainText("Las calles no llegaron"); expect(pedidas.length).toBeGreaterThan(0); const n = pedidas.length; await page.waitForTimeout(3000); expect(pedidas.length).toBe(n);
    });
});

test("en el teléfono, el filtro que trae el enlace queda entero a la vista aunque las cifras lleguen después", async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1000 }); await abre(page, "#ver=sismos"); await expect(fila(page, "Sismos").locator(".mp-cifra b")).toHaveText("4,6");
    await expect(page.locator(".mp-fila", { has: page.locator("input:checked") })).toBeInViewport({ ratio: 1 });
});
