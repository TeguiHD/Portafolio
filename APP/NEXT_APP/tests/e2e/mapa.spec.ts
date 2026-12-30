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
const hoy: Hoy = { hecho: T, ayer: 5, fuentes: { focos: fuente, viento: fuente }, fijas: 0, lugares: [
    { n: "Placilla", d: 3, la: VALPARAISO[0], lo: VALPARAISO[1], f: 2, frp: 12, u: T - 40, s: ["NOAA-21"], w: [20, 90, 30], p: [[...VALPARAISO, T - 40], [VALPARAISO[0] + 0.004, VALPARAISO[1], T - 40]], g: 38_400 },
    { n: "Temuco", d: 4, la: TEMUCO[0], lo: TEMUCO[1], f: 1, frp: 5, u: T - 300, s: ["NOAA-20"], w: [12, 180, 20], p: [[...TEMUCO, T - 300]], g: null },
] };
const sismos: Sismos = { hecho: T, fuente, sismos: [{ t: T - 90, m: 4.6, k: 60, la: -22.46, lo: -68.93, n: "Calama", d: 5 }] };
const aire: Aire = { hecho: T, fuente, estaciones: [{ k: "1", n: "Las Encinas", la: -38.748, lo: -72.62, c: "Temuco", m: [{ q: "mp25", x: 71, u: "µg/m³", h: 24, t: T - 60, atrasado: false }] }, { k: "2", n: "Parque O’Higgins", la: -33.464, lo: -70.661, c: "Santiago", m: [{ q: "mp25", x: 18, u: "µg/m³", h: 24, t: T - 60, atrasado: false }] }] };
const luz: Luz = { hecho: T, fuente, total: 1250, ayer: 900, comunas: [[5101, 1200], [13101, 50]], sinUbicar: { nombres: 0, clientes: 0 } };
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
/** La línea de una cosa que se mide, y el botón que la abre. */
const fila = (page: Page, n: string) => page.locator(".mp-lineas > li").filter({ has: page.locator(".mp-nombre", { hasText: new RegExp(`^${n}$`) }) }), boton = (page: Page, n: string) => fila(page, n).locator("h2 button");
const elige = async (page: Page, n: string) => { await boton(page, n).click(); await expect(boton(page, n)).toHaveAttribute("aria-expanded", "true"); };
const abierta = (page: Page) => page.locator(".mp-abierta"), lista = (page: Page) => page.locator(".mp-abierta > .mp-lista > li > button"), ultimo = (page: Page) => page.locator(".mp-ultimo > .mp-lista > li > button"), ficha = (page: Page) => page.locator(".mp-ficha");
/** El lugar puesto se lee en el buscador. */
const lugar = (page: Page) => page.getByRole("combobox", { name: "Comuna, ciudad o coordenadas" }), hash = (page: Page) => new URL(page.url()).hash;
const busca = async (page: Page, q: string) => { await lugar(page).fill(q); await lugar(page).press("Enter"); };

test("abrir una línea deja en el mapa y en la lista solo eso; otra la reemplaza, y cerrarla vuelve a lo principal", async ({ page }) => {
    await abre(page); await expect(ultimo(page).first()).toBeVisible(); await expect(abierta(page)).toHaveCount(0);
    await elige(page, "Fuego"); await expect(lista(page)).toHaveText([/^PlacillaHace 4\d min2 focos$/, /^TemucoHace 5 h1 foco$/]); await expect(page.locator(".mp-ultimo")).toHaveCount(0); expect(hash(page)).toBe("#ver=fuego");
    await elige(page, "Sismos"); await expect(boton(page, "Fuego")).toHaveAttribute("aria-expanded", "false"); await expect(lista(page)).toHaveText([/^CalamaHace 1 h4,6$/]);
    await boton(page, "Sismos").click(); await expect(abierta(page)).toHaveCount(0); await expect(ultimo(page).first()).toBeVisible(); expect(hash(page)).toBe("");
});

