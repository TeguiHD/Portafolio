import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

/* /planeta contra el servidor compilado, con los datos de PLANETA_DIR. Si la carpeta está definida y el servidor no los entrega, es una falla y no un salto. */
const SIN_DATOS = !process.env.PLANETA_DIR && !process.env.PLAYWRIGHT_BASE_URL?.startsWith("https://");
const linea = (page: Page, id: string) => page.locator(`.mp-lineas > li[data-de="${id}"]`), boton = (page: Page, id: string) => linea(page, id).locator("h2 > button"), respuesta = (page: Page) => page.locator("#pl-respuesta");
const campo = (page: Page) => page.getByLabel("Comuna, ciudad o coordenadas"), dibujo = (page: Page) => page.locator(".mp-abierta .pl-dibujo svg");
const abre = async (page: Page, hash = "") => { await page.goto(`/planeta${hash}`); await expect(respuesta(page)).toContainText(/ [Ee]n |:|^En/, { timeout: 15_000 }); await expect(page.locator(".pl-respuesta .mp-baja")).toHaveCount(0); /* La frase de Santiago viene escrita: los datos llegaron cuando la lista ya no los espera. */ await expect(linea(page, "temperatura")).not.toContainText("Bajando", { timeout: 15_000 }); };
const busca = async (page: Page, t: string) => { await campo(page).fill(t); await campo(page).press("Enter"); };

