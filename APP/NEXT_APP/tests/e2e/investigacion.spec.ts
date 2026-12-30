import { createHash } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { armarEnsayos, practica } from "../../src/modules/investigacion/hmi/ensayo";
import { CORTAS, LINEAS, TEMAS } from "../../src/lib/investigacion";
import { ALARMAS } from "../../src/modules/investigacion/hmi/textos";

/** /investigacion en el navegador: el experimento completo, la planta con su PLC y la línea con clave. */
const caja = (page: Page) => page.locator(".hm-experimento");
const etapa = (page: Page, e: string) => expect(caja(page)).toHaveAttribute("data-etapa", e, { timeout: 8000 });
/** Responde un ensayo como alguien que siempre acierta. */
async function responder(page: Page) {
    const alarma = await caja(page).getAttribute("data-alarma");
    if (alarma === "ninguna") return;
    await etapa(page, "muestra");
    await page.waitForTimeout(120); // nadie responde antes de que la pantalla llegue a pintarse
    await page.keyboard.press("Space");
    await etapa(page, "pregunta");
    await page.locator(".hm-opciones").getByRole("button", { name: ALARMAS[alarma as keyof typeof ALARMAS].nombre }).click();
}
/** El azar de la página, con una semilla conocida: la prueba sabe qué caso viene. */
const sembrar = (page: Page, semilla: number) => page.addInitScript((s) => {
    const original = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = ((a: Uint32Array) => { if (a instanceof Uint32Array && a.length === 1) { a[0] = s; return a; } return original(a); }) as typeof crypto.getRandomValues;
}, semilla);

test.describe("/investigacion", () => {
    test("la portada lleva a las pruebas y los buscadores no reciben la parte con clave", async ({ page, request }) => {
        await page.goto("/investigacion");
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Investigación");
        // Cada estudio una sola vez, bajo su tema, y la fila entera lleva a él.
        expect((await page.locator(".ie-temas a").evaluateAll((a) => a.map((x) => x.getAttribute("href")!))).sort()).toEqual([...LINEAS.map((l) => l.ruta), "/investigacion/senales"].sort());
        await expect(page.locator(".ie-temas h2")).toHaveText(TEMAS.map((t) => t.nombre));
        // Al llegar se ven las de peso; las cortas se abren de un toque y siguen siendo enlaces.
        await expect(page.locator(".ie-temas a:visible")).toHaveCount(TEMAS.flatMap((t) => t.rutas).length);
        await page.getByText(`Otras ${CORTAS.length + 1} pruebas cortas`).click(); await expect(page.locator(".ie-temas a:visible")).toHaveCount(LINEAS.length + 1);
        const mapa = await (await request.get("/sitemap.xml")).text(), llms = await (await request.get("/llms.txt")).text();
        for (const t of [mapa, llms]) { for (const l of LINEAS) expect(t).toContain(l.ruta); expect(t).not.toContain("/investigacion/senales"); }
    });

    for (const ruta of ["/investigacion", ...LINEAS.map((l) => l.ruta), "/investigacion/senales"]) for (const [ancho, alto] of [[320, 568], [390, 844], [820, 1180], [1440, 900], [2560, 1440]]) test(`${ruta} no se desborda a ${ancho} px`, async ({ page }) => {
        await page.setViewportSize({ width: ancho, height: alto });
        await page.goto(ruta);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    });

    test("las dos pantallas dicen lo mismo y solo cambian los colores de lo normal", async ({ page }) => {
        await page.goto("/investigacion/hmi/planta");
        await page.locator(".hm-planta").getByRole("button", { name: "Pausar" }).click();
        await page.getByRole("button", { name: "Reiniciar" }).click();
        const pantalla = page.locator(".hm-planta .hm-pantalla"), sinColor = async () => (await pantalla.innerHTML()).replace(/(fill|stroke)="#[0-9a-f]{3,6}"/g, "");
        const b = [await sinColor(), await pantalla.innerHTML()];
        await page.getByLabel("Pantalla").selectOption("A");
        await expect(pantalla).toHaveAttribute("data-pantalla", "A");
        expect(await sinColor()).toBe(b[0]);
        expect(await pantalla.innerHTML()).not.toBe(b[1]);
    });
});