test("al cambiar de línea, la que se tocó no se mueve de donde estaba", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 }); await abre(page); await elige(page, "Fuego"); await expect(lista(page)).toHaveCount(2);
    const donde = () => boton(page, "Lluvia").evaluate((e) => Math.round(e.getBoundingClientRect().top)); await boton(page, "Lluvia").scrollIntoViewIfNeeded(); const antes = await donde();
    await boton(page, "Lluvia").click(); await expect(boton(page, "Lluvia")).toHaveAttribute("aria-expanded", "true"); expect(Math.abs((await donde()) - antes)).toBeLessThanOrEqual(2);
});

test("cada cifra dice cuánto cambió contra ayer a esta hora, y con palabras para quien no ve la flecha", async ({ page }) => {
    await abre(page); await expect(fila(page, "Fuego").locator(".mp-cambio")).toHaveAttribute("data-tono", "bien"); await expect(fila(page, "Fuego").locator(".mp-cambio")).toContainText("2 menos que ayer a esta hora");
    await expect(fila(page, "Luz").locator(".mp-cambio")).toHaveAttribute("data-tono", "mal"); await expect(fila(page, "Luz").locator(".mp-cambio")).toContainText("350 más que ayer a esta hora");
    await expect(fila(page, "Ríos").locator(".mp-cambio svg"), "sin el dato de ayer no hay flecha").toHaveCount(0);
});

