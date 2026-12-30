import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

/** /eclipse: elegir un lugar, mirar cómo pasa la Luna y llevarse la hora. Las cuentas se prueban en eclipse-logica.spec.ts. */
const dice = (page: Page) => page.locator(".ec-dice h2"), campo = (page: Page) => page.getByRole("combobox", { name: "Comuna o ciudad" });

test("parte en Santiago y se cambia de comuna con el teclado, sin importar los tildes", async ({ page }) => {
    await page.goto("/eclipse"); await expect(dice(page)).toHaveText(/Se tapa el 62\s% del Sol en Santiago/); await expect(page.locator(".ec-lee b")).toHaveText("12:05");
    await campo(page).click(); await campo(page).pressSequentially("futaleufu"); await expect(page.getByRole("option")).toHaveCount(1); await page.keyboard.press("Enter");
    await expect(dice(page)).toHaveText(/Anillo de 7\smin(\s\d+\ss)? en Futaleufú/); await expect(page).toHaveURL(/#futaleufu$/); await expect(campo(page)).toHaveValue("Futaleufú");
    // La Luna entra y se detiene en el máximo.
    await expect(page.locator(".ec-lee b")).toHaveText("11:55"); await expect(page.locator(".ec-momentos button")).toHaveCount(3);
});

test("la lista se recorre con las flechas y se cierra con Escape", async ({ page }) => {
    await page.goto("/eclipse"); await campo(page).click(); await campo(page).pressSequentially("san"); const opciones = page.getByRole("option"); await expect(opciones).toHaveCount(7);
    await page.keyboard.press("ArrowDown"); await expect(opciones.nth(1)).toHaveAttribute("aria-selected", "true"); expect(await campo(page).getAttribute("aria-activedescendant")).toBe(await opciones.nth(1).getAttribute("id"));
    await page.keyboard.press("ArrowUp"); await expect(opciones.nth(0)).toHaveAttribute("aria-selected", "true"); await page.keyboard.press("Escape"); await expect(page.getByRole("listbox")).toBeHidden(); await expect(campo(page)).toHaveValue("Santiago");
    await campo(page).fill("Atlántida"); await page.keyboard.press("Enter"); await expect(page.getByText("No está en la lista.")).toBeVisible(); await expect(dice(page)).toContainText("Santiago");
});

test("una dirección con el lugar abre ahí, y una mal escrita no rompe la página", async ({ page }) => {
    const errores: string[] = []; page.on("pageerror", (e) => errores.push(e.message));
    await page.goto("/eclipse#mar-del-plata"); await expect(dice(page)).toHaveText(/Anillo de 7\smin\s39\ss en Mar del Plata/); await expect(page.locator(".ec-dice")).toContainText("Desde las 12:24:20 hasta las 12:32:00");
    for (const mala of ["%E0%A4%A", "no-existe", "%23%3Cb%3E"]) { await page.goto("about:blank"); await page.goto(`/eclipse#${mala}`); await expect(dice(page)).toContainText("Santiago"); await expect(page.getByRole("slider", { name: "Hora" })).toBeEnabled(); }
    expect(errores).toEqual([]);
});

test("un nombre de la tabla sube al visor con ese lugar", async ({ page }) => {
    await page.goto("/eclipse"); await page.locator("summary", { hasText: /^Los Lagos/ }).click(); const fila = page.getByRole("row", { name: /^Chaitén/ }); await expect(fila).toContainText(/min/);
    await fila.getByRole("link").click(); await expect(dice(page)).toContainText("Chaitén"); await expect(page.locator(".ec-visor")).toBeInViewport(); await expect(page.locator(".ec-dice")).toBeFocused();
});

test("la hora se mueve con el control, con los tres momentos y sola", async ({ page }) => {
    await page.goto("/eclipse#castro"); await expect(page.locator(".ec-lee b")).toHaveText("11:52"); const hora = page.getByRole("slider", { name: "Hora" });
    await page.getByRole("button", { name: /^Empieza, 10:20/ }).click(); await expect(hora).toHaveAttribute("aria-valuetext", /^10:20, 0\s% tapado$/);
    await hora.focus(); await page.keyboard.press("ArrowRight"); await expect(hora).toHaveAttribute("aria-valuetext", /^10:21/); await page.keyboard.press("End"); await expect(hora).toHaveAttribute("aria-valuetext", /^13:32/);
    await page.getByRole("button", { name: "Ver pasar la sombra" }).click(); await expect(page.getByRole("button", { name: "Detener" })).toBeVisible(); await expect.poll(() => hora.getAttribute("aria-valuetext")).toMatch(/^1[01]:/);
    await page.getByRole("button", { name: "Detener" }).click(); const quieta = await hora.getAttribute("aria-valuetext"); await page.waitForTimeout(300); expect(await hora.getAttribute("aria-valuetext")).toBe(quieta);
});

test("con la ubicación dice lo de ahí mismo y no la manda a ninguna parte", async ({ page, context }) => {
    await context.grantPermissions(["geolocation"]); await context.setGeolocation({ latitude: -42.4123, longitude: -73.7654, accuracy: 20 });
    const pedidos: string[] = []; page.on("request", (r) => pedidos.push(`${r.url()} ${r.postData() ?? ""}`));
    await page.goto("/eclipse"); await page.getByRole("button", { name: "Usar mi ubicación" }).click(); await expect(dice(page)).toHaveText(/Anillo de \d\smin.* cerca de Castro/); expect(pedidos.filter((p) => /42[.,]41|73[.,]76/.test(p))).toEqual([]); expect(page.url()).not.toContain("#");
});

test("si no se da la ubicación lo dice y se puede escribir la comuna", async ({ page }) => {
    await page.addInitScript(() => { const no = (_: unknown, mal: (e: unknown) => void) => { setTimeout(() => mal({ code: 1, message: "" }), 0); return 1; }; Object.defineProperty(navigator, "geolocation", { value: { watchPosition: no, getCurrentPosition: no, clearWatch() {} } }); });
    await page.goto("/eclipse"); await page.getByRole("button", { name: "Usar mi ubicación" }).click(); await expect(page.locator(".ec-donde").getByText("También puedes escribir tu comuna.").first()).toBeAttached(); await expect(dice(page)).toContainText("Santiago");
});

test("el calendario baja el evento de ese lugar", async ({ page }) => {
    await page.goto("/eclipse#coyhaique"); await expect(dice(page)).toContainText("Coyhaique"); const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Agregar al calendario" }).click()]);
    expect(d.suggestedFilename()).toBe("eclipse-2027-02-06.ics"); const t = readFileSync((await d.path())!, "utf8"); expect(t).toContain("LOCATION:Coyhaique"); expect(t).toContain("DTSTART:20270206T13");
});

test("pasado el de febrero, la página parte en el que sigue; el pasado ya no se agenda", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2027-02-07T12:00:00Z")); await page.goto("/eclipse"); await expect(page.locator(".ec-dia")).toHaveText("Miércoles 12 de enero de 2028"); await expect(dice(page)).toHaveText(/Se tapa el 2\s% de la Luna en Santiago/);
    await expect(page.locator(".ec-vienen li").first()).toContainText("12 ene 2028"); await page.goto("about:blank"); await page.goto("/eclipse#santiago"); await expect(page.getByText("Este eclipse ya pasó.")).toBeVisible(); await expect(page.getByRole("button", { name: "Agregar al calendario" })).toHaveCount(0);
});

