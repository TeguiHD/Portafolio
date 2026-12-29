import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { LINEAS } from "../../src/lib/investigacion";
import { TEMAS } from "../../src/modules/investigacion/lecturas";

/** Los estudios de /investigacion que se hacen en la página: el modelo que aprende, la huella y la calibración. Y las lecturas. */
const errores = (page: Page) => { const e: string[] = []; page.on("pageerror", (x) => e.push(x.message)); page.on("console", (m) => { if (m.type() === "error" && /Content Security Policy/i.test(m.text())) e.push(m.text()); }); return e; };
/** Lo que la página manda al servidor con cuerpo: ningún estudio debe enviar nada de lo que se hace en él. */
const envios = (page: Page) => { const e: string[] = []; page.on("request", (r) => { if (r.method() !== "GET") e.push(`${new URL(r.url()).pathname} ${r.postData() ?? ""}`); }); return e; };

test("todas abren sin errores, con su título, su método y sus límites", async ({ page }) => {
    test.setTimeout(LINEAS.length * 6_000);
    const mal = errores(page);
    for (const l of LINEAS) {
        await page.goto(l.ruta); await expect(page.getByRole("heading", { level: 1 })).toHaveText(l.ruta.endsWith("/planta") ? l.nombre : l.pregunta); await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `https://devnico.cl${l.ruta}`);
        await page.waitForLoadState("load"); await page.waitForTimeout(400);
    }
    expect(mal).toEqual([]);
});

test.describe("/investigacion/aprende", () => {
    test("se entrena, deja ver lo que aprende y responde con lo que espera", async ({ page }) => {
        test.setTimeout(90_000); const mal = errores(page), manda = envios(page); await page.goto("/investigacion/aprende"); manda.length = 0;
        await page.getByRole("button", { name: "Entrenar desde cero" }).click(); const caja = page.locator(".apr"), paso = async () => Number(await caja.getAttribute("data-paso"));
        await expect(page.locator(".ap-hitos li").first()).toContainText("Antes de empezar"); await expect.poll(paso, { timeout: 45_000 }).toBeGreaterThan(300);
        // Con «puerto » duda poco, y casi siempre sigue una letra que existe en las comunas.
        await page.getByRole("textbox", { name: "Comienzo" }).fill("puert"); await expect(page.locator(".ap-barras li").first()).toContainText("o", { timeout: 10_000 });
        await expect(page.locator(".ap-leyenda b").first()).toHaveText(/^\d+,\d$/); expect(await page.locator(".ap-mapa text[data-vocal]").count()).toBeGreaterThanOrEqual(5);
        await page.locator(".ap-mandos").getByRole("button", { name: "Pausar" }).click(); await expect(page.locator(".ap-cuenta")).toContainText("En pausa"); await page.waitForTimeout(400); const quieto = await paso(); await page.waitForTimeout(700); expect(await paso()).toBe(quieto);
        await page.getByRole("textbox", { name: "Comienzo" }).fill("san "); await page.getByRole("button", { name: "Que termine la frase" }).click(); await expect(page.locator(".apr-mas .ap-salidas li")).toHaveCount(8); for (const t of await page.locator(".ap-mas .ap-salidas li").allTextContents()) expect(t).toMatch(/^san/);
        await page.locator(".ap-mandos").getByRole("button", { name: "Seguir" }).click(); await expect.poll(paso, { timeout: 15_000 }).toBeGreaterThan(quieto); expect(mal).toEqual([]); expect(manda.filter((m) => /san |puert/.test(m))).toEqual([]);
    });
    test("un texto propio: pide lo suficiente y se entrena con él sin enviarlo", async ({ page }) => {
        const manda = envios(page); await page.goto("/investigacion/aprende"); await page.getByRole("radio", { name: "Un texto tuyo" }).check({ force: true }); await expect(page.getByRole("button", { name: "Entrenar desde cero" })).toBeDisabled();
        await page.locator(".ap-pegar textarea").fill("dos\nlíneas"); await expect(page.locator(".ap-pegar")).toContainText("Es muy poco");
        await page.locator(".ap-pegar textarea").fill(Array.from({ length: 30 }, (_, i) => `mi gata duerme ${["arriba", "abajo", "adentro"][i % 3]} del mueble ${"abcdefghijklmnopqrstuvwxyzáéíó"[i]}`).join("\n"));
        await page.getByRole("button", { name: "Entrenar desde cero" }).click(); await expect.poll(async () => Number(await page.locator(".apr").getAttribute("data-paso")), { timeout: 30_000 }).toBeGreaterThan(20); expect(manda.filter((m) => m.includes("gata"))).toEqual([]);
    });
});