test("lo que se toca en la lista dice ahí mismo qué es, cuándo, quién lo informa y con qué enlace", async ({ page }) => {
    await abre(page); await ultimo(page).filter({ hasText: "Calama" }).click();
    await expect(ficha(page)).toHaveCount(1); await expect(ficha(page)).toContainText("60 km de profundidad"); await expect(ficha(page)).toContainText("A 5 km de Calama"); await expect(ficha(page)).toContainText(/hace 1 h/); await expect(ficha(page)).toContainText(/Leída (recién|hace)/);
    await expect(ficha(page).getByRole("link", { name: "Centro Sismológico Nacional" })).toHaveAttribute("href", "https://www.sismologia.cl/"); await expect(ficha(page).getByRole("link", { name: "Cuánto cambió este lugar" })).toHaveAttribute("href", /^\/planeta#en=-22\.46,-68\.93.*&ver=paisaje$/);
    expect(hash(page)).toBe("#dato=-22.460,-68.930");
    await ultimo(page).filter({ hasText: "Calama" }).click(); await expect(ficha(page)).toHaveCount(0); expect(hash(page)).toBe("");
});

test("el enlace vuelve a abrir la ficha con su título; se cierra, y de ella se pasa a todo lo de ese lugar", async ({ page }) => {
    await abre(page, "#ver=sismos&dato=-22.460,-68.930"); await expect(ficha(page).locator("h2")).toHaveText("Sismo de 4,6"); await expect(boton(page, "Sismos")).toHaveAttribute("aria-expanded", "true");
    await ficha(page).getByRole("button", { name: "Cerrar" }).click(); await expect(ficha(page)).toHaveCount(0); expect(hash(page)).toBe("#ver=sismos");
    await lista(page).first().click(); await ficha(page).getByRole("button", { name: "Ver este lugar" }).click(); await expect(lugar(page)).toHaveValue("Calama");
});

test("la hora mueve a la vez la línea, la lista y la dirección", async ({ page }) => {
    await abre(page); await elige(page, "Lluvia");
    const hora = page.locator(".mp-hora input"), cuantas = async () => Number(/(\d+) comunas/.exec((await abierta(page).textContent())!)?.[1] ?? 0);
    await expect.poll(cuantas).toBeGreaterThan(50); const antes = await cuantas(); await expect(boton(page, "Lluvia")).toContainText("5,0 mm");
    await hora.fill("2"); await expect.poll(cuantas, "llueve también en el centro").toBeGreaterThan(antes + 100); await expect(boton(page, "Lluvia")).toContainText("10,0 mm");
    expect(hash(page)).toContain("h=2"); expect(hash(page)).toContain("ver=lluvia");
});

test("con un solo campo se llega por comuna, por ciudad de otro país, por coordenadas o por un enlace", async ({ page }) => {
    await abre(page, "#ver=luz&en=-33.04,-71.6"); await expect(boton(page, "Luz")).toHaveAttribute("aria-expanded", "true"); await expect(lugar(page)).toHaveValue("Valparaíso");
    await busca(page, "temuco"); await expect(lugar(page)).toHaveValue("Temuco");
    await busca(page, "33°27'S 70°40'O"); await expect(lugar(page)).toHaveValue("Santiago");
    await busca(page, "12, 34, 56"); await expect(page.locator(".mp-busca [role=status]:not(.ub-voz)")).toContainText("no se entienden");
    await busca(page, "48.85, 2.35"); await expect(lugar(page)).toHaveValue("48.85000, 2.35000"); await expect.poll(() => hash(page)).toMatch(/&?en=48\.85000,2\.35000&z=16$/);
    await busca(page, "18.9402, 72.8356"); await expect(lugar(page), "Bombay, no el mar frente a Arica").toHaveValue("18.94020, 72.83560"); await busca(page, "33.45, 70.67"); await expect(lugar(page), "sin signo es Santiago").toHaveValue("Santiago");
    await busca(page, "mendoza"); await expect(page.locator(".mp-pais select")).toHaveValue("AR"); await busca(page, "temuco"); await expect(lugar(page)).toHaveValue("Temuco"); await expect(page.locator(".mp-pais select")).toHaveValue("CL");
    await page.getByRole("button", { name: "Quitar Temuco" }).click(); await expect(lugar(page)).toHaveValue(""); await expect(lugar(page)).toBeFocused();
});

test("el buscador no deja lo escrito a la mano de otra página ni del navegador", async ({ page }) => {
    await abre(page); await expect(lugar(page)).not.toHaveAttribute("name"); await expect(lugar(page)).toHaveAttribute("autocomplete", "off");
});

test("qué hacer en una emergencia está a la vista de entrada, con una línea abierta y con un lugar puesto, y una sola vez", async ({ page }) => {
    const aviso = page.locator(".mp-panel").getByRole("link", { name: "Qué hacer en una emergencia" }), una = async (que: string) => { await expect(aviso, que).toHaveCount(1); await expect(aviso, que).toBeVisible(); await expect(aviso).toHaveAttribute("href", "/emergencia"); await expect(aviso.locator(".."), que).toContainText("Esto no es una alerta oficial."); };
    await abre(page); await expect(ultimo(page).first()).toBeVisible(); await una("de entrada");
    await elige(page, "Sismos"); await una("con una línea abierta"); await expect(page.locator(".mp-llama")).toHaveCount(0);
    await elige(page, "Fuego"); await una("con el fuego abierto"); await expect(page.locator(".mp-llama")).toHaveText(/^Si el fuego está cerca, sal ahora\. Qué hacer en un incendio\. Si ves fuego, llama al 132 de Bomberos\./); await expect(page.locator(".mp-llama").getByRole("link", { name: "Qué hacer en un incendio" })).toHaveAttribute("href", "/emergencia#incendio");
    await busca(page, "temuco"); await expect(lugar(page)).toHaveValue("Temuco"); await una("con un lugar y una línea abierta"); await boton(page, "Fuego").click(); await expect(abierta(page)).toHaveCount(0); await una("con un lugar puesto");
});

test("con mi ubicación llega a la comuna, dice qué tan fina es y el enlace no la lleva", async ({ browser }) => {
    const c = await browser.newContext({ permissions: ["geolocation"], geolocation: { latitude: -33.04123, longitude: -71.60456, accuracy: 38 } }), page = await c.newPage(), salen: string[] = [], sitio = page.locator(".mp-sitio"), ubica = page.getByRole("button", { name: "Mi ubicación" });
    page.on("request", (r) => salen.push(r.url() + (r.postData() ?? ""))); await abre(page); await expect(page.locator("main")).toContainText("Tu ubicación exacta no se manda: el mapa pide los cuadros que la rodean, de cerca de un kilómetro.");
    await ubica.click(); await expect(lugar(page)).toHaveValue("Valparaíso"); await expect(sitio).toContainText("Ubicación lista, con un error de unos 40 m."); await expect(sitio.getByRole("link"), "ni siquiera al pasar a la otra página").toHaveAttribute("href", "/planeta#en=-33.00,-71.60");
    await expect.poll(() => hash(page)).toMatch(/en=/); const [la, lo] = /en=([-\d.]+),([-\d.]+)/.exec(page.url())!.slice(1).map(Number) as [number, number];
    expect(Math.hypot(la + 33.04123, lo + 71.60456), "el enlace lleva el centro de la comuna").toBeGreaterThan(0.001); expect(salen.filter((u) => /33[.,]0412|71[.,]6045/.test(u)), "ningún pedido lleva el punto").toEqual([]);
    const cuadros = () => salen.flatMap((u) => { const z = /\/api\/mapa\/mundo\/\w+\/(\d+)\//.exec(u); return z ? [Number(z[1])] : []; }); await expect.poll(() => Math.max(0, ...cuadros())).toBeGreaterThanOrEqual(14);
    await c.setGeolocation({ latitude: -33.45, longitude: -70.66, accuracy: 24_000 }); await ubica.click(); await expect(sitio).toContainText("Ubicación muy aproximada, con un error de unos 24 km.");
    await c.setGeolocation({ latitude: 40.41234, longitude: -3.70456, accuracy: 30 }); await ubica.click(); await expect(lugar(page)).toHaveValue("Tu ubicación"); await expect(sitio).toContainText("Ubicación lista, con un error de unos 30 m.");
    await expect.poll(() => hash(page), "el enlace lleva la zona").toMatch(/en=40\.40,-3\.70$/); expect(salen.filter((u) => /40[.,]4123|3[.,]7045/.test(u))).toEqual([]); expect(Math.max(...cuadros()), "uno más fino mediría menos del kilómetro que dice la página").toBeLessThanOrEqual(15);
    await c.close();
});

test("sin permiso dice por qué, no mueve la página y se puede seguir; al permitirla después, la usa sola", async ({ browser }) => {
    const c = await browser.newContext(), page = await c.newPage(); await abre(page); await page.waitForTimeout(600);
    const alto = () => page.locator(".mp-datos").evaluate((e) => e.getBoundingClientRect().top + scrollY), antes = await alto();
    await page.getByRole("button", { name: "Mi ubicación" }).click(); const falla = page.locator(".ub-falla"); await expect(falla).toContainText("También puedes escribir tu comuna."); expect(await alto(), "el aviso va encima, no empuja").toBe(antes);
    await falla.getByRole("button", { name: "Cerrar" }).click(); await expect(falla).toHaveCount(0);
    await page.getByRole("button", { name: "Mi ubicación" }).click(); await expect(falla).toBeVisible();
    await c.setGeolocation({ latitude: -33.04, longitude: -71.6, accuracy: 20 }); await c.grantPermissions(["geolocation"]);
    if (await falla.getByRole("button", { name: "Volver a intentar" }).count()) await falla.getByRole("button", { name: "Volver a intentar" }).click();
    await expect(lugar(page)).toHaveValue("Valparaíso", { timeout: 10_000 }); await expect(falla).toHaveCount(0); await c.close();
});

test("si una fuente no contesta, su línea lo dice, no muestra un cero y las demás siguen", async ({ page }) => {
    await abre(page, "", { luz: null });
    await expect(page.locator(".mp-ultimo")).toContainText("Sin datos por ahora de luz."); await expect(boton(page, "Luz")).toContainText("Sin datos"); await expect(fila(page, "Luz").locator(".mp-cifra b")).toHaveCount(0); await expect(fila(page, "Fuego").locator(".mp-cifra b")).toHaveText("3");
    await elige(page, "Luz"); await expect(abierta(page)).toContainText("Sin datos por ahora"); await expect(abierta(page)).not.toContainText("comuna");
});

test("de entrada se ve lo principal de todo, con su cifra y hace cuánto", async ({ page }) => {
    await abre(page); await expect(page.locator(".mp-ultimo h2")).toHaveText("Lo principal en 24 horas"); await expect(ultimo(page)).toHaveText([/^Valparaíso1\.200 clientes sin luzhace 2\d min$/, /^Placilla2 focos de calorhace 4\d min$/, /^Temuco71 µg\/m³ de polvo finohace 1 h$/, /^CalamaSismo de 4,6 a 60\skm de profundidadhace 1 h$/, /^Temuco1 foco de calorhace 5 h$/]);
});

test("viento y temperatura de ahora son lo medido en los aeropuertos; para más tarde se dice pronóstico", async ({ page }) => {
    await abre(page, "#ver=temperatura"); await expect(lista(page)).toHaveText([/^SantiagoHace 2\d min24°$/, /^Puerto MonttHace 2\d min11°$/]); await expect(fila(page, "Viento").locator(".mp-cifra b")).toHaveText("35");
    await page.locator(".mp-hora input").fill("2"); await expect(abierta(page)).toContainText("pronóstico"); await expect(lista(page).filter({ hasText: "24°" }), "lo medido no se corre a otra hora").toHaveCount(0);
});

test("en el mapa se toca el punto o su nombre, que va en el mar, y sale la misma ficha", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 }); await abre(page, "#ver=sismos"); await expect(lista(page)).toHaveCount(1);
    const tela = page.locator(".mp-tela"), b = (await tela.boundingBox())!;
    // El único sismo es el de Calama: su nombre queda a la izquierda, en el mar, a la altura del punto.
    await expect(async () => { for (let y = 20; y < b.height * 0.5; y += 14) { await tela.click({ position: { x: b.width * 0.47, y } }); if (await expect(ficha(page)).toHaveCount(1, { timeout: 300 }).then(() => true, () => false)) return; } expect(await ficha(page).count()).toBe(1); }).toPass({ timeout: 25_000 });
    await expect(ficha(page).locator("h2")).toHaveText("Sismo de 4,6"); await expect(ficha(page)).toBeInViewport({ ratio: 1 });
});

