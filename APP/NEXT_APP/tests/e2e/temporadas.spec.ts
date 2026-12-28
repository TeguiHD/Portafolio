import { expect, test, type Page } from "@playwright/test";
import { RETENCION_HONORARIOS } from "../../src/lib/chile/parametros";

/**
 * Temporadas: la marca de temporada antes de pintar, los adornos de cada fecha y el botón para apagarlos.
 * Diseño: docs/superpowers/specs/2026-12-18-temporadas-juegos-ia-design.md. El reloj del navegador se fija con
 * page.clock: la temporada se decide en el navegador (las páginas son estáticas).
 */

const NAVIDAD = new Date("2026-12-20T12:00:00-03:00");
const FUERA = new Date("2026-11-20T12:00:00-03:00");

const temporadaDe = (page: Page) => page.evaluate(() => document.documentElement.dataset.temporada ?? null);

test.describe("marca de temporada", () => {
    test("en Navidad el sitio la marca antes de pintar, y fuera de fecha no", async ({ page }) => {
        await page.clock.setFixedTime(NAVIDAD);
        await page.goto("/");
        expect(await temporadaDe(page)).toBe("navidad");
        await page.clock.setFixedTime(FUERA);
        await page.goto("/");
        expect(await temporadaDe(page)).toBeNull();
    });

    test("la marca va en el HTML y queda puesta antes del primer pintado", async ({ page }) => {
        // Sin reloj simulado: performance.now() tiene que ser el de verdad para compararlo con el primer pintado.
        await page.addInitScript(() => {
            const w = window as unknown as { __marca: number | null };
            w.__marca = null;
            // Al correr esto todavía puede no existir <html>: se observa el documento entero.
            new MutationObserver(() => { if (w.__marca === null && document.documentElement?.dataset.temporada) w.__marca = performance.now(); })
                .observe(document, { attributes: true, attributeFilter: ["data-temporada"], subtree: true, childList: true });
        });
        const r = await page.goto("/?temporada=navidad");
        const html = await r!.text();
        const script = html.indexOf("temporadaVigente"), cuerpo = html.indexOf("<body");
        expect(script).toBeGreaterThan(0);
        expect(script).toBeLessThan(cuerpo);
        // El primer pintado se publica cuando el navegador quiere: se espera con un observador (buffered trae el ya ocurrido).
        const pintado = await page.evaluate(() => new Promise<number>((listo) => {
            new PerformanceObserver((l) => { const e = l.getEntriesByName("first-paint")[0]; if (e) listo(e.startTime); })
                .observe({ type: "paint", buffered: true });
        }));
        const marca = await page.evaluate(() => (window as unknown as { __marca: number | null }).__marca);
        expect(marca).not.toBeNull();
        expect(marca!).toBeLessThan(pintado);
    });

    test("manda la fecha de Chile, no la del reloj del visitante", async ({ browser }) => {
        const ctx = await browser.newContext({ timezoneId: "Europe/Madrid" });
        const page = await ctx.newPage();
        await page.clock.setFixedTime(new Date("2026-12-27T02:30:00Z")); // 26 dic 23:30 en Chile; 27 dic en Madrid
        await page.goto("/");
        expect(await temporadaDe(page)).toBe("navidad");
        await ctx.close();
    });

    test("la vista previa ?temporada= dura lo que la pestaña, y «ninguna» la quita", async ({ page }) => {
        await page.clock.setFixedTime(FUERA);
        await page.goto("/?temporada=halloween");
        expect(await temporadaDe(page)).toBe("halloween");
        await page.goto("/blog");
        expect(await temporadaDe(page)).toBe("halloween");
        await page.goto("/?temporada=ninguna");
        expect(await temporadaDe(page)).toBeNull();
        await page.goto("/?temporada=cualquiera");
        expect(await temporadaDe(page)).toBeNull();
    });

    test("si el visitante los apagó esta temporada, no hay marca", async ({ page }) => {
        await page.addInitScript(() => localStorage.setItem("adornos-apagados", "navidad-2026"));
        await page.clock.setFixedTime(NAVIDAD);
        await page.goto("/");
        expect(await temporadaDe(page)).toBeNull();
    });

    test("sin almacenamiento disponible la temporada igual se marca", async ({ page }) => {
        await page.addInitScript(() => {
            const lanzar = () => { throw new DOMException("bloqueado", "SecurityError"); };
            Object.defineProperty(window, "localStorage", { get: lanzar });
            Object.defineProperty(window, "sessionStorage", { get: lanzar });
        });
        await page.clock.setFixedTime(NAVIDAD);
        await page.goto("/");
        expect(await temporadaDe(page)).toBe("navidad");
    });

    test("el punto de la marca toma la forma de la temporada", async ({ page }) => {
        await page.clock.setFixedTime(NAVIDAD);
        await page.goto("/");
        const fondo = await page.locator("#nb .nb-marca i").first().evaluate((e) => getComputedStyle(e, "::after").backgroundImage);
        expect(fondo).toContain("data:image/svg+xml");
        expect(fondo).toContain("e11d48"); // la esfera roja
    });
});

