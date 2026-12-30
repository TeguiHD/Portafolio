import { expect, test, type Page } from "@playwright/test";
import { DECISIONES, EN_PORTADA } from "../../src/lib/decisiones";
import { MOTIVOS } from "../../src/lib/contacto/motivos";
import { RECUPERA } from "../../src/lib/fallas";

const sinDesborde = async (page: Page, ruta: string) => {
    for (const ancho of [320, 390, 820, 1440]) {
        await page.setViewportSize({ width: ancho, height: 860 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${ruta} a ${ancho}`).toBeLessThanOrEqual(0);
    }
};

test("/decisiones: cada una con su enlace propio, lo comparado y lo elegido", async ({ page }) => {
    await page.goto("/decisiones");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Decisiones");
    expect(await page.locator("main article h2").allTextContents()).toEqual(DECISIONES.map((d) => d.pregunta));
    await expect(page.locator(".de-op [data-elegida]")).toHaveCount(DECISIONES.filter((d) => d.opciones.some((o) => o.elegida)).length);
    // Una lista se recorre con la vista: el título de una fila no lleva el tamaño del de una sección.
    for (const ruta of ["/fallas", "/decisiones"]) { await page.goto(ruta); expect(await page.locator("main article h2").first().evaluate((h) => parseFloat(getComputedStyle(h).fontSize)), ruta).toBeLessThanOrEqual(24); }
    await sinDesborde(page, "/decisiones");
    await page.goto("/decisiones#examen-a-ciegas"); await expect(page.locator("#examen-a-ciegas h2")).toBeInViewport();
    // La que viene en la dirección llega abierta; las demás, cerradas. Se abren tocando cualquier parte de la fila.
    await expect(page.locator("#examen-a-ciegas .de-op")).toBeVisible(); await expect(page.locator("#otro-lenguaje .de-op")).toBeHidden();
    await page.locator("#otro-lenguaje .fl-cabeza").click({ position: { x: 20, y: 20 } }); await expect(page.locator("#otro-lenguaje .de-op")).toBeVisible();
    await expect(page.locator("#otro-lenguaje h2 button")).toHaveAttribute("aria-expanded", "true");
});
test("en la portada van tres, y la fila entera lleva a la suya", async ({ page }) => {
    await page.goto("/");
    const filas = page.locator(".dc-lista a"); await expect(filas).toHaveCount(3);
    await filas.nth(1).scrollIntoViewIfNeeded(); await filas.nth(1).locator("p").first().click();
    await expect(page).toHaveURL(new RegExp(`/decisiones#${EN_PORTADA[1]!.id}$`));
});
test("/fallas dice qué vuelve solo y qué no, en los dos idiomas", async ({ page }) => {
    for (const [ruta, i] of [["/fallas", "es"], ["/en/incidents", "en"]] as const) {
        await page.goto(ruta);
        expect(await page.locator("#recupera dt").allTextContents()).toEqual(RECUPERA.puntos.map((p) => p.nombre[i]));
    }
});
test("un traductor no puede cambiar el nombre del sitio", async ({ page }) => {
    await page.goto("/en/incidents");
    for (const donde of ["#nb", "footer.suelo"]) await expect(page.locator(donde).locator('[translate="no"]').first()).toContainText("devnico");
});

test.describe("buscador", () => {
    test("no cambia de alto al escribir, marca lo que calza y Escape lo devuelve a la lupa", async ({ page }) => {
        await page.goto("/sobre-mi"); await page.getByRole("button", { name: "Buscar en el sitio" }).click();
        const caja = page.locator(".bs-caja"), campo = page.getByRole("combobox", { name: "Buscar en el sitio" });
        await expect(campo).toBeFocused();
        await expect.poll(() => page.evaluate(() => document.querySelector(".bs")!.getAnimations({ subtree: true }).filter((a) => a.playState === "running").length)).toBe(0);
        const alto = (await caja.boundingBox())!.height;
        await campo.fill("sueldo"); await expect(page.locator(".bs mark").first()).toHaveText(/sueldo/i);
        expect(Math.abs((await caja.boundingBox())!.height - alto)).toBeLessThanOrEqual(1);
        await campo.fill("zzzzzz"); await expect(page.locator(".bs-nada")).toContainText("Nada con");
        expect(Math.abs((await caja.boundingBox())!.height - alto)).toBeLessThanOrEqual(1);
        await page.keyboard.press("Escape"); await expect(page.locator(".bs")).toHaveCount(0);
        await expect(page.getByRole("button", { name: "Buscar en el sitio" })).toBeFocused();
        await expect(page.locator("[data-viaja]")).toHaveCount(0);
    });
    test("sin animaciones también abre y cierra", async ({ page }) => {
        await page.emulateMedia({ reducedMotion: "reduce" }); await page.goto("/sobre-mi");
        await expect(async () => { await page.keyboard.press("Control+k"); await expect(page.locator(".bs")).toHaveCount(1, { timeout: 500 }); }).toPass();
        await page.keyboard.press("Escape"); await expect(page.locator(".bs")).toHaveCount(0);
    });
});

/** Revisa un sitio de mentira que no cumple 2 de 3 controles y sigue el enlace para pedir ayuda. */
const pedirAyuda = async (page: Page) => {
    const control = (id: string, nombre: string, cumple: boolean) => ({ id, nombre, grupo: "seguridad", cumple, porQue: "", arreglo: "", pctIndice: null });
    await page.route("**/api/tools/dominio", (r) => r.fulfill({ status: 503, json: { error: "Sin revisar en la prueba." } }));
    await page.route("**/api/indice/revisar", (r) => r.fulfill({ json: { url: "ejemplo.cl", urlFinal: "https://ejemplo.cl/", puntaje: 1, percentil: 3, sitiosIndice: 700, controles: [control("a", "HTTPS", true), control("b", "HSTS", false), control("c", "Idioma declarado", false)] } }));
    await page.goto("/indice-web-chilena/revisa-tu-sitio");
    await page.getByLabel("Dirección del sitio").fill("ejemplo.cl"); await page.getByRole("button", { name: "Revisar", exact: true }).click();
    await page.getByRole("link", { name: "Pedir ayuda para arreglarlo" }).click();
};

test.describe("Hablemos", () => {
    test("el formulario pregunta de qué se trata y dice qué conviene contar", async ({ page }) => {
        await page.goto("/contacto"); await expect(async () => { await page.getByRole("button", { name: "Escribir un mensaje" }).click(); await expect(page.locator("#ct-dialogo")).toBeVisible({ timeout: 500 }); }).toPass();
        const cual = page.getByLabel("¿De qué se trata?"); await expect(cual.locator("option")).toHaveCount(MOTIVOS.length + 1);
        for (const m of MOTIVOS) { await cual.selectOption(m.id); await expect(page.locator(".ct-ayuda")).toHaveText(m.cuenta); }
        await cual.selectOption(""); await expect(page.locator(".ct-ayuda")).toHaveCount(0);
    });
    test("desde un servicio se llega con el motivo puesto, y la dirección queda limpia", async ({ page }) => {
        await page.goto("/servicios/tienda-online"); await page.getByRole("link", { name: "Cuéntame qué necesitas" }).click();
        await expect(page).toHaveURL(/\/contacto$/); await expect(page.getByLabel("¿De qué se trata?")).toHaveValue("nuevo"); await expect(page.locator(".ct-ayuda")).toHaveText(MOTIVOS[0]!.cuenta);
    });
    test("quien revisó su sitio y pide ayuda llega con el sitio y las fallas ya escritas", async ({ page }) => {
        await pedirAyuda(page);
        await expect(page.getByRole("dialog", { name: "Escríbeme" })).toBeVisible(); await expect(page.getByLabel("¿De qué se trata?")).toHaveValue("arreglar");
        await expect(page.locator("#ct-mensaje")).toHaveValue("Revisé ejemplo.cl y no cumple 2 de los 3 controles: HSTS, Idioma declarado. Quiero arreglarlo.");
        await expect(page).toHaveURL(/\/contacto$/);
    });

    // Con la página abierta desde antes de un despliegue, Next recarga el destino entero y bota lo que va después de «#».
    test("el motivo llega aunque el sitio haya cambiado de versión con la página abierta", async ({ page }) => {
        let cambiadas = 0;
        await page.route(/\/contacto(\?|$)/, async (ruta) => {
            if (!ruta.request().headers()["rsc"]) return ruta.continue();
            const r = await ruta.fetch(), cuerpo = (await r.text()).replace(/"b":"[^"]+"/g, () => { cambiadas++; return '"b":"otra-version"'; });
            return ruta.fulfill({ response: r, body: cuerpo });
        });
        const recarga = page.waitForRequest((r) => r.isNavigationRequest() && new URL(r.url()).pathname === "/contacto");
        await pedirAyuda(page);
        await recarga; expect(cambiadas).toBeGreaterThan(0);
        await expect(page.getByLabel("¿De qué se trata?")).toHaveValue("arreglar"); await expect(page.locator("#ct-mensaje")).toHaveValue(/^Revisé ejemplo\.cl/);
        // Se usa una vez: al volver a entrar, el formulario no se abre solo.
        await page.unrouteAll(); await page.goto("/contacto"); await page.waitForTimeout(800); await expect(page.locator("#ct-dialogo")).not.toHaveAttribute("open");
    });
});