test("si una fuente rechaza un pedido por un momento, se vuelve a pedir sola", async ({ page }) => {
    const veces = { lluvia: 0, luz: 0 };
    await abre(page);
    await page.route(/\/api\/mapa\/(luz$|tiempo\/.*lluvia)/, (r) => { const k = r.request().url().includes("lluvia") ? "lluvia" : "luz"; return ++veces[k] === 1 ? r.fulfill({ status: 429, body: "" }) : r.fallback(); });
    await page.reload(); await expect(boton(page, "Lluvia")).toContainText("Sin datos");
    await expect(fila(page, "Lluvia").locator(".mp-cifra b"), "vuelve sin recargar").toHaveCount(1, { timeout: 12_000 }); await expect(fila(page, "Luz").locator(".mp-cifra b")).toHaveCount(1, { timeout: 30_000 });
    expect(veces.lluvia, "sin insistir de más").toBeLessThanOrEqual(3); expect(veces.luz).toBe(2);
});

test("si el fondo no baja, no se pide sin parar", async ({ page }) => {
    const pedidas = new Map<string, number>(); await abre(page);
    await page.route("**/api/mapa/mundo/**", (r) => { const u = r.request().url(); pedidas.set(u, (pedidas.get(u) ?? 0) + 1); return r.fulfill({ status: 503, body: "" }); });
    await elige(page, "Viento"); for (let i = 0; i < 4; i++) { await page.getByRole("button", { name: "Acercar" }).click(); await page.waitForTimeout(400); }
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
    await abre(page, "#ver=lluvia"); await expect(boton(page, "Lluvia")).toHaveAttribute("aria-expanded", "true"); await expect(page.locator(".mp-cuando"), "sin bitácora no se ofrecen fechas").toHaveCount(0);
    await conPasado(page); await page.reload(); await expect(page.locator(".mp-cuando")).toBeVisible();
    await page.getByText("7 días", { exact: true }).click(); await expect(page.getByText("Comparar con")).toBeVisible(); await expect(page).toHaveURL(/de=\d{4}-\d\d-\d\d&a=/);
    await lista(page).first().click(); await expect(lugar(page)).toHaveValue("Valparaíso");
    await expect(fila(page, "Lluvia").locator(".mp-cifra b"), "2 mm por 7 días").toHaveText("14"); await expect(abierta(page)).toContainText(/\b7\b/);
    await page.getByText("Ahora", { exact: true }).click(); await expect(page.getByText("Comparar con")).toHaveCount(0); await expect(page).not.toHaveURL(/de=/);
});