/** Los nombres de los archivos JS que pidió la página, con su contenido, para saber qué código se descargó. */
function registrarJs(page: Page) {
    const cuerpos: string[] = [];
    page.on("response", async (r) => {
        if (r.request().resourceType() === "script" && r.ok()) cuerpos.push(await r.text().catch(() => ""));
    });
    return cuerpos;
}

test.describe("navidad", () => {
    test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(NAVIDAD); });

    test("guirnalda bajo la barra y nieve detrás del contenido", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.goto("/");
        const ampolletas = page.locator(".nb .guirnalda .ampolleta");
        await expect(ampolletas.first()).toBeAttached({ timeout: 15_000 });
        expect(await ampolletas.count()).toBeGreaterThanOrEqual(6);
        const copos = await page.locator(".adornos .nieve i").count();
        expect(copos).toBeGreaterThan(0);
        expect(copos).toBeLessThanOrEqual(32);
        expect(await page.locator(".adornos .nieve").evaluate((e) => getComputedStyle(e).pointerEvents)).toBe("none");
        // La guirnalda es adorno para los lectores de pantalla: la única parada de tabulación es el regalo del día.
        expect(await page.locator(".nb .guirnalda svg").getAttribute("aria-hidden")).toBe("true");
        expect(await page.locator(".nb .guirnalda .ampolleta:not([aria-hidden='true'])").count()).toBe(0);
        expect(await page.locator(".nb .guirnalda [tabindex], .nb .guirnalda button, .nb .guirnalda a").count()).toBe(1);
        await expect(page.locator(".nb .guirnalda button")).toHaveAccessibleName("Regalo del día 20");
    });

    test("en el celular, menos copos y la guirnalda no desborda", async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 760 });
        await page.goto("/");
        await expect(page.locator(".nb .guirnalda .ampolleta").first()).toBeAttached({ timeout: 15_000 });
        expect(await page.locator(".adornos .nieve i").count()).toBeLessThanOrEqual(16);
        await page.mouse.wheel(0, 900);
        await page.waitForTimeout(800);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    });

    test("tocar una ampolleta la apaga; apagarlas todas las vuelve a encender", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.goto("/");
        const ampolletas = page.locator(".nb .guirnalda .ampolleta");
        await expect(ampolletas.first()).toBeAttached({ timeout: 15_000 });
        await ampolletas.first().dispatchEvent("pointerdown");
        await expect(ampolletas.first()).toHaveAttribute("data-apagada", "");
        const n = await ampolletas.count();
        for (let i = 1; i < n; i++) await ampolletas.nth(i).dispatchEvent("pointerdown");
        await expect(page.locator(".nb .guirnalda .ampolleta[data-apagada]")).toHaveCount(0, { timeout: 5_000 });
    });

    test("la cascada de celebración termina, y una segunda ronda la repite", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.goto("/");
        const guirnalda = page.locator(".nb .guirnalda"), ampolletas = guirnalda.locator(".ampolleta");
        await expect(ampolletas.first()).toBeAttached({ timeout: 15_000 });
        const n = await ampolletas.count();
        for (const ronda of [1, 2]) {
            for (let i = 0; i < n; i++) await ampolletas.nth(i).dispatchEvent("pointerdown");
            await expect(guirnalda, `ronda ${ronda}`).toHaveClass(/\bola\b/, { timeout: 3_000 });
            await expect(guirnalda, `ronda ${ronda}`).not.toHaveClass(/\bola\b/, { timeout: 5_000 });
        }
    });

    test("si se apagan todas durante la cascada, la cascada vuelve a empezar entera", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.goto("/");
        const guirnalda = page.locator(".nb .guirnalda"), ampolletas = guirnalda.locator(".ampolleta");
        await expect(ampolletas.first()).toBeAttached({ timeout: 15_000 });
        const apagarTodas = () => page.evaluate(() => {
            for (const a of document.querySelectorAll(".nb .guirnalda .ampolleta")) a.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
        });
        await apagarTodas();
        await expect(guirnalda).toHaveClass(/\bola\b/, { timeout: 3_000 });
        const primera = await ampolletas.first().elementHandle();
        await apagarTodas();
        // La ronda nueva vuelve a montar las ampolletas: la animación parte de cero y la cascada dura entera otra vez.
        await expect.poll(() => primera!.evaluate((e) => e.isConnected), { timeout: 3_000 }).toBe(false);
        await expect(guirnalda).toHaveClass(/\bola\b/);
        await expect(guirnalda).not.toHaveClass(/\bola\b/, { timeout: 5_000 });
    });

    test("con movimiento reducido no cae nieve", async ({ browser }) => {
        const ctx = await browser.newContext({ reducedMotion: "reduce" });
        const page = await ctx.newPage();
        await page.clock.setFixedTime(NAVIDAD);
        await page.goto("/");
        await expect(page.locator(".nb .guirnalda .ampolleta").first()).toBeAttached({ timeout: 15_000 });
        expect(await page.locator(".adornos .nieve").count()).toBe(0);
        await ctx.close();
    });

    test("el pie cuenta los días que faltan, con la fecha de Chile, y cambia al pasar la medianoche", async ({ browser }) => {
        // 23:59:30 del 18 en Chile: en Madrid ya es el 19, pero manda Chile.
        const ctx = await browser.newContext({ timezoneId: "Europe/Madrid" });
        const page = await ctx.newPage();
        await page.clock.install({ time: new Date("2026-12-18T23:59:30-03:00") });
        await page.goto("/");
        await expect(page.locator(".sl-cuenta")).toHaveText("Faltan 7 días para Navidad.", { timeout: 15_000 });
        await page.clock.fastForward("01:30");
        await expect(page.locator(".sl-cuenta")).toHaveText("Faltan 6 días para Navidad.", { timeout: 5_000 });
        // Con los adornos apagados no hay cuenta, solo el botón para encenderlos.
        await page.locator(".sl-adornos button").click();
        await expect(page.locator(".sl-cuenta")).toHaveCount(0);
        await ctx.close();
    });

    test("el pie permite apagarlos y la elección dura", async ({ page }) => {
        await page.goto("/");
        const boton = page.locator(".sl-adornos button");
        await expect(boton).toHaveText(/Apagar/, { timeout: 15_000 });
        await expect(page.locator(".sl-adornos")).toContainText("Navidad");
        await boton.click();
        await expect(page.locator(".adornos")).toHaveCount(0);
        expect(await temporadaDe(page)).toBeNull();
        await expect(boton).toHaveText(/Encender/);
        await page.reload();
        expect(await temporadaDe(page)).toBeNull();
        await expect(page.locator(".sl-adornos button")).toHaveText(/Encender/, { timeout: 15_000 });
        await page.locator(".sl-adornos button").click();
        expect(await temporadaDe(page)).toBe("navidad");
        await expect(page.locator(".nb .guirnalda .ampolleta").first()).toBeAttached({ timeout: 15_000 });
    });
});

