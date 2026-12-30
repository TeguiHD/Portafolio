import { expect, test, type Page } from "@playwright/test";
import { jpeg } from "../../src/modules/planeta/fotos/jpeg";
import { gzipSync } from "node:zlib";
import { arma, type Motivo } from "../../src/modules/planeta/fotos/paquete";
import { casillas, cuadroDe, LADO, PESA } from "../../src/modules/planeta/paisaje/celdas";
import { aUtm } from "../../src/modules/planeta/utm";

/* «Paisaje» en pantalla: si cambió, sus dos fotos y lo que cambió cerca. El mapa de cambios y las fotos se arman aquí: ninguna prueba le pide nada al satélite. */
const lisa = (r: number, g: number, b: number) => { const p = new Uint8Array(512 * 512 * 3); for (let i = 0; i < p.length; i += 3) p.set([r, g, b], i); return jpeg(p, 512, 512, 80) as Uint8Array<ArrayBuffer>; };
type Punto = [number, number];
const SANTIAGO: Punto = [-33.45, -70.67], AZUL = lisa(30, 60, 200), NARANJA = lisa(200, 120, 20);
/** Un par con el punto al medio. */
function par([la, lo]: Punto, antes = "2017-02-18", despues = "2026-02-16"): Buffer {
    const huso = lo < -72 ? 18 : 19, u = aUtm(la, lo, huso, true), d = (n: number) => Math.round(n / 10) * 10;
    return Buffer.from(arma({ antes: { fecha: antes, jpeg: AZUL }, despues: { fecha: despues, jpeg: NARANJA }, donde: { huso, x: d(u.x) - 2560, y: d(u.y) + 2560 } }));
}
const PAR = par(SANTIAGO);
const fotos = (page: Page) => page.locator(".pl-fotos"), boton = (page: Page) => fotos(page).getByRole("button", { name: "Ver cómo era y cómo está" }), barra = (page: Page) => fotos(page).getByRole("slider", { name: "Cuánto se ve de cada foto" });
/** Contesta en vez del servidor. Devuelve lo que se fue pidiendo. */
async function responde(page: Page, como: (n: number) => { status?: number; body?: Buffer; espera?: number; de?: string }) {
    const pedidos: { url: string; punto?: string }[] = [];
    await page.route("**/api/planeta/fotos*", async (r) => { pedidos.push({ url: r.request().url(), punto: r.request().headers()["x-punto"] }); const punto = r.request().headers()["x-punto"], { espera = 0, status = 200, body = Buffer.alloc(0), de = punto } = como(pedidos.length); await new Promise((y) => setTimeout(y, espera)); await r.fulfill({ status, body, contentType: "application/octet-stream", headers: { "x-punto": de ?? "" } }).catch(() => {}); });
    return pedidos;
}
/** El mapa de cambios: quieto, salvo un cuadro de `lado` celdas en cada punto. */
async function mapa(page: Page, cambios: { en: Punto; seguro?: number; anio?: number; lado?: number }[] = [{ en: SANTIAGO }]) {
    const teselas = new Map<string, Uint8Array>(), PLANO = LADO * LADO;
    for (const { en, seguro = 95, anio = 2021, lado = 5 } of cambios) for (const q of casillas(cuadroDe(...en, 8))) {
        const t = teselas.get(q.tesela) ?? new Uint8Array(PESA); teselas.set(q.tesela, t);
        if (Math.abs(q.f) <= lado >> 1 && Math.abs(q.c) <= lado >> 1) { t[q.i] = 16 | (anio - 2017); t[PLANO + q.i] = seguro; }
    }
    const quieta = gzipSync(new Uint8Array(PESA));
    await page.route("**/api/planeta/paisaje/*.gz*", (r) => { const t = teselas.get(/paisaje\/(.+)\.gz/.exec(r.request().url())![1]!); return r.fulfill({ status: 200, contentType: "application/gzip", body: t ? gzipSync(t) : quieta }); });
}
const PAISAJE = "&ver=paisaje", en = ([la, lo]: Punto) => `#en=${la},${lo}${PAISAJE}`;
const abre = async (page: Page, hash = en(SANTIAGO)) => { await mapa(page); await page.goto(`/planeta${hash}`); await expect(boton(page)).toBeVisible(); await page.waitForLoadState("networkidle"); };