test("cada línea enlaza a su fuente y el fuego dice a quién llamar", async ({ page }) => {
    await abre(page, "#ver=fuego"); await expect(page.getByRole("link", { name: "130" })).toHaveAttribute("href", "tel:130"); await expect(page.getByRole("link", { name: "132" })).toHaveAttribute("href", "tel:132");
    await boton(page, "Fuego").click(); for (const n of ["Fuego", "Viento", "Temperatura", "Lluvia", "Aire", "Luz", "Ríos", "Sismos"]) { await elige(page, n); await expect(abierta(page).locator(".mp-origen a").first(), n).toHaveAttribute("href", /^https:\/\//); }
});

for (const [ancho, alto] of [[320, 640], [390, 844], [768, 1024], [1280, 800], [1920, 1080]] as const) test(`a ${ancho} px cabe, nada se corta y nada del sitio tapa el mapa`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto }); await abre(page); await expect(ultimo(page).first()).toBeVisible();
    const desborda = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth), cortados = () => page.locator(".mp-nombre, .mp-cifra, .mp-cambio, .mp-pais select, .mp-ficha h2").evaluateAll((l) => l.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
    /** Lo que hay encima del mapa y no es del mapa, mirando 60 puntos de lo que se ve de él. */
    const encima = () => page.evaluate(() => { const m = document.querySelector(".mp-marco")!, r = m.getBoundingClientRect(), a = Math.max(0, r.top), z = Math.min(innerHeight, r.bottom), mal = new Set<string>(); for (let i = 1; i < 11; i++) for (let j = 1; j < 7; j++) { const e = document.elementFromPoint(r.left + (r.width * i) / 11, a + ((z - a) * j) / 7); if (e && !m.contains(e)) mal.add(e.className || e.tagName); } return { alto: z - a, mal: [...mal] }; });
    expect(await desborda()).toBeLessThanOrEqual(0); expect(await cortados()).toEqual([]); expect((await encima()).mal).toEqual([]);
    for (const y of [200, 500]) { await page.evaluate((top) => scrollTo({ top, behavior: "instant" }), y); await page.waitForTimeout(350); const e = await encima(); expect(e.mal, `con la página en ${y}`).toEqual([]); expect(e.alto, "el mapa sigue a la vista").toBeGreaterThan(200); }
    await ultimo(page).first().click(); await expect(ficha(page)).toBeVisible(); expect(await desborda()).toBeLessThanOrEqual(0);
    await page.goto("/mapa#ver=viento&en=-20.2133,-70.1524"); await expect(lugar(page)).toHaveValue("Iquique"); await expect(abierta(page)).toBeVisible(); expect(await desborda()).toBeLessThanOrEqual(0); expect(await cortados()).toEqual([]);
    for (const e of await page.locator(".mp-lineas h2 button, .mp-pais select, .mp-lupa, .mp-aqui").all()) expect((await e.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});

/** Todo lo medido es de hace nueve horas: ni una cifra puede leerse como de ahora, y la hora no puede quedar cortada. */
const N = T - 540, deNueve: Fuente = { visto: N, revisado: N, falla: true };
const VIEJOS = {
    hoy: { ...hoy, fuentes: { focos: deNueve, viento: fuente }, lugares: hoy.lugares.map((l, i) => ({ ...l, f: i ? 101 : 21, u: N, p: l.p.map(([la, lo]) => [la, lo, N]) })) },
    sismos: { hecho: N, fuente: deNueve, emsc: N, sismos: sismos.sismos.map((s) => ({ ...s, t: N - 90 })) }, luz: { ...luz, fuente: deNueve, total: 31_257 },
    aire: { ...aire, fuente: deNueve, estaciones: Array.from({ length: 30 }, (_, i) => ({ ...aire.estaciones[0]!, k: `v${i}`, la: aire.estaciones[0]!.la + i / 1000, m: [{ ...aire.estaciones[0]!.m[0]!, t: N, atrasado: true }] })) },
    rios: { ...rios, fuente: deNueve, alertas: [{ k: "1", n: "Río Maipo", la: -33.6, lo: -70.4, c: 13203, nivel: 3, x: 5, umbral: 4, t: N }] }, medido: { ...medido, fuente: deNueve, estaciones: medido.estaciones.map((x) => ({ ...x, t: N })) },
};
for (const ancho of [320, 360, 390]) test(`a ${ancho} px, lo que es de hace nueve horas lo dice en su línea sin cortarse ni tapar nada`, async ({ page }) => {
    const mal = () => page.locator(".mp-lineas h2 > button").evaluateAll((l) => l.flatMap((b) => {
        const caja = (q: string) => { const e = b.querySelector(q)!, r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); }, n = caja(".mp-nombre"), c = caja(".mp-cifra"), d = b.querySelector(".mp-cambio svg")?.getBoundingClientRect();
        return n.right > c.left + 1 || (d && c.right > d.left + 1) || c.right > innerWidth || c.bottom > b.getBoundingClientRect().bottom + 1 ? [b.textContent] : [];
    }));
    await page.setViewportSize({ width: ancho, height: 800 }); await abre(page, "", VIEJOS);
    for (const [n, dice] of [["Fuego", "122 focos, hace 9 h"], ["Sismos", "1 en 24 h, hasta hace 9 h"], ["Luz", "31.257 sin luz, hace 9 h"], ["Ríos", "1 en alerta, hace 9 h"], ["Aire", "30 sobre la norma, hace 9 h"], ["Temperatura", "24° máx., hace 9 h"], ["Viento", "35 km/h máx., hace 9 h"]] as const) await expect(boton(page, n).locator(".mp-cifra"), n).toHaveText(dice);
    expect(await mal()).toEqual([]); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await busca(page, "valparaiso"); await expect(lugar(page)).toHaveValue("Valparaíso"); await expect(boton(page, "Fuego").locator(".mp-cifra")).toHaveText(/^\d+\skm, visto\shace\s9\sh$/); await expect(boton(page, "Luz").locator(".mp-cifra")).toHaveText("1.200 sin luz, hace 9 h"); expect(await mal()).toEqual([]);
    await busca(page, "santiago"); await expect(lugar(page)).toHaveValue("Santiago"); await expect(boton(page, "Temperatura").locator(".mp-cifra")).toHaveText("24°, hace 9 h"); expect(await mal()).toEqual([]);
});