test.describe("el experimento", () => {
    test("de la práctica al resultado, respondiendo todo bien", async ({ page }) => {
        test.setTimeout(240_000);
        await sembrar(page, 8);
        await page.goto("/investigacion/hmi");
        await page.getByRole("button", { name: "Empezar con una práctica" }).click();
        for (const e of practica(8)) {
            await expect(caja(page)).toHaveAttribute("data-alarma", e.alarma ?? "ninguna");
            await responder(page);
            await etapa(page, "dice");
            await expect(page.locator(".hm-grande")).toContainText("Correcto");
            await page.getByRole("button", { name: "Seguir" }).click();
        }
        await expect(page.getByText("Terminó la práctica")).toBeVisible();
        await page.getByRole("button", { name: "Empezar" }).click();
        const { bloques } = armarEnsayos("corto", 8);
        for (const [b, bloque] of bloques.entries()) {
            for (const [i, e] of bloque.entries()) {
                await expect(caja(page)).toHaveAttribute("data-ensayo", String(i), { timeout: 8000 });
                await expect(caja(page)).toHaveAttribute("data-alarma", e.alarma ?? "ninguna");
                await responder(page);
            }
            if (b < bloques.length - 1) { await expect(page.getByText(`Van ${b + 1} de 2 partes`)).toBeVisible({ timeout: 8000 }); await page.getByRole("button", { name: "Seguir" }).click(); }
        }
        await etapa(page, "fin");
        await expect(page.locator(".hm-resultado tbody tr").nth(1)).toContainText("100 %");
        await expect(page.locator(".hm-resultado tbody tr").nth(2).locator("td")).toHaveText(["0", "0"]);
        await page.getByRole("button", { name: "Me da lo mismo" }).click();
        const [s] = await page.evaluate(() => JSON.parse(localStorage.getItem("investigacion:hmi")!));
        expect(s).toMatchObject({ version: 1, formato: "corto", semilla: 8, prefiere: "igual", interrumpidos: 0, entrada: "teclado" });
        expect(s.ensayos).toHaveLength(24);
        await page.getByRole("button", { name: "Borrarlas" }).click();
        expect(await page.evaluate(() => localStorage.getItem("investigacion:hmi"))).toBeNull();
    });

    test("cambiar de ventana no arruina la sesión: ese caso vuelve al final", async ({ page }) => {
        await sembrar(page, 8);
        await page.goto("/investigacion/hmi");
        await page.getByRole("button", { name: "Empezar con una práctica" }).click();
        const p = practica(8);
        await etapa(page, "muestra");
        await page.evaluate(() => dispatchEvent(new Event("blur")));
        await expect(page.getByText("Quedó en pausa")).toBeVisible();
        await page.getByRole("button", { name: "Seguir" }).click();
        await expect(caja(page)).toHaveAttribute("data-alarma", p[1].alarma ?? "ninguna");
    });
});