const linea = (page: Page) => page.locator("li[data-de=paisaje]"), paisaje = (page: Page) => page.locator(".pl-paisaje");

test("no se pide ninguna foto hasta apretar el botón, el lugar no va en la dirección y lo de arriba no se mueve", async ({ page }) => {
    const pedidos = await responde(page, () => ({ body: PAR, espera: 300 })), partes: Promise<string>[] = []; page.on("response", (r) => { if (r.request().resourceType() === "script") partes.push(r.text().catch(() => "")); });
    const comparador = async () => (await Promise.all(partes)).some((t) => t.includes("nto se ve de cada foto"));
    await abre(page); await fotos(page).scrollIntoViewIfNeeded(); await page.waitForTimeout(400); expect(pedidos).toEqual([]); await expect(fotos(page).locator(".pl-cuadro")).toHaveCount(0); expect(await comparador(), "el comparador no viene con la página").toBe(false);
    const alto = () => fotos(page).evaluate((e) => Math.round(e.getBoundingClientRect().top + scrollY)), cuadro = () => fotos(page).locator(".pl-cuadro").evaluate((e) => Math.round(e.getBoundingClientRect().height)), antes = await alto();
    await boton(page).click(); await expect(fotos(page).locator(".pl-cuadro")).toContainText("Buscando dos fotos sin nubes"); const buscando = await cuadro(); expect(await alto()).toBe(antes);
    await expect(fotos(page).locator("img")).toHaveCount(2); expect(await alto()).toBe(antes); expect(await cuadro(), "el cuadro ya tenía el tamaño de las fotos").toBe(buscando); expect(await comparador()).toBe(true);
    expect(pedidos).toEqual([{ url: expect.stringMatching(/\/api\/planeta\/fotos$/), punto: "-33.45,-70.67" }]);
    await expect(fotos(page).locator("time")).toHaveText(["16 feb 2026", "18 feb 2017"]); await expect(fotos(page).locator(".pl-credito")).toHaveText("Contiene datos Copernicus Sentinel modificados 2017 y 2026.");
    await expect(fotos(page).getByRole("img", { name: "Santiago desde el satélite, 18 feb 2017" })).toBeVisible();
    // Encima van el borde de lo que cambió y el cuadro de dos kilómetros que se miró, al medio de la foto.
    await expect(fotos(page).locator(".pl-marcas path")).toHaveCount(4); const v = (await fotos(page).locator(".pl-marcas polygon").first().getAttribute("points"))!.split(" ").map((x) => x.split(",").map(Number));
    expect(v).toHaveLength(4); for (const [x, y] of v) { expect(Math.abs(x! - 256)).toBeGreaterThan(90); expect(Math.abs(x! - 256)).toBeLessThan(122); expect(Math.abs(y! - 256)).toBeGreaterThan(90); expect(Math.abs(y! - 256)).toBeLessThan(122); }
});

test("tres respuestas: cambió, quizás e igual; fuera de Chile no se pregunta", async ({ page }) => {
    await mapa(page, [{ en: [-33.45, -70.67], anio: 2021 }, { en: [-35.43, -71.66], seguro: 70 }]);
    for (const [lugar, cifra, corta, dice] of [["-33.45,-70.67", "Cambió", "2021", "Lo marcado en el mapa cambió cerca de 2021."], ["-35.43,-71.66", "Quizás", "poco claro", "hay señales de cambio, pero débiles"], ["-53.16,-70.92", "Igual", "desde 2017", "no se ve un cambio que dure desde 2017"]] as const) {
        await page.goto(`/planeta#en=${lugar}${PAISAJE}`); await expect(linea(page)).toContainText(cifra, { timeout: 15_000 }); await expect(linea(page)).toContainText(corta); await expect(paisaje(page)).toContainText(dice); await expect(boton(page)).toBeVisible();
    }
    await page.goto("/planeta#en=-34.6,-58.38"); await expect(page.locator("li[data-de=temperatura]")).toBeVisible({ timeout: 15_000 }); await expect(linea(page)).toHaveCount(0);
});