test("en el teléfono, la línea que trae el enlace queda a la vista bajo el mapa", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 700 }); await abre(page, "#ver=viento"); await expect(boton(page, "Viento")).toBeInViewport({ ratio: 1 }); await expect(page.locator(".mp-marco")).toBeInViewport({ ratio: 0.9 });
});

test("el fondo se elige, viaja en el enlace y si le falta una parte lo dice: un hueco no es «aquí no hay nada»", async ({ page }) => {
    await abre(page);
    let mala = true; const pedidas: string[] = [];
    await page.route("**/api/mapa/capa/tsunami/**", (r) => { pedidas.push(r.request().url()); return r.fulfill({ status: mala ? 503 : 204, body: "" }); });
    const panel = page.locator(".mp-suelo"), fondo = (n: string) => panel.getByRole("radio", { name: n }); await panel.locator("summary").click();
    await expect(fondo("Relieve")).toBeChecked(); await expect(panel).not.toContainText("Falta una parte");
    await fondo("tsunami").check({ force: true });
    await expect(panel).toContainText("no quiere decir que esté a salvo"); await expect(panel).toContainText("Falta una parte de este fondo"); expect(hash(page)).toBe("#fondo=tsunami");
    const n = pedidas.length; await page.waitForTimeout(3000); expect(pedidas.length, "mientras falla no se insiste sin parar").toBe(n);
    mala = false; await expect(panel, "se recupera sola").not.toContainText("Falta una parte", { timeout: 15_000 });
    await fondo("Relieve").check({ force: true }); expect(hash(page)).toBe("");
});