test.describe("la planta y su PLC", () => {
    test("una falla de bomba avisa, se reconoce y sigue mientras no se arregle", async ({ page }) => {
        await page.goto("/investigacion/hmi/planta");
        await page.getByLabel("La bomba no parte").check();
        const alarma = page.locator(".hm-alarmas li", { hasText: "Falla de bomba" });
        await expect(alarma).toHaveAttribute("data-estado", "activa");
        await alarma.getByRole("button", { name: "Reconocer" }).click();
        await expect(alarma).toHaveAttribute("data-estado", "reconocida");
        await page.getByLabel("La bomba no parte").uncheck();
        await expect(alarma).toHaveCount(0);
    });

    test("separar los umbrales deja de prender y apagar la bomba a cada rato", async ({ page }) => {
        await page.goto("/investigacion/hmi/planta");
        await page.getByRole("button", { name: "¿Por qué la bomba se prende y apaga a cada rato?" }).click();
        await page.getByLabel("Velocidad").selectOption("20");
        const partidas = async () => Number(await page.locator(".hm-planta").getAttribute("data-partidas"));
        await expect.poll(partidas, { timeout: 15_000 }).toBeGreaterThan(15);
        await page.getByLabel(/La bomba arranca en/).fill("30");
        await page.getByLabel(/La bomba para en/).fill("45");
        await expect.poll(partidas, { timeout: 20_000 }).toBeLessThanOrEqual(2);
    });

    test("los títulos de la planta no se saltan niveles", async ({ page }) => {
        await page.goto("/investigacion/hmi/planta");
        const niveles = await page.locator("main").locator("h1, h2, h3, h4").evaluateAll((hs) => hs.map((h) => Number(h.tagName[1])));
        expect(niveles[0]).toBe(1);
        for (let i = 1; i < niveles.length; i++) expect(niveles[i] - niveles[i - 1], niveles.join(" ")).toBeLessThanOrEqual(1);
    });

    test("el retardo se escribe con coma y no pasa del máximo", async ({ page }) => {
        await page.goto("/investigacion/hmi/planta");
        await page.locator(".hm-contacto", { hasText: "Nivel alto" }).click();
        const campo = page.getByLabel(/^Retardo/), espera = page.locator(".hm-peldano").first().locator(".hm-retardo");
        await campo.click();
        await campo.pressSequentially("0,5");
        await expect(campo).toHaveValue("0,5");
        await expect(espera).toHaveText("espera 0,5 s");
        await campo.fill("25");
        await expect(espera).toHaveText("espera 10 s");
        await campo.fill("");
        await expect(espera).toHaveCount(0);
    });

    test("se cambia un contacto, el cambio queda guardado y se puede volver atrás", async ({ page }) => {
        await page.goto("/investigacion/hmi/planta");
        await expect(page.locator(".hm-peldano")).toHaveCount(2);
        await page.locator(".hm-contacto", { hasText: "Nivel alto" }).click();
        await page.getByLabel(/Normalmente cerrado/).uncheck();
        await expect(page.locator(".hm-bobina", { hasText: "Bomba" })).not.toHaveAttribute("data-pasa", "true");
        await page.reload();
        await expect(page.locator(".hm-contacto", { hasText: "Nivel alto" })).not.toHaveAttribute("data-no", "true");
        await page.getByRole("button", { name: "Volver al programa original" }).click();
        await expect(page.locator(".hm-contacto", { hasText: "Nivel alto" })).toHaveAttribute("data-no", "true");
    });

    test("un programa no puede quedar vacío ni pasar los topes", async ({ page }) => {
        await page.goto("/investigacion/hmi/planta");
        await page.locator(".hm-contacto", { hasText: "Nivel bajo" }).click();
        for (let i = 0; i < 4; i++) await page.getByRole("button", { name: "Agregar en serie" }).click();
        await expect(page.locator(".hm-aviso")).toHaveText("");
        await page.getByRole("button", { name: "Agregar en serie" }).click();
        await expect(page.locator(".hm-aviso")).toContainText("No se puede");
        await expect(page.locator(".hm-peldano").first().locator(".hm-contacto")).toHaveCount(8);
    });
});