test("un enlace pegado justo cuando la página iba a escribir el suyo no se pierde", async ({ page }) => {
    await mapa(page); await page.clock.install(); await page.goto(`/planeta${en(SANTIAGO)}`); await expect(boton(page)).toBeVisible();
    // La página todavía no escribe su dirección. Se cambia, y el reloj avanza antes de que llegue el aviso de que cambió.
    await page.evaluate(() => { const aviso = (e: Event) => { e.stopImmediatePropagation(); }; addEventListener("hashchange", aviso, { capture: true, once: true }); location.hash = "#en=-34.6,-58.38"; }); await page.clock.runFor(1000); expect(page.url()).toContain("#en=-34.6,-58.38");
    await page.evaluate(() => dispatchEvent(new HashChangeEvent("hashchange"))); await expect(linea(page)).toHaveCount(0); await page.clock.runFor(1000); expect(page.url()).toContain("#en=-34.6,-58.38&antes=");
});

test("si el mapa de cambios no baja, se dice y se vuelve a intentar; lo demás sigue", async ({ page }) => {
    let falla = true; await mapa(page); await page.route("**/api/planeta/paisaje/*.gz*", (r) => (falla ? r.fulfill({ status: 503 }) : r.fallback()));
    await page.goto(`/planeta${en(SANTIAGO)}`); await expect(page.getByText("No se pudo bajar el mapa de cambios.")).toBeVisible({ timeout: 15_000 }); await expect(page.locator("li[data-de=temperatura]")).toContainText("°C");
    falla = false; await page.getByRole("button", { name: "Volver a intentar" }).click(); await expect(paisaje(page)).toContainText("cambió cerca de 2021");
});