test("se elige otro de la lista: cambian el cielo, el texto y la dirección", async ({ page }) => {
    await page.goto("/eclipse"); const filas = page.locator(".ec-vienen li button"); await expect(filas).toHaveCount(8); await expect(filas.first()).toHaveAttribute("aria-current", "true");
    await filas.filter({ hasText: "25 jun 2029" }).click(); await expect(dice(page)).toHaveText("La Luna queda entera en la sombra en Santiago"); await expect(page).toHaveURL(/#2029-06-26-santiago$/); await expect(page.locator(".ec-dice")).not.toContainText("No lo mires directo");
    await page.getByRole("button", { name: /^Ver los \d+ que hay hasta 2075$/ }).click(); expect(await filas.count()).toBeGreaterThan(40); await filas.filter({ hasText: "12 ago 2064" }).click();
    await expect(dice(page)).toHaveText("El Sol se tapa entero en Santiago"); await expect(page.locator(".ec-dice")).toContainText(/2\smin\s41\ss/); await expect(page.locator(".ec-visor")).toBeInViewport();
    await page.getByRole("button", { name: "En todo el mundo" }).click(); await filas.filter({ hasText: "2 ago 2027" }).click(); await expect(dice(page)).toHaveText("No se ve en Santiago"); await expect(page.getByRole("button", { name: "Agregar al calendario" })).toHaveCount(0);
});

test("los grandes de Chile llevan al visor, y desde un lugar fuera de la franja dice dónde ir", async ({ page }) => {
    await page.goto("/eclipse"); await page.locator(".ec-grandes a", { hasText: "2064" }).click(); await expect(dice(page)).toHaveText("El Sol se tapa entero en Santiago"); await expect(page).toHaveURL(/#2064-08-12-santiago$/);
    await campo(page).fill("Los Ángeles"); await page.keyboard.press("Enter"); await expect(dice(page)).toContainText("en Los Ángeles"); await expect(page.locator(".ec-dice")).toContainText(/Entero se ve en .+, a \d+\skm en línea recta/);
    await page.locator(".ec-dice a", { hasText: /./ }).first().click(); await expect(dice(page)).toContainText("El Sol se tapa entero");
});

test("tocar el mapa mira el eclipse desde ese punto", async ({ page }) => {
    const errores: string[] = []; page.on("pageerror", (e) => errores.push(e.message));
    await page.goto("/eclipse"); const mapa = page.locator(".ec-tierra canvas"); await expect(mapa).toBeVisible(); await page.waitForTimeout(1200); const c = (await mapa.boundingBox())!;
    await mapa.click({ position: { x: c.width * 0.86, y: c.height * 0.5 } }); await expect(dice(page)).not.toContainText("Santiago"); await expect(campo(page)).not.toHaveValue("Santiago"); await expect(page.locator(".ec-vienen li").first()).toBeVisible(); expect(errores).toEqual([]);
});

test("con el tema oscuro la Tierra sigue de día: si no, la sombra no se nota", async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: "dark" }), page = await ctx.newPage(); await page.goto("/eclipse"); await expect(page.locator(".ec-tierra canvas")).toBeVisible();
    expect(await page.locator(".ec-tierra").evaluate((e) => getComputedStyle(e).getPropertyValue("--mp-tierra").trim())).toBe("#f2eedc"); await ctx.close();
});