test.describe("fuera de temporada", () => {
    test("no hay adornos, ni botón, ni se descarga su código", async ({ page }) => {
        const js = registrarJs(page);
        await page.clock.setFixedTime(FUERA);
        await page.goto("/");
        await page.waitForLoadState("networkidle");
        await page.waitForTimeout(1500);
        expect(await page.locator(".adornos").count()).toBe(0);
        expect(await page.locator(".sl-adornos").count()).toBe(0);
        // Ninguna de las seis temporadas baja su código: cada marca es de un solo módulo de temporada.
        const marcas: Record<string, RegExp> = {
            navidad: /"guirnalda ola"/, "anio-nuevo": /className:"cuenta"/, "san-valentin": /className:"corazones"/,
            pascua: /Huevito de Pascua escondido/, "fiestas-patrias": /className:"banderines"/, halloween: /"arana huye"/,
        };
        for (const [t, m] of Object.entries(marcas)) expect(js.some((c) => m.test(c)), t).toBe(false);
    });

    test("las marcas de las seis temporadas sirven: en su temporada, su código sí baja", async ({ page }) => {
        const marcas: Record<string, RegExp> = {
            navidad: /"guirnalda ola"/, "anio-nuevo": /className:"cuenta"/, "san-valentin": /className:"corazones"/,
            pascua: /Huevito de Pascua escondido/, "fiestas-patrias": /className:"banderines"/, halloween: /"arana huye"/,
        };
        for (const [t, m] of Object.entries(marcas)) {
            const js = registrarJs(page);
            await page.goto(`/?temporada=${t}`);
            await expect(page.locator(".adornos")).toBeAttached({ timeout: 15_000 });
            await expect.poll(() => js.some((c) => m.test(c)), { message: t, timeout: 10_000 }).toBe(true);
            page.removeAllListeners("response");
        }
    });
});