test("lo que más cambió cerca lleva a ese lugar, con sus fotos y con dos decimales", async ({ page }) => {
    const pedidos = await responde(page, () => ({ body: PAR })), otro: Punto = [-33.55, -70.67]; await mapa(page, [{ en: SANTIAGO }, { en: otro, lado: 13, anio: 2019 }]);
    await page.goto(`/planeta${en(SANTIAGO)}`); const lugar = paisaje(page).getByRole("listitem").getByRole("link"); await expect(lugar.first()).toContainText("A 11 km al sur", { timeout: 15_000 }); await expect(lugar.first()).toContainText("2019");
    await lugar.first().click(); await expect(page).toHaveURL(/#en=-33\.5\d,-70\.\d\d&.*ver=paisaje$/); await expect(paisaje(page)).toContainText("cerca de 2019"); await boton(page).click(); await expect(fotos(page).locator("img")).toHaveCount(2); expect(pedidos.at(-1)!.punto).toMatch(/^-33\.5\d?,-70\.\d\d$/);
});

test("otra fecha: se cambia una y la otra queda; si no hay más, se dice", async ({ page }) => {
    const otras: (string | undefined)[] = []; page.on("request", (r) => { if (r.url().endsWith("/api/planeta/fotos")) otras.push(r.headers()["x-otra"]); });
    await responde(page, (n) => ({ body: n === 1 ? PAR : n === 2 ? par(SANTIAGO, "2018-01-24") : Buffer.from(arma("nubes")) })); await abre(page); await boton(page).click(); await expect(fotos(page).locator("time")).toHaveText(["16 feb 2026", "18 feb 2017"]);
    await fotos(page).getByRole("button", { name: "Otra foto de antes" }).click(); await expect(fotos(page).locator("time")).toHaveText(["16 feb 2026", "24 ene 2018"]);
    await fotos(page).getByRole("button", { name: "Otra foto de antes" }).click(); await expect(fotos(page).getByRole("status")).toHaveText("No hay otra despejada."); await expect(fotos(page).locator("time")).toHaveText(["16 feb 2026", "24 ene 2018"]);
    expect(otras).toEqual([undefined, "antes,2026-02-16,2017-02-18", "antes,2026-02-16,2017-02-18,2018-01-24"]);
});

test("el CSV del paisaje trae los cuadros marcados, y fuera de Chile no se ofrece", async ({ page }) => {
    await mapa(page, [{ en: SANTIAGO, lado: 5 }]); await page.goto(`/planeta${en(SANTIAGO)}`); const baja = page.getByRole("button", { name: /^CSV para programas: Dónde cambió el paisaje a 15 km de Santiago/ }); await expect(baja).toBeEnabled({ timeout: 15_000 });
    const [d] = await Promise.all([page.waitForEvent("download"), baja.click()]); expect(d.suggestedFilename()).toBe("planeta-paisaje_-33.45_-70.67.csv");
    const { readFileSync } = await import("node:fs"), filas = readFileSync((await d.path())!, "utf8").trim().split(/\r?\n/), i = filas.indexOf("latitud,longitud,anio,certeza,distancia_km"); expect(i).toBeGreaterThan(2); expect(filas.slice(i + 1)).toHaveLength(25); expect(filas[i + 1]).toMatch(/^-33\.\d{5},-70\.\d{5},2021,0\.95,0\.0$/);
    await page.goto("/planeta#en=-34.6,-58.38"); await expect(page.getByRole("button", { name: /mes a mes/ }).first()).toBeEnabled({ timeout: 15_000 }); await expect(page.getByRole("button", { name: /Dónde cambió el paisaje/ })).toHaveCount(0);
});

test("con el teclado: del botón al deslizador, y cada tecla mueve la línea", async ({ page }) => {
    await responde(page, () => ({ body: PAR })); await abre(page); await boton(page).focus(); await page.keyboard.press("Enter"); await expect(barra(page)).toBeFocused();
    const ancho = () => fotos(page).locator('.pl-foto[data-cual="antes"]').evaluate((e) => getComputedStyle(e).clipPath);
    await expect(barra(page)).toHaveAttribute("aria-valuetext", "50 % de la foto del 18 feb 2017 y 50 % de la del 16 feb 2026"); const medio = await ancho();
    await page.keyboard.press("ArrowRight"); await expect(barra(page)).toHaveValue("51"); expect(await ancho()).not.toBe(medio);
    await page.keyboard.press("End"); await expect(barra(page)).toHaveAttribute("aria-valuetext", "100 % de la foto del 18 feb 2017 y 0 % de la del 16 feb 2026"); await page.keyboard.press("Home"); await expect(barra(page)).toHaveValue("0");
});

test("la línea va donde está el dedo, y a cada lado se ve su foto con su fecha", async ({ page }) => {
    await responde(page, () => ({ body: PAR })); await abre(page); await boton(page).click(); await expect(barra(page)).toBeVisible(); const cuadro = fotos(page).locator(".pl-cuadro"); await cuadro.scrollIntoViewIfNeeded(); const c = (await cuadro.boundingBox())!;
    await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2); await page.mouse.down();
    for (const f of [0.2, 0.8, 0.35]) {
        await page.mouse.move(c.x + c.width * f, c.y + c.height / 2, { steps: 4 }); const l = (await fotos(page).locator(".pl-compara > i").boundingBox())!; expect(Math.abs(l.x + 1 - c.x - c.width * f), String(f)).toBeLessThan(c.width * 0.012 + 2);
    }
    await page.mouse.up();
    // Lo que se ve de verdad a cada lado de la línea: azul la de antes, naranja la de después.
    const color = async (f: number) => { const b = await page.screenshot({ clip: { x: c.x + c.width * f, y: c.y + c.height * 0.8, width: 4, height: 4 } }); return page.evaluate(async (u) => { const i = new Image(); i.src = u; await i.decode(); const t = document.createElement("canvas"); t.width = t.height = 1; const x = t.getContext("2d")!; x.drawImage(i, 0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data]; }, `data:image/png;base64,${b.toString("base64")}`); };
    const izq = await color(0.1), der = await color(0.7); expect(izq[2]!).toBeGreaterThan(izq[0]! + 80); expect(der[0]!).toBeGreaterThan(der[2]! + 80);
});

for (const [motivo, texto] of [["nubes", "No hay dos fotos despejadas de este lugar."], ["sin-fotos", "El satélite no tiene fotos de este punto."], ["blanco", "Aquí la nieve o la sal salen tan blancas"]] as [Motivo, string][]) test(`si no hay par lo dice y no muestra ninguna foto (${motivo})`, async ({ page }) => {
    await responde(page, () => ({ body: Buffer.from(arma(motivo)) })); await abre(page); await boton(page).click(); await expect(fotos(page).locator(".pl-cuadro")).toContainText(texto);
    await expect(fotos(page).locator("img")).toHaveCount(0); await expect(fotos(page).getByRole("button")).toHaveCount(0); await expect(fotos(page).getByRole("status")).toContainText(texto); await expect(fotos(page).locator(".pl-credito")).toHaveCount(0);
});