test.describe("la línea con clave", () => {
    const CLAVE = process.env.INVESTIGACION_CLAVE_PRUEBA ?? "";
    test("sin la clave el servidor no manda el contenido ni deja copias", async ({ request }) => {
        const r = await request.get("/investigacion/senales"), t = await r.text();
        expect(r.headers()["cache-control"]).toContain("no-store");
        expect(t).toContain("Clave de acceso");
        expect(t).toContain("noindex");
        for (const x of ["se-teclado", "Labios e idioma", "Quien tome el teléfono después"]) expect(t).not.toContain(x);
    });
    test("una clave equivocada no entra", async ({ page }) => {
        await page.goto("/investigacion/senales");
        await page.getByLabel("Clave de acceso").fill("no es esta");
        await page.getByRole("button", { name: "Entrar", exact: true }).click();
        await expect(page.locator("#se-mensaje")).toHaveText(/Esa no es la clave|acceso está cerrado|Demasiados intentos/);
        await expect(page.locator(".se-teclado")).toHaveCount(0);
    });
    test("con la clave se abre, el PIN se cuenta bien y al salir se cierra", async ({ page }) => {
        test.skip(!CLAVE, "hace falta INVESTIGACION_CLAVE_PRUEBA y su SHA-256 en el servidor");
        expect(createHash("sha256").update(CLAVE).digest("hex")).toMatch(/^[a-f0-9]{64}$/);
        await page.goto("/investigacion/senales");
        await page.getByLabel("Clave de acceso").fill(` ${CLAVE.toUpperCase()} `);
        await page.getByRole("button", { name: "Entrar", exact: true }).click();
        const pin = page.locator(".se-pin");
        for (const t of ["1", "2", "3", "3"]) await pin.getByRole("button", { name: t, exact: true }).click();
        await expect(pin.getByRole("status")).toHaveText("Quedan 36 PIN posibles de 10.000");
        await expect(pin.locator("[data-marca]")).toHaveCount(3);
        const papel = page.locator(".se-papel");
        for (let i = 0; i < 2; i++) {
            await papel.scrollIntoViewIfNeeded();
            const b = (await papel.boundingBox())!;
            await page.mouse.move(b.x + 40, b.y + 40); await page.mouse.down(); await page.mouse.move(b.x + 160, b.y + 120, { steps: 12 }); await page.mouse.up();
            await page.getByRole("button", { name: "Guardar esta muestra" }).click();
        }
        await expect(page.locator(".se-escritura tbody tr")).toHaveCount(2);
        await page.getByRole("button", { name: "Cerrar el acceso" }).click();
        await page.waitForURL("**/investigacion");
        await page.goto("/investigacion/senales");
        await expect(page.locator(".se-teclado")).toHaveCount(0);
    });
});

test("el título no roza la bajada en ninguna pantalla ancha", async ({ page }) => {
    for (const width of [1024, 1366, 1920, 2560]) {
        await page.setViewportSize({ width, height: 900 }); await page.goto("/investigacion"); await page.evaluate(() => document.fonts.ready);
        // El título se ensancha con su animación de entrada: se mide cuando terminó.
        await page.locator(".inv h1").evaluate((h) => Promise.all(h.getAnimations({ subtree: true }).map((a) => a.finished)));
        const aire = await page.evaluate(() => {
            const r = document.createRange(); r.selectNodeContents(document.querySelector(".inv h1")!);
            const t = r.getBoundingClientRect(), b = document.querySelector(".inv .jg-lead")!.getBoundingClientRect();
            return b.top >= t.bottom ? 99 : b.left - t.right;
        });
        expect(aire, `a ${width} px`).toBeGreaterThanOrEqual(24);
    }
});

test("la lista: la figura acompaña a la fila señalada sin mover nada, y en el teléfono la respuesta está a la vista", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 }); await page.goto("/investigacion");
    // El nombre del tema acompaña: nunca más grande que las preguntas que agrupa.
    const letra = (que: string) => page.locator(que).first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
    expect(await letra(".ie-tema h2")).toBeLessThan(await letra(".ie-tema h3"));
    const filas = page.locator(".ie-temas a"), figura = page.locator(".ie-figura[data-ve]"), alto = () => page.evaluate(() => document.documentElement.scrollHeight), antes = await alto();
    for (const i of [2, 7, 10]) {
        await filas.nth(i).focus(); await expect(figura).toHaveCount(1); await expect(figura).toBeInViewport();
        await expect(figura.locator("> p")).toHaveText((await filas.nth(i).locator("p").textContent())!); expect(await alto()).toBe(antes);
    }
    const destino = (await filas.nth(10).getAttribute("href"))!; await figura.click(); await expect(page).toHaveURL(new RegExp(`${destino}$`));
    await page.setViewportSize({ width: 390, height: 844 }); await page.goto("/investigacion");
    await expect(page.locator(".ie-lado")).toBeHidden(); const p = filas.first().locator("p"); expect((await p.boundingBox())!.height).toBeGreaterThan(20);
});