test("quien pidió menos movimiento ve el máximo de inmediato", async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce" }), page = await ctx.newPage(); await page.goto("/eclipse"); await expect(page.locator(".ec-vienen")).toBeVisible();
    await campo(page).fill("Punta Arenas"); await page.keyboard.press("Enter"); await expect(dice(page)).toContainText("Punta Arenas"); await expect(page.locator(".ec-lee b")).toHaveText("11:55", { timeout: 400 }); await ctx.close();
});

test("los enlaces dentro del texto van subrayados", async ({ page }) => {
    await page.goto("/eclipse"); const enlaces = page.locator(".ec :is(p, th) a"); expect(await enlaces.count()).toBeGreaterThan(300);
    expect(await enlaces.evaluateAll((l) => l.filter((a) => !getComputedStyle(a).textDecorationLine.includes("underline")).map((a) => a.textContent))).toEqual([]);
});

test("cabe en cualquier ancho y nada se corta", async ({ page }) => {
    for (const ancho of [320, 336, 351, 360, 371, 390, 768, 1000, 1081, 1280]) {
        await page.setViewportSize({ width: ancho, height: 844 }); await page.goto("/eclipse"); await expect(dice(page)).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `ancho ${ancho}`).toBe(true);
        // El texto de cada lugar cabe en su propia casilla: uno largo se montaba sobre el de al lado.
        expect(await page.locator(".ec-vienen li button > span, .ec-momentos button, .ec-visor .boton, .ec-grandes a > *").evaluateAll((l) => l.filter((e) => { const r = document.createRange(); r.selectNodeContents(e); const t = r.getBoundingClientRect(), c = e.getBoundingClientRect(); return t.left < c.left - 0.5 || t.right > c.right + 0.5; }).map((e) => e.textContent)), `ancho ${ancho}`).toEqual([]);
    }
});

test("sin JavaScript están las horas de todas las comunas y cómo cuidar los ojos", async ({ browser, request }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false }), page = await ctx.newPage(); await page.goto("/eclipse");
    await expect(page.getByRole("heading", { level: 1, name: "Los eclipses que verás desde tu comuna" })).toBeVisible(); await expect(page.getByText("No lo mires directo en ningún momento")).toBeVisible(); await expect(page.locator("#ojos")).toContainText("ISO 12312-2");
    await page.locator("summary", { hasText: /^Aysén/ }).click(); await expect(page.getByRole("row", { name: /^Coyhaique/ })).toContainText("84"); await ctx.close();
    const csv = await request.get("/eclipse/eclipse-2027.csv"); expect(csv.status()).toBe(200); expect(csv.headers()["content-type"]).toContain("text/csv");
});