test.describe("año nuevo", () => {
    const chile = (iso: string) => new Date(`${iso}-03:00`);

    test("cuenta regresiva el 31 y fuegos una sola vez a medianoche", async ({ page }) => {
        await page.clock.install({ time: chile("2026-12-31T23:58:00") });
        await page.goto("/");
        const cuenta = page.locator(".nb .cuenta");
        await expect(cuenta).toBeVisible({ timeout: 15_000 });
        await page.clock.pauseAt(chile("2026-12-31T23:59:50"));
        await page.clock.runFor(1_000);
        await expect(cuenta).toHaveText(/Faltan 00:00:0\d para 2027/);
        await page.clock.fastForward(12_000);
        await expect(page.locator("canvas.fuegos")).toBeAttached({ timeout: 10_000 });
        await expect(cuenta).toHaveText(/Feliz 2027/);
        // Saltos sin simular cada cuadro de animación (runFor de un minuto corre miles de cuadros del fondo). Por tramos:
        // el temporizador de la tanda se pone recién cuando llega fireworks-js, que por la red puede tardar.
        await expect.poll(async () => {
            await page.clock.fastForward(5_000);
            return page.locator("canvas.fuegos").count();
        }, { timeout: 20_000, intervals: [200] }).toBe(0);
        await page.clock.fastForward(60_000);
        await page.waitForTimeout(500);
        await expect(page.locator("canvas.fuegos")).toHaveCount(0);
    });

    // El 1 de enero del año que viene según el reloj real: así el HTML (del servidor, con el año de hoy) y el navegador
    // nunca coinciden, corra la prueba el año que corra.
    const PROXIMO = new Date().getFullYear() + 1;
    const ANIOS_TASA = Object.keys(RETENCION_HONORARIOS).map(Number);
    const TASA_PROXIMO = ANIOS_TASA.includes(PROXIMO) ? PROXIMO : Math.max(...ANIOS_TASA);

    test("el 1 de enero la página no se vuelve a pintar entera y el pie dice el año nuevo", async ({ page }) => {
        const errores: string[] = [];
        page.on("pageerror", (e) => errores.push(e.message));
        await page.clock.install({ time: chile(`${PROXIMO}-01-01T12:00:00`) });
        await page.goto("/");
        await expect(page.locator(".sl-fin")).toContainText(`© ${PROXIMO}`, { timeout: 15_000 });
        expect(errores.filter((e) => /418|hydrat/i.test(e))).toEqual([]);
        expect(await temporadaDe(page)).toBe("anio-nuevo");
    });

    test("el 1 de enero la calculadora de honorarios no repinta la página y abre en el año nuevo", async ({ page }) => {
        const errores: string[] = [];
        page.on("pageerror", (e) => errores.push(e.message));
        await page.clock.install({ time: chile(`${PROXIMO}-01-01T12:00:00`) });
        for (const ruta of ["/herramientas/boleta-honorarios", "/insertar/boleta-honorarios"]) {
            await page.goto(ruta);
            await expect(page.locator("#hon-anio"), ruta).toHaveValue(String(TASA_PROXIMO), { timeout: 15_000 });
        }
        expect(errores.filter((e) => /418|hydrat/i.test(e))).toEqual([]);
        // «Volver al ejemplo» vuelve al año de Chile, no al del HTML.
        await page.locator("#hon-anio").selectOption(String(Math.min(...ANIOS_TASA)));
        await page.getByRole("button", { name: "Volver al ejemplo" }).click();
        await expect(page.locator("#hon-anio")).toHaveValue(String(TASA_PROXIMO));
    });

    test("el 1 de enero la página 404 y la de acceso tampoco repintan y el pie dice el año nuevo", async ({ page }) => {
        const errores: string[] = [];
        page.on("pageerror", (e) => errores.push(e.message));
        await page.clock.install({ time: chile(`${PROXIMO}-01-01T12:00:00`) });
        for (const ruta of ["/no-existe-esta-pagina", "/acceso"]) {
            await page.goto(ruta);
            await expect(page.locator(".sl-fin"), ruta).toContainText(`© ${PROXIMO}`, { timeout: 15_000 });
        }
        expect(errores.filter((e) => /418|hydrat/i.test(e))).toEqual([]);
    });

    test("si la pestaña estaba oculta a medianoche, los fuegos salen al volver", async ({ page }) => {
        await page.addInitScript(() => {
            const w = window as unknown as { __oculta: boolean };
            w.__oculta = false;
            Object.defineProperty(document, "hidden", { get: () => w.__oculta });
            Object.defineProperty(document, "visibilityState", { get: () => (w.__oculta ? "hidden" : "visible") });
        });
        await page.clock.install({ time: chile("2026-12-31T23:58:00") });
        await page.goto("/");
        await expect(page.locator(".nb .cuenta")).toBeVisible({ timeout: 15_000 });
        await page.clock.pauseAt(chile("2026-12-31T23:59:55"));
        await page.evaluate(() => { (window as unknown as { __oculta: boolean }).__oculta = true; document.dispatchEvent(new Event("visibilitychange")); });
        await page.clock.fastForward(60_000);
        await page.waitForTimeout(500);
        await expect(page.locator("canvas.fuegos")).toHaveCount(0);
        await page.evaluate(() => { (window as unknown as { __oculta: boolean }).__oculta = false; document.dispatchEvent(new Event("visibilitychange")); });
        await expect(page.locator("canvas.fuegos")).toBeAttached({ timeout: 10_000 });
    });

    test("el pie dice el año de Chile aunque el equipo esté en otra zona horaria, y cambia a la medianoche de Chile", async ({ browser }) => {
        const ctx = await browser.newContext({ timezoneId: "Europe/Madrid", serviceWorkers: "block" });
        const page = await ctx.newPage();
        // 23:59:30 del 31 en Santiago: en Madrid ya son las 03:59 del 1 de enero.
        await page.clock.install({ time: chile("2026-12-31T23:59:30") });
        await page.goto("/sobre-mi");
        await expect(page.locator("#hora")).toHaveText("23:59", { timeout: 15_000 });
        await expect(page.locator(".sl-fin")).toContainText("© 2026");
        await page.clock.fastForward(60_000);
        await expect(page.locator(".sl-fin")).toContainText("© 2027");
        await ctx.close();
    });

    test("apagados el 31 siguen apagados el 1 de enero (es la misma celebración)", async ({ page }) => {
        await page.addInitScript(() => localStorage.setItem("adornos-apagados", "anio-nuevo-2027"));
        for (const dia of ["2026-12-28T12:00:00", "2026-12-31T12:00:00", "2027-01-01T12:00:00"]) {
            await page.clock.setFixedTime(chile(dia));
            await page.goto("/");
            expect(await temporadaDe(page), dia).toBeNull();
        }
    });

    test("una pestaña abierta el 30 muestra la cuenta regresiva al llegar el 31", async ({ page }) => {
        await page.clock.install({ time: chile("2026-12-30T23:59:00") });
        await page.goto("/");
        await expect(page.locator('.adornos[data-temporada="anio-nuevo"]')).toBeAttached({ timeout: 15_000 });
        await expect(page.locator(".nb .cuenta")).toHaveCount(0);
        await page.clock.fastForward(90_000);
        await expect(page.locator(".nb .cuenta")).toHaveText(/Faltan 23:5\d:\d\d para 2027/, { timeout: 10_000 });
    });

    test("pasar del 26 al 27 con la pestaña abierta cambia Navidad por Año Nuevo", async ({ page }) => {
        await page.clock.install({ time: chile("2026-12-26T23:59:30") });
        await page.goto("/");
        expect(await temporadaDe(page)).toBe("navidad");
        // Los adornos se montan cuando la página ya cargó; desde ahí miran la hora cada minuto.
        await expect(page.locator('.adornos[data-temporada="navidad"]')).toBeAttached({ timeout: 15_000 });
        await page.clock.fastForward(90_000);
        await expect.poll(() => temporadaDe(page), { timeout: 10_000 }).toBe("anio-nuevo");
    });

    test("si el equipo despierta pasada la gracia de la medianoche, no hay fuegos", async ({ page }) => {
        await page.clock.install({ time: chile("2026-12-31T23:58:00") });
        await page.goto("/");
        const cuenta = page.locator(".nb .cuenta");
        await expect(cuenta).toBeVisible({ timeout: 15_000 });
        await page.clock.pauseAt(chile("2026-12-31T23:59:50"));
        await page.clock.runFor(1_000);
        // Suspendido a las 23:59:51 y despierta a las 00:40: el reloj salta sin que corra nada entremedio.
        await page.clock.setSystemTime(chile("2027-01-01T00:40:00"));
        await page.clock.runFor(2_000);
        await expect(cuenta).toHaveText(/Feliz 2027/);
        await page.waitForTimeout(1500);
        await expect(page.locator("canvas.fuegos")).toHaveCount(0);
    });

    test("apagar los adornos detiene los fuegos que están en el aire", async ({ page }) => {
        await page.clock.install({ time: chile("2026-12-31T23:58:00") });
        await page.goto("/");
        await expect(page.locator(".nb .cuenta")).toBeVisible({ timeout: 15_000 });
        await page.clock.pauseAt(chile("2026-12-31T23:59:58"));
        await page.clock.fastForward(4_000);
        await expect(page.locator("canvas.fuegos")).toBeAttached({ timeout: 10_000 });
        await page.locator(".sl-adornos button").click();
        await expect(page.locator("canvas.fuegos")).toHaveCount(0, { timeout: 2_000 });
        await expect(page.locator("canvas.confeti")).toHaveCount(0, { timeout: 2_000 });
    });

    test("el 1 de enero, «Feliz 2027» lanza fuegos al tocarlo", async ({ page }) => {
        await page.clock.install({ time: chile("2027-01-01T12:00:00") });
        await page.goto("/");
        const cuenta = page.locator(".nb .cuenta");
        await expect(cuenta).toHaveText(/Feliz 2027/, { timeout: 15_000 });
        await cuenta.click();
        await expect(page.locator("canvas.fuegos")).toBeAttached({ timeout: 10_000 });
    });

    test("con movimiento reducido no hay fuegos", async ({ browser }) => {
        const ctx = await browser.newContext({ reducedMotion: "reduce" });
        const page = await ctx.newPage();
        await page.clock.install({ time: chile("2027-01-01T12:00:00") });
        await page.goto("/");
        const cuenta = page.locator(".nb .cuenta");
        await expect(cuenta).toHaveText(/Feliz 2027/, { timeout: 15_000 });
        await cuenta.click({ force: true });
        await page.waitForTimeout(1500);
        await expect(page.locator("canvas.fuegos")).toHaveCount(0);
        await ctx.close();
    });

    test("del 27 al 30 no hay cuenta, pero el punto es la chispa", async ({ page }) => {
        await page.clock.setFixedTime(chile("2026-12-28T12:00:00"));
        await page.goto("/");
        await expect(page.locator(".adornos")).toBeAttached({ timeout: 15_000 });
        await expect(page.locator(".nb .cuenta")).toHaveCount(0);
        const fondo = await page.locator("#nb .nb-marca i").first().evaluate((e) => getComputedStyle(e, "::after").backgroundImage);
        expect(fondo).toContain("fcd34d");
    });
});