test("una falla, mucha gente, una respuesta cortada o la de otro lugar se dicen, y se puede volver a intentar", async ({ page }) => {
    await responde(page, (n) => [{ status: 502 }, { status: 503 }, { body: PAR.subarray(0, PAR.length - 40) }, { body: PAR, de: "0,0" }, { body: PAR }][n - 1]!); await abre(page); await boton(page).click(); const cuadro = fotos(page).locator(".pl-cuadro"), otra = fotos(page).getByRole("button", { name: "Volver a intentar" });
    for (const t of ["No se pudieron traer las fotos.", "Hay muchas personas pidiendo fotos.", "No se pudieron traer las fotos.", "No se pudieron traer las fotos."]) { await expect(cuadro).toContainText(t); await expect(fotos(page).locator("img")).toHaveCount(0); await otra.click(); }
    await expect(fotos(page).locator("img")).toHaveCount(2);
});

test("al cambiar de lugar no queda la foto del anterior, tampoco si llega tarde", async ({ page }) => {
    const pedidos = await responde(page, () => ({ body: PAR, espera: 700 })); await abre(page); await boton(page).click(); await expect(fotos(page).locator(".pl-cuadro")).toContainText("Buscando");
    const campo = page.getByLabel("Comuna, ciudad o coordenadas"); await campo.fill("valparaiso"); await campo.press("Enter"); await expect(page).toHaveURL(/#en=-33\.0\d,-71\.6\d/); await expect(boton(page)).toBeVisible(); await page.waitForTimeout(1000); await expect(fotos(page).locator("img")).toHaveCount(0);
    await boton(page).click(); await expect(fotos(page).locator("img")).toHaveCount(2); await expect(fotos(page).getByRole("img").first()).toHaveAccessibleName(/^Valparaíso desde el satélite/); expect(pedidos.map((x) => x.punto)).toEqual(["-33.45,-70.67", "-33.05,-71.62"]);
    // Volver a uno ya visto no lo baja de nuevo.
    await page.goto(`/planeta${en(SANTIAGO)}`); await expect(boton(page)).toBeVisible(); await campo.fill("valparaiso"); await campo.press("Enter"); await expect(page).toHaveURL(/#en=-33\.0\d,-71\.6\d/); await boton(page).click(); await expect(fotos(page).locator("img")).toHaveCount(2); expect(pedidos.length).toBe(2);
});

test("con «Mi ubicación» la respuesta es del punto exacto, pero se pide y se escribe solo su sector", async ({ page, context }) => {
    const casa: Punto = [-39.84422, -73.21589]; await context.grantPermissions(["geolocation"]); await context.setGeolocation({ latitude: casa[0], longitude: casa[1], accuracy: 20 });
    const urls: string[] = []; page.on("request", (r) => urls.push(`${r.url()} ${JSON.stringify(r.headers())}`)); const pedidos = await responde(page, () => ({ body: PAR })); await mapa(page, [{ en: SANTIAGO }, { en: casa, anio: 2023 }]);
    await page.goto(`/planeta${en(SANTIAGO)}`); await expect(boton(page)).toBeVisible(); await page.getByRole("button", { name: "Mi ubicación" }).click(); await expect(paisaje(page)).toContainText("cerca de 2023", { timeout: 15_000 }); await expect(fotos(page)).toContainText("se manda tu sector, a un kilómetro, y no tu punto");
    await boton(page).click(); await expect(fotos(page).locator("img")).toHaveCount(2); expect(pedidos.map((x) => x.punto)).toEqual(["-39.84,-73.22"]);
    expect(urls.filter((u) => /39\.844|73\.215/.test(u)), "el punto exacto no sale").toEqual([]); expect(page.url()).not.toMatch(/39\.844|73\.215/);
});

for (const w of [320, 390, 768, 1280]) test(`a ${w} px las fotos caben y las fechas no se tapan`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 900 }); await responde(page, () => ({ body: PAR })); await abre(page); await boton(page).click(); await expect(barra(page)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    const [d, a] = await Promise.all([0, 1].map(async (i) => (await fotos(page).locator("time").nth(i).boundingBox())!)), c = (await fotos(page).locator(".pl-cuadro").boundingBox())!; expect(Math.abs(c.width - c.height)).toBeLessThan(1.5); expect(a!.x + a!.width).toBeLessThan(c.x + c.width / 2); expect(d!.x).toBeGreaterThan(c.x + c.width / 2);
    // Ninguna línea pasa por delante de una fecha.
    expect(await fotos(page).locator(".pl-foto").evaluateAll((l) => l.every((e) => e.lastElementChild!.tagName === "TIME"))).toBe(true);
});