test("con los relaves de fondo, tocar uno dice cuál es sin decir si es seguro", async ({ page }) => {
    await page.route("**/mapa/relaves.json", (r) => r.fulfill({ json: [["Tranque Uno", "La Faena", "Taltal", "Abandonado", 1_250_000, -39.4, -71.6]] }));
    await abre(page, "#fondo=relaves&en=-39.40000,-71.60000&z=9");
    const tela = page.locator(".mp-tela"), c = (await tela.boundingBox())!;
    // El mapa parte centrado en el depósito.
    await expect(async () => { await tela.click({ position: { x: c.width / 2, y: c.height / 2 } }); await expect(ficha(page).locator("h2")).toContainText("Tranque Uno", { timeout: 1000 }); }).toPass({ timeout: 15_000 });
    await expect(ficha(page)).toContainText("Taltal"); await expect(ficha(page)).toContainText("Abandonado"); await expect(ficha(page)).toContainText("1,3 millones de m³"); await expect(ficha(page)).toContainText(/no dice si es seguro/i);
});

test("«saltar al contenido» no borra la vista que se había elegido", async ({ page }) => {
    await abre(page, "#ver=luz&en=-33.45000,-70.66000&z=15"); await expect(lugar(page)).toHaveValue("Santiago"); await expect(boton(page, "Luz")).toHaveAttribute("aria-expanded", "true");
    await page.evaluate(() => { location.hash = "contenido"; }); await page.waitForTimeout(300);
    await expect(lugar(page)).toHaveValue("Santiago"); await expect(boton(page, "Luz")).toHaveAttribute("aria-expanded", "true");
});