test.describe("íconos de temporada", () => {
    test("el manifiesto trae los íconos de la temporada de hoy y todos existen", async ({ request }) => {
        const { temporada } = await import("../../src/modules/temporadas/calendario");
        const r = await request.get("/manifest.json");
        expect(r.status()).toBe(200);
        expect(r.headers()["content-type"]).toContain("application/manifest+json");
        expect(r.headers()["cache-control"]).toContain("max-age=3600");
        const m = await r.json() as { icons: { src: string }[]; shortcuts: { icons: { src: string }[] }[] };
        const t = temporada();
        expect(m.icons[0].src).toBe(t ? `/temporada/${t}/icon-192.png?v=2` : "/icon-192.png?v=6");
        for (const src of [...m.icons.map((i) => i.src), ...m.shortcuts.flatMap((a) => a.icons.map((i) => i.src))]) {
            const img = await request.get(src);
            expect(img.status(), src).toBe(200);
            expect(img.headers()["content-type"], src).toBe("image/png");
        }
    });

    test("el ícono de la pestaña lleva el dibujo de la temporada", async ({ page }) => {
        await page.clock.setFixedTime(NAVIDAD);
        await page.goto("/");
        const esRojo = () => page.evaluate(async () => {
            const enlace = [...document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]')].find((l) => l.href.startsWith("data:image/png"));
            if (!enlace) return false;
            const img = new Image(); img.src = enlace.href; await img.decode();
            const c = document.createElement("canvas"); c.width = 64; c.height = 64;
            const g = c.getContext("2d")!; g.drawImage(img, 0, 0);
            const [r, v] = g.getImageData(43, 25, 1, 1).data;
            return r > 180 && v < 110; // la esfera roja donde iba la partícula turquesa
        });
        await expect.poll(esRojo, { timeout: 15_000 }).toBe(true);
    });
});