test.describe("con datos", () => {
    test.beforeEach(async ({ request }) => { test.skip(SIN_DATOS, "falta PLANETA_DIR"); expect((await request.get("/api/planeta/indice.json")).status()).toBe(200); });
    test("la respuesta de Santiago viene escrita en la página, y es la misma que se calcula con los datos", async ({ page, request }) => {
        const html = await (await request.get("/planeta")).text(), escrita = /id="pl-respuesta"[^>]*>([^<]+)</.exec(html)?.[1] ?? "";
        expect(escrita).toMatch(/^En Santiago hace /);
        await abre(page); expect(await respuesta(page).textContent()).toBe(escrita);
    });

    test("abre con la respuesta para Santiago, sin saltos ni errores", async ({ page }) => {
        const errores: string[] = []; page.on("console", (m) => { if (m.type() === "error") errores.push(m.text()); }); page.on("pageerror", (e) => errores.push(e.message));
        await page.addInitScript(() => { (window as unknown as { salto: number }).salto = 0; new PerformanceObserver((l) => { for (const e of l.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) if (!e.hadRecentInput) (window as unknown as { salto: number }).salto += e.value; }).observe({ type: "layout-shift", buffered: true }); });
        await abre(page);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("¿Cuánto cambió tu lugar?");
        await expect(respuesta(page)).toHaveText(/^En Santiago hace \d,\d\s°C más y llueven 112\smm menos al año que entre 1971 y 1990\.$/);
        await expect(boton(page, "temperatura")).toHaveAttribute("aria-expanded", "true"); await expect(dibujo(page)).toBeVisible();
        await expect(linea(page, "lluvia").locator(".mp-cambio")).toContainText("112");
        await page.waitForTimeout(600);
        expect(await page.evaluate(() => (window as unknown as { salto: number }).salto)).toBeLessThan(0.1);
        expect(errores).toEqual([]);
    });

    for (const [w, h] of [[320, 700], [390, 844], [768, 1000], [1280, 900], [1920, 1080]] as const) test(`a ${w} px nada se sale, nada se corta y sobre el mapa no pasa la barra del sitio`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: h }); await abre(page);
        const mira = async (que: string) => {
            expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), que).toBeLessThanOrEqual(0);
            expect(await page.locator(".mp-nombre, .mp-cifra, .mp-cambio, .mp-titulo h1").evaluateAll((l) => l.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent)), que).toEqual([]);
        };
        await mira("temperatura"); for (const id of ["lluvia", "sismos", "agua"]) { await boton(page, id).click(); await expect(dibujo(page)).toBeVisible(); await mira(id); }
        const [m, b] = await Promise.all([page.locator(".mp-marco").boundingBox(), page.locator("#nb").boundingBox()]);
        expect(b!.x + b!.width <= m!.x + 1 || b!.y + b!.height <= m!.y + 1 || b!.y + b!.height <= 0, "la barra no tapa el mapa").toBe(true);
    });

    test("se cambian los años en una línea; la respuesta y el enlace los siguen", async ({ page }) => {
        await abre(page); const era = await respuesta(page).innerText();
        await page.getByLabel("Con qué años se comparan").selectOption("1951–1970"); await expect(respuesta(page)).toContainText("entre 1951 y 1970"); expect(await respuesta(page).innerText()).not.toBe(era);
        await expect(page).toHaveURL(/#en=-33\.45,-70\.67&antes=1951-1970&despues=2006-2025$/);
        await page.getByLabel("Años que se miran").selectOption("30"); await expect(page).toHaveURL(/antes=1951-1980&despues=1996-2025$/);
        await page.reload(); await expect(page.getByLabel("Años que se miran")).toHaveValue("30"); await expect(page.getByLabel("Con qué años se comparan")).toHaveValue("1951–1980");
    });

    test("se elige un lugar escribiendo, con coordenadas o todo el planeta", async ({ page }) => {
        await abre(page);
        await busca(page, "valparaiso"); await expect(respuesta(page)).toContainText("En Valparaíso"); await expect(campo(page)).toHaveValue("Valparaíso");
        await busca(page, "35.69, 139.75"); await expect(respuesta(page)).toContainText("Tokio, Japón"); await expect(page.locator(".pl-creer summary")).toContainText("Tokyo");
        await busca(page, "zzzzzz"); await expect(page.locator(".mp-busca p[role=status]").first()).toContainText("No encontramos ese lugar"); await expect(respuesta(page)).toContainText("Tokio");
        await page.getByRole("button", { name: "Todo el planeta" }).click(); await expect(respuesta(page)).toContainText("En la Tierra hace"); await boton(page, "sismos").click(); await expect(linea(page, "sismos")).toContainText("No se puede decir que tiemble más");
        await page.getByRole("button", { name: "Volver a Santiago" }).click(); await expect(respuesta(page)).toContainText("En Santiago");
    });

    test("cada línea se abre ahí mismo, y el enlace la recuerda", async ({ page }) => {
        await abre(page); await boton(page, "sismos").click();
        await expect(boton(page, "temperatura")).toHaveAttribute("aria-expanded", "false"); await expect(linea(page, "sismos").locator(".mp-abierta")).toContainText(/decir que cambió/); await expect(page).toHaveURL(/&ver=sismos$/);
        await page.reload(); await expect(boton(page, "sismos")).toHaveAttribute("aria-expanded", "true"); await boton(page, "sismos").click(); await expect(page.locator(".mp-abierta")).toHaveCount(0); await expect(page).toHaveURL(/&ver=nada$/);
    });

    test("los años se leen con el cursor y con el teclado", async ({ page }) => {
        await abre(page); const c = (await page.locator(".pl-dibujo").boundingBox())!, clave = page.locator(".pl-lapsos");
        await page.mouse.move(c.x + c.width * 0.9, c.y + 40); await expect(clave).toHaveText(/^20\d\d: \d+,\d °C$/);
        await page.mouse.move(c.x, c.y - 200); await expect(clave).toContainText("1971–1990");
        const mando = page.getByLabel("Año que se lee"); await mando.focus(); await page.keyboard.press("ArrowLeft"); await expect(mando).toHaveAttribute("aria-valuetext", /^2024: /); await expect(clave).toContainText("2024:");
    });

    test("del planeta al mapa de ahora con el mismo lugar puesto, y de vuelta", async ({ page }) => {
        await abre(page, "#en=-39.81,-73.25"); await expect(respuesta(page)).toContainText("Valdivia");
        await page.getByRole("link", { name: "Qué pasa ahora en Valdivia" }).click(); await expect(page).toHaveURL(/\/mapa#en=-39\.81,-73\.25/); await expect(campo(page)).toHaveValue("Valdivia", { timeout: 15_000 }); await expect(page.locator(".mp-sitio")).toBeVisible();
        await page.locator(".mp-sitio").getByRole("link", { name: "Cuánto cambió este lugar" }).click(); await expect(page).toHaveURL(/\/planeta#en=-39\.8.*&ver=paisaje/); await expect(respuesta(page)).toContainText("Valdivia", { timeout: 15_000 });
    });

    test("mi ubicación: se usa redondeada y solo se pide el cuadro grande", async ({ page, context }) => {
        await context.grantPermissions(["geolocation"]); await context.setGeolocation({ latitude: -39.81422, longitude: -73.24589, accuracy: 20 });
        const pedidos: string[] = []; page.on("request", (r) => pedidos.push(r.url()));
        await abre(page); await page.getByRole("button", { name: "Mi ubicación" }).click();
        await expect(respuesta(page)).toContainText("Valdivia"); await expect(page).toHaveURL(/#en=-39\.8,-73\.2&/);
        expect(pedidos.filter((u) => /39\.8|73\.2/.test(u))).toEqual([]);
    });

    test("el CSV baja con el lugar, sus notas y una fila por mes", async ({ page }) => {
        await abre(page);
        const [baja] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Para Excel: Santiago, mes a mes" }).click()]);
        expect(baja.suggestedFilename()).toBe("planeta-meses_-33.45_-70.67.csv");
        const t = readFileSync((await baja.path())!, "utf8"), filas = t.split("\r\n");
        expect(t.charCodeAt(0)).toBe(0xfeff); expect(t).toContain("Una celda vacía es un mes sin dato"); expect(filas.find((f) => f.startsWith("fecha;"))).toContain("estacion_lluvia_mm"); expect(filas.filter((f) => /^\d{4}-\d{2}-01;/.test(f)).length).toBeGreaterThan(1200);
        await expect(page.getByText("Descargado: planeta-meses_-33.45_-70.67.csv")).toBeVisible();
    });

    test("tocar el mapa lleva a ese punto, y el mapa dice qué décadas compara", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 900 }); await abre(page);
        await expect(page.locator(".pl-escala")).toContainText("2001–2025 contra 1971–1990", { timeout: 15_000 });
        const m = (await page.locator(".mp-tela").boundingBox())!; await page.waitForTimeout(700);
        await page.mouse.click(m.x + m.width / 2 + 160, m.y + m.height / 2); await expect(respuesta(page)).not.toContainText("Santiago"); await expect(page).toHaveURL(/#en=-33\.\d,-\d\d\.?\d?&/);
    });

    test("cada hallazgo abre su lugar, sus épocas y su línea", async ({ page }) => {
        await abre(page); await page.locator(".pl-hallazgos button").first().click();
        await expect(page).toHaveURL(/antes=1951-1980&despues=2013-2022&ver=lluvia$/); await expect(linea(page, "lluvia").locator(".mp-abierta")).toContainText("De 301 a 183 mm al año"); await expect(page.getByLabel("Años que se miran")).toHaveValue("otra");
        await expect(respuesta(page)).toBeFocused(); await expect(respuesta(page)).toBeInViewport();
    });

    test("un enlace abierto en una pestaña de fondo conserva su lugar, y el salto al contenido no lo borra", async ({ page }) => {
        // En una pestaña de fondo el navegador no pinta: nada de la página puede esperar un cuadro para leer la dirección.
        await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
        await abre(page, "#en=40.42,-3.7&antes=1951-1980&despues=2013-2022"); await expect(respuesta(page)).toContainText("Madrid"); await expect(page).toHaveURL(/#en=40\.42,-3\.7&antes=1951-1980&despues=2013-2022$/);
        await page.evaluate(() => { location.hash = "#contenido"; }); await expect(page).toHaveURL(/#en=40\.42,-3\.7&/); await expect(respuesta(page)).toContainText("Madrid");
    });

    test("la ubicación que se sigue afinando no pisa el lugar que se eligió después", async ({ page, context }) => {
        await context.grantPermissions(["geolocation"]); await context.setGeolocation({ latitude: -39.81, longitude: -73.25, accuracy: 900 });
        await abre(page); await page.getByRole("button", { name: "Mi ubicación" }).click(); await expect(respuesta(page)).toContainText("Valdivia");
        await busca(page, "tokio"); await expect(respuesta(page)).toContainText("Tokio, Japón"); await context.setGeolocation({ latitude: -39.9, longitude: -73.4, accuracy: 200 }); await page.waitForTimeout(800); await expect(respuesta(page)).toContainText("Tokio, Japón");
    });

    test("si el mapa no baja, se puede volver a intentar", async ({ page }) => {
        let corta = true; await page.route("**/mapa/*-decadas.gz*", (r) => (corta ? r.abort() : r.continue())); await abre(page);
        const m = page.locator(".pl-escala"); await expect(m).toContainText("No se pudo bajar el mapa"); corta = false; await m.getByRole("button", { name: "Volver a intentar" }).click(); await expect(m).toContainText("2001–2025 contra 1971–1990", { timeout: 15_000 });
    });

    test("los archivos con su versión se guardan; con otra, no; y uno que no está en la lista no existe", async ({ request }) => {
        const { base } = (await (await request.get("/api/planeta/indice.json")).json()) as { base: string };
        const cache = async (u: string) => (await request.get(u)).headers()["cache-control"];
        expect(await cache(`/api/planeta/planeta.gz?v=${base}`)).toContain("immutable"); expect(await cache("/api/planeta/planeta.gz?v=manana")).not.toContain("immutable");
        for (const u of ["/api/planeta/lugar/99-99.gz", "/api/planeta/pozos/30-27.gz"]) expect((await request.get(u)).status(), u).toBe(404);
        expect((await request.get("/api/planeta/..%2f..%2f.env")).status(), "una ruta que sale de la carpeta ni siquiera llega").toBe(400);
    });
});

test("si los datos no llegan, se dice y se puede volver a intentar", async ({ page }) => {
    let corta = true; await page.route("**/api/planeta/**", (r) => (corta ? r.abort() : r.continue()));
    await page.goto("/planeta"); await expect(page.locator(".pl-falla")).toContainText("No se pudieron bajar los datos de Santiago");
    corta = false; test.skip(SIN_DATOS, "falta PLANETA_DIR");
    await page.getByRole("button", { name: "Volver a intentar" }).click(); await expect(respuesta(page)).toContainText("En Santiago", { timeout: 15_000 });
});