test.describe("/investigacion/huella", () => {
    test("la reconoce en otra ventana sin cookies, dice qué cambió y no envía nada", async ({ browser }) => {
        const uno = await browser.newContext(), page = await uno.newPage(), mal = errores(page), manda = envios(page); await page.goto("/investigacion/huella");
        await expect(page.locator(".hu-senas > div")).toHaveCount(11); await expect(page.locator('[data-sena="navegador"]')).toContainText("Chrome"); const url = await page.getByLabel("Enlace para la otra ventana").inputValue(), codigo = (await page.locator(".hu").getAttribute("data-codigo"))!; expect(url).toContain(`#vuelve=${codigo}`);
        const dos = await browser.newContext(), otra = await dos.newPage(); await otra.goto(url); await expect(otra.locator(".hu-vuelta")).toContainText("Eres la misma persona de la otra ventana"); await expect(otra.locator(".hu-vuelta")).toContainText("11 de 11");
        const tres = await browser.newContext({ timezoneId: "Asia/Tokyo", reducedMotion: "reduce" }), lejos = await tres.newPage(); await lejos.goto(url); await expect(lejos.locator(".hu-vuelta")).toContainText("Casi seguro"); await expect(lejos.locator(".hu-vuelta")).toContainText("Cambiaron: zona horaria, preferencias.");
        expect(mal).toEqual([]); expect(manda.filter((m) => m.includes(codigo) || /SwiftShader|America\/Santiago/.test(m))).toEqual([]); for (const c of [uno, dos, tres]) await c.close();
    });
    test("un enlace con cualquier cosa no rompe la página", async ({ page }) => {
        const mal = errores(page); await page.goto("/investigacion/huella#vuelve=<img src=x onerror=alert(1)>"); await expect(page.locator(".hu-senas > div")).toHaveCount(11); await expect(page.locator(".hu-vuelta")).toHaveCount(0); expect(mal).toEqual([]);
    });
    test("el ritmo: compara vueltas, y borrar o equivocarse obliga a empezar", async ({ page }) => {
        await page.goto("/investigacion/huella"); const campo = page.locator("#hu-frase"); await campo.scrollIntoViewIfNeeded(); await campo.focus(); await page.keyboard.type("la lx"); await expect(page.locator("#hu-aviso")).toContainText("Se cruzó una letra"); await expect(campo).toHaveValue("");
        for (let v = 0; v < 2; v++) for (const [i, c] of [..."la lluvia moja el techo"].entries()) { await page.keyboard.type(c); await page.waitForTimeout(i % 3 ? 15 : 110); }
        await expect(page.locator(".hu-parecidos li")).toHaveCount(1); expect(Number((await page.locator(".hu-parecidos b").textContent())!.replace(",", "."))).toBeGreaterThan(0.6); await expect(page.getByRole("button", { name: "Escribe otra persona" })).toBeVisible();
    });
});

test.describe("/investigacion/calibracion", () => {
    test("de la primera pregunta al resultado, con todo bien y 100 % de seguridad", async ({ page }) => {
        test.setTimeout(90_000); const mal = errores(page), manda = envios(page); await page.goto("/investigacion/calibracion"); manda.length = 0; await page.getByRole("button", { name: "Empezar" }).click(); const caja = page.locator(".ca");
        for (let i = 0; i < 20; i++) {
            await expect(caja).toHaveAttribute("data-pregunta", String(i)); await expect(page.locator(".ca-seguro")).toHaveCount(0); const es = await caja.getAttribute("data-es");
            await page.locator(".ca-dos button").nth(es === "a" ? 0 : 1).click(); await page.locator(".ca-seguro").getByRole("button", { name: "100 %" }).click(); await expect(page.locator(".ca-pie")).toContainText("Acertaste"); await page.keyboard.press("Enter");
        }
        await expect(page.getByRole("heading", { name: "Sabes bastante bien cuánto sabes" })).toBeFocused(); await expect(page.locator(".ca-datos dd").first()).toHaveText("0,00"); await expect(caja).toContainText("20 de 20");
        expect(await page.evaluate(() => JSON.parse(localStorage.getItem("investigacion:calibracion")!).length)).toBe(20); await page.reload(); await expect(page.getByRole("button", { name: "Bajar mis 20 respuestas" })).toBeVisible();
        const [planilla] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Bajar mis 20 respuestas" }).click()]); expect(planilla.suggestedFilename()).toBe("calibracion-mis-respuestas.csv"); expect(readFileSync(await planilla.path(), "utf8").trim().split("\r\n")).toHaveLength(21);
        await page.getByRole("button", { name: "Borrarlas" }).click(); expect(await page.evaluate(() => localStorage.getItem("investigacion:calibracion"))).toBeNull(); expect(mal).toEqual([]); expect(manda.filter((m) => m.includes("seguro"))).toEqual([]);
    });
});

test("/investigacion/lecturas: cada apunte trae su enlace, su hallazgo y su advertencia", async ({ page }) => {
    await page.goto("/investigacion/lecturas"); const n = TEMAS.flatMap((t) => t.lecturas); expect(n).toHaveLength(11); await expect(page.locator(".le-lista > li")).toHaveCount(11);
    for (const l of n) { await expect(page.locator(`.le-lista a[href="${l.url}"]`)).toHaveAttribute("rel", /noopener/); expect(l.ojo.length).toBeGreaterThan(20); } await expect(page.locator(".le-barras [role=img]")).toHaveCount(2);
});

test("la puerta reservada cuenta qué hay adentro y cómo pedir la clave", async ({ page }) => {
    await page.goto("/investigacion/senales"); await expect(page.locator(".se-puerta")).toContainText("Las huellas de un PIN"); await expect(page.locator(".se-puerta").getByRole("link", { name: "escríbeme" })).toHaveAttribute("href", "/contacto"); await expect(page.getByLabel("Clave de acceso")).toBeVisible();
});

test("el título largo se abre sin empujar la página", async ({ page }) => {
    for (const [ancho, ruta] of [[360, "/investigacion/pizza"], [768, "/investigacion/teclado"], [1280, "/investigacion/pizza"]] as const) {
        await page.setViewportSize({ width: ancho, height: 900 }); await page.goto(ruta);
        const altos = await page.locator("h1").evaluate(async (h) => {
            await document.fonts.load("800 40px Archivo"); await document.fonts.ready; const v = new Set<number>(), fin = performance.now() + 1300;
            while (performance.now() < fin) { await new Promise((r) => requestAnimationFrame(r)); v.add(Math.round((h as HTMLElement).offsetHeight)); }
            return [...v];
        });
        expect(altos, `${ruta} a ${ancho} px`).toHaveLength(1);
    }
});