test.describe("san valentín, fiestas patrias y halloween", () => {
    const sinDesborde = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

    test("San Valentín: corazones tenues que suben sin recibir clics", async ({ page }) => {
        await page.goto("/?temporada=san-valentin");
        const capa = page.locator(".adornos .corazones");
        await expect(capa).toBeAttached({ timeout: 15_000 });
        expect(await capa.evaluate((e) => getComputedStyle(e).pointerEvents)).toBe("none");
        await expect(capa.locator("i").first()).toBeAttached({ timeout: 10_000 });
        const fondo = await page.locator("#nb .nb-marca i").first().evaluate((e) => getComputedStyle(e, "::after").backgroundImage);
        expect(fondo).toContain("fb7185");
    });

    test("Fiestas Patrias: banderines bajo la barra y un volantín", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.goto("/?temporada=fiestas-patrias");
        await expect(page.locator(".nb .banderines .banderin").first()).toBeAttached({ timeout: 15_000 });
        expect(await page.locator(".nb .banderines .banderin").count()).toBeGreaterThanOrEqual(10);
        await expect(page.locator(".adornos .volantin")).toBeAttached();
        expect(await page.locator(".nb .banderines").getAttribute("aria-hidden")).toBe("true");
    });

    test("Halloween: la araña cuelga de la barra y cruzan murciélagos", async ({ page }) => {
        await page.goto("/?temporada=halloween");
        await expect(page.locator(".nb .arana")).toBeAttached({ timeout: 15_000 });
        await expect(page.locator(".adornos .murcielagos")).toBeAttached();
        await expect(page.locator(".adornos .murcielagos .murcielago").first()).toBeAttached({ timeout: 10_000 });
        expect(await page.locator(".adornos .murcielagos").evaluate((e) => getComputedStyle(e).pointerEvents)).toBe("none");
    });

    test("con movimiento reducido no suben corazones ni cruzan volantines ni murciélagos", async ({ browser }) => {
        const ctx = await browser.newContext({ reducedMotion: "reduce" });
        const page = await ctx.newPage();
        for (const [t, quieta, movil] of [["san-valentin", null, ".corazones i"], ["fiestas-patrias", ".nb .banderines", ".volantin"], ["halloween", ".nb .arana", ".murcielago"]] as const) {
            await page.goto(`/?temporada=${t}`);
            await expect(page.locator(".adornos")).toBeAttached({ timeout: 15_000 });
            if (quieta) await expect(page.locator(quieta)).toBeAttached();
            await page.waitForTimeout(2500);
            expect(await page.locator(movil).count(), t).toBe(0);
        }
        await ctx.close();
    });

    test("lo que cuelga de la barra se esconde con ella al bajar", async ({ page }) => {
        await page.goto("/?temporada=halloween");
        const arana = page.locator(".nb .arana");
        await expect(arana).toBeAttached({ timeout: 15_000 });
        await page.mouse.move(640, 400); // con el puntero sobre la barra (parte en 0, 0) no se esconde
        await page.mouse.wheel(0, 900);
        await expect(page.locator(".nb.nb-oculta")).toBeAttached();
        await expect.poll(() => arana.evaluate((e) => getComputedStyle(e).opacity)).toBe("0");
    });

    test("lo que cuelga de la barra escondida no recibe toques", async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        for (const [t, sel] of [["navidad", ".ampolleta"], ["halloween", ".arana .cuerpo"], ["fiestas-patrias", ".banderin"]]) {
            await page.goto(`/?temporada=${t}`);
            const adorno = page.locator(`.nb ${sel}`).first();
            await expect(adorno).toBeAttached({ timeout: 15_000 });
            // El puntero de la prueba parte en (0, 0), sobre la barra, y con :hover la barra no se esconde: se baja
            // desde el medio de la pantalla, como un dedo.
            await page.mouse.move(195, 600);
            await page.mouse.wheel(0, 900);
            await expect(page.locator(".nb.nb-oculta")).toBeAttached();
            await page.waitForTimeout(700);
            // En cada adorno que asome dentro de la pantalla, lo que hay en ese punto no es el adorno.
            const tapados = await page.locator(`.nb ${sel}`).evaluateAll((els, s) => els.filter((e) => {
                const b = e.getBoundingClientRect(), x = b.left + b.width / 2, y = Math.max(1, b.bottom - 2);
                if (b.bottom <= 0 || x < 0 || x > innerWidth) return false;
                return !!document.elementFromPoint(x, y)?.closest(s);
            }).length, sel);
            expect(tapados, t).toBe(0);
        }
    });

    test("a 360 px ninguna desborda la página", async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 760 });
        for (const t of ["san-valentin", "fiestas-patrias", "halloween"]) {
            await page.goto(`/?temporada=${t}`);
            await expect(page.locator(".adornos")).toBeAttached({ timeout: 15_000 });
            await page.waitForTimeout(2500);
            expect(await sinDesborde(page), t).toBe(true);
        }
    });
});