test("de cerca se dice la esquina con las calles que el mapa ya bajó, y el enlace guarda el punto exacto", async ({ page }) => {
    test.skip(!(await page.request.get("/api/mapa/mundo/calles/14/4976/9811.gz")).ok(), "este servidor no tiene los mapas de calles");
    await page.goto("/mapa#en=-33.43721,-70.65052&z=16"); await expect(lugar(page)).toHaveValue("Santiago");
    await expect(page.locator(".mp-sitio b")).toHaveText(/21 de Mayo/, { timeout: 15_000 }); expect(hash(page)).toBe("#en=-33.43721,-70.65052&z=16");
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
        await page.locator(".mp-pais select").selectOption("mundo"); await expect(page.locator(".mp-sin")).toBeHidden(); expect(pedidas).toEqual([]);
    });
    test("al aceptar llegan, se recuerda al volver, y se quitan desde los créditos", async ({ page }) => {
        const pedidas = await conOfm(page); await cortaPropias(page); await page.goto(TOKIO);
        await page.locator(".mp-sin").getByRole("button", { name: "Ver las calles" }).click(); await expect(page.locator(".mp-sin")).toBeHidden({ timeout: 15_000 }); await expect(page.locator(".mp-sitio b")).toHaveText("Avenida de Prueba.", { timeout: 15_000 });
        expect(pedidas.length).toBeGreaterThan(0); for (const u of pedidas) expect(u).toMatch(/^https:\/\/tiles\.openfreemap\.org\/planet\/latest\/14\/\d+\/\d+\.pbf$/); expect(new Set(pedidas).size, "ninguna dos veces").toBe(pedidas.length);
        await page.reload(); const antes = pedidas.length; await expect.poll(() => pedidas.length, { timeout: 15_000 }).toBeGreaterThan(antes); await expect(page.locator(".mp-sin")).toBeHidden();
        await page.getByRole("button", { name: "Quitar estas calles" }).click(); await expect(page.locator(".mp-sin")).toBeVisible({ timeout: 15_000 }); expect(await page.evaluate(() => localStorage.getItem("mapa-calles-afuera"))).toBeNull();
    });
    test("si la fuente no responde, lo dice y no queda pidiendo sin parar", async ({ page }) => {
        const pedidas = await conOfm(page, { status: 503, body: "" }); await cortaPropias(page); await page.addInitScript(() => localStorage.setItem("mapa-calles-afuera", "si")); await page.goto(TOKIO);
        await expect(page.locator(".mp-sin")).toBeVisible({ timeout: 15_000 }); await expect(page.locator(".mp-sin")).toContainText("Las calles no llegaron"); expect(pedidas.length).toBeGreaterThan(0); const n = pedidas.length; await page.waitForTimeout(3000); expect(pedidas.length).toBe(n);
    });
});