test.describe("pascua", () => {
    const RUTAS = ["/", "/juegos", "/herramientas", "/blog", "/sobre-mi"];
    const huevito = (page: Page) => page.getByRole("button", { name: "Huevito de Pascua escondido" });

    test("un huevito en cada una de las cinco páginas; con los cinco, el punto se vuelve dorado y hay confeti", async ({ page }) => {
        test.setTimeout(120_000);
        await page.setViewportSize({ width: 1280, height: 800 });
        for (const [i, ruta] of RUTAS.entries()) {
            await page.goto(`${ruta}?temporada=pascua`);
            const h = huevito(page);
            await expect(h).toBeAttached({ timeout: 15_000 });
            await h.scrollIntoViewIfNeeded();
            await expect(h).toBeVisible();
            await h.click();
            await expect(page.locator(".avisos")).toContainText(i < 4 ? `Encontraste ${i + 1} de 5` : "Encontraste los 5");
            await expect(h).toHaveCount(0);
        }
        await expect(page.locator("html")).toHaveAttribute("data-pascua-completa", "");
        await expect(page.locator("canvas.confeti")).toBeAttached();
        // De vuelta en la portada: ya no hay huevito y el punto dorado está desde antes de pintar.
        await page.goto("/?temporada=pascua");
        await expect(page.locator("html")).toHaveAttribute("data-pascua-completa", "");
        await expect(page.locator(".sl-adornos")).toContainText("Encontraste los cinco");
        await page.waitForTimeout(2500);
        await expect(huevito(page)).toHaveCount(0);
    });

    test("una lista guardada con la misma página repetida no da el punto dorado", async ({ page }) => {
        await page.addInitScript(() => {
            const anio = new Intl.DateTimeFormat("en-US", { timeZone: "America/Santiago", year: "numeric" }).format(new Date());
            localStorage.setItem(`pascua-${anio}`, JSON.stringify(["/", "/", "/", "/", "/"]));
        });
        await page.goto("/?temporada=pascua");
        await expect(page.locator(".sl-adornos")).toContainText("Llevas 1", { timeout: 15_000 });
        await expect(page.locator("html")).not.toHaveAttribute("data-pascua-completa", "");
    });

    test("al volver a encender los adornos vuelve el punto dorado", async ({ page }) => {
        await page.addInitScript((rutas) => {
            const anio = new Intl.DateTimeFormat("en-US", { timeZone: "America/Santiago", year: "numeric" }).format(new Date());
            localStorage.setItem(`pascua-${anio}`, JSON.stringify(rutas));
        }, RUTAS);
        await page.goto("/?temporada=pascua");
        await expect(page.locator("html")).toHaveAttribute("data-pascua-completa", "");
        const boton = page.locator(".sl-adornos button");
        await expect(boton).toHaveText("Apagar", { timeout: 15_000 });
        await boton.click();
        await page.reload();
        await expect(page.locator("html")).not.toHaveAttribute("data-temporada", "pascua");
        await expect(boton).toHaveText("Encender", { timeout: 15_000 });
        await boton.click();
        await expect(page.locator("html")).toHaveAttribute("data-temporada", "pascua");
        await expect(page.locator("html")).toHaveAttribute("data-pascua-completa", "");
    });

    test("el pie da la pista y cuenta los que llevas", async ({ page }) => {
        await page.goto("/blog?temporada=pascua");
        const pie = page.locator(".sl-adornos");
        await expect(pie).toContainText("Hay cinco huevitos escondidos en el sitio", { timeout: 15_000 });
        await expect(pie).toContainText("Llevas 0");
        const h = huevito(page);
        await expect(h).toBeAttached({ timeout: 15_000 });
        await h.scrollIntoViewIfNeeded();
        await h.click();
        await expect(pie).toContainText("Llevas 1");
    });

    test("a 360 px los huevitos se ven y no desbordan la página", async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 760 });
        for (const ruta of RUTAS) {
            await page.goto(`${ruta}?temporada=pascua`);
            const h = huevito(page);
            await expect(h, ruta).toBeAttached({ timeout: 15_000 });
            await h.scrollIntoViewIfNeeded();
            await expect(h, ruta).toBeInViewport();
            expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), ruta).toBe(true);
        }
    });
});
