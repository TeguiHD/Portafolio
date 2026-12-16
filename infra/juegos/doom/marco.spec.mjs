import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

// En local se sirve la carpeta infra/juegos; publicado, dist/sitio es la raíz.
const RUTA = process.env.JUEGOS_URL ? "/freedoom/" : "/dist/freedoom/";
const KEY_UPARROW = 0xad;
const BOTONES = ["Disparar", "Usar o abrir", "Arma siguiente", "Mapa", "Menú"];

/** Elige una fase y espera a que el juego se muestre. */
async function jugar(page, fase = "Fase 1") {
    await page.goto(RUTA);
    await page.getByRole("button", { name: new RegExp(`^${fase}`) }).click();
    await expect(page.locator(".marco-carga")).toBeHidden({ timeout: 30_000 });
}

/**
 * Anota cada llamada a las funciones de entrada del motor. Emscripten reemplaza cada exportación en su primera
 * llamada, así que primero se llaman una vez (sin efecto) y recién entonces se envuelven.
 */
async function espiar(page) {
    await page.evaluate(() => {
        const M = window.Module;
        M._toque_tecla(0, 0);
        M._toque_mando(0, 0, 0, 0);
        M._toque_giro(0);
        window.__llamadas = [];
        for (const nombre of ["_toque_tecla", "_toque_mando", "_toque_giro"]) {
            const original = M[nombre];
            M[nombre] = (...args) => {
                window.__llamadas.push([nombre, ...args]);
                return original(...args);
            };
        }
    });
    return () => page.evaluate(() => window.__llamadas);
}

/** Arrastra un dedo con eventos táctiles de verdad (los de Playwright solo tocan). */
async function arrastrar(page, desde, hasta, pasos = 6) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: desde.x, y: desde.y }] });
    for (let i = 1; i <= pasos; i++) {
        const x = desde.x + ((hasta.x - desde.x) * i) / pasos;
        const y = desde.y + ((hasta.y - desde.y) * i) / pasos;
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y }] });
        await page.waitForTimeout(20);
    }
    return () => cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

test.describe("en un teléfono en horizontal", () => {
    test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });

    test("se ven la palanca y los cinco botones, y Disparar llega al motor como el disparo del joystick", async ({ page }) => {
        await jugar(page);
        for (const nombre of BOTONES) await expect(page.getByRole("button", { name: nombre, exact: true })).toBeVisible();
        await expect(page.locator(".freedoom-palanca")).toBeVisible();

        const llamadas = await espiar(page);
        await page.getByRole("button", { name: "Disparar", exact: true }).tap();
        await expect.poll(llamadas).toEqual([["_toque_mando", 1, 0, 0, 0], ["_toque_mando", 0, 0, 0, 0]]);
    });

    test("la palanca avanza y arrastrar en la mitad derecha gira", async ({ page }) => {
        await jugar(page);
        const llamadas = await espiar(page);

        const soltar = await arrastrar(page, { x: 150, y: 250 }, { x: 150, y: 190 });
        await expect.poll(llamadas).toContainEqual(["_toque_tecla", KEY_UPARROW, 1]);
        await soltar();
        await expect.poll(llamadas).toContainEqual(["_toque_tecla", KEY_UPARROW, 0]);

        await (await arrastrar(page, { x: 560, y: 200 }, { x: 620, y: 200 }))();
        const giro = (await llamadas()).filter(([n]) => n === "_toque_giro").reduce((suma, [, dx]) => suma + dx, 0);
        expect(giro).toBeGreaterThan(0);
    });

    test("se guarda una partida solo con toques y sigue ahí al volver", async ({ page }) => {
        await jugar(page);
        const tocar = async (nombre, veces = 1) => {
            for (let i = 0; i < veces; i++) {
                await page.getByRole("button", { name: nombre, exact: true }).tap();
                await page.waitForTimeout(400);
            }
        };
        const bajar = (veces) => page.evaluate(async (n) => {
            for (let i = 0; i < n; i++) {
                window.Module._toque_tecla(0xaf, 1);
                await new Promise((r) => setTimeout(r, 80));
                window.Module._toque_tecla(0xaf, 0);
                await new Promise((r) => setTimeout(r, 200));
            }
        }, veces);

        await tocar("Menú");
        await tocar("Disparar", 3); // nueva partida, episodio y dificultad
        await page.waitForTimeout(1500);
        await tocar("Menú");
        await bajar(3); // hasta «Guardar partida»
        await tocar("Disparar"); // abre «Guardar partida»
        await tocar("Disparar", 2); // la primera casilla recibe un nombre sola; el segundo toque guarda
        await expect(page.getByRole("status").filter({ hasText: "La partida quedó guardada" })).toBeVisible();

        await jugar(page);
        const partidas = await page.evaluate(() => window.Module.FS.readdir("/libsdl/doom-ws-wasm/savegames/freedoom1.wad"));
        expect(partidas).toContain("doomsav0.dsg");
    });
});

test.describe("en un computador", () => {
    test.use({ viewport: { width: 1366, height: 768 } });

    test("no hay controles táctiles", async ({ page }) => {
        await jugar(page);
        for (const nombre of BOTONES) await expect(page.getByRole("button", { name: nombre, exact: true })).toBeHidden();
        await expect(page.locator(".freedoom-palanca")).toBeHidden();
    });

    test("un mando conectado abre el menú con Start y acepta con A", async ({ page }) => {
        // Mando de mentira con la distribución estándar: la página lo lee con navigator.getGamepads().
        await page.addInitScript(() => {
            const botones = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
            window.__mando = { connected: true, mapping: "standard", axes: [0, 0, 0, 0], buttons: botones };
            navigator.getGamepads = () => [window.__mando];
        });
        await jugar(page);
        const llamadas = await espiar(page);
        const presionar = (indice, abajo) => page.evaluate(([i, a]) => {
            window.__mando.buttons[i] = { pressed: a, value: a ? 1 : 0 };
        }, [indice, abajo]);

        await page.evaluate(() => window.dispatchEvent(new Event("gamepadconnected")));
        await expect(page.getByRole("status").filter({ hasText: "Mando conectado" })).toBeVisible();
        await presionar(9, true);
        await expect.poll(llamadas).toContainEqual(["_toque_tecla", 0x1b, 1]);
        await presionar(9, false);
        await presionar(0, true);
        await expect.poll(llamadas).toContainEqual(["_toque_mando", 1, 0, 0, 0]);
        await presionar(0, false);
        await expect.poll(llamadas).toContainEqual(["_toque_mando", 0, 0, 0, 0]);
    });

    for (const [fase, wad] of [["Fase 1", "freedoom1.wad"], ["Fase 2", "freedoom2.wad"]]) {
        test(`el inicio ofrece ${fase} y arranca ${wad}`, async ({ page }) => {
            await page.goto(RUTA);
            await expect(page.getByRole("button", { name: /^Fase 1/ })).toBeVisible();
            await expect(page.getByRole("button", { name: /^Fase 2/ })).toBeVisible();
            await jugar(page, fase);
            const { argumentos, existe } = await page.evaluate((w) => ({
                argumentos: window.Module.arguments,
                existe: window.Module.FS.analyzePath(`/${w}`).exists,
            }), wad);
            expect(argumentos).toEqual(expect.arrayContaining(["-iwad", wad]));
            expect(existe).toBe(true);
        });
    }

    test("un WAD publicado comprimido se rearma en el navegador", async ({ page }) => {
        const wad = readFileSync(new URL("../dist/freedoom/freedoom1.wad", import.meta.url));
        await page.route("**/wads.json", (r) => r.fulfill({
            json: { "freedoom1.wad": { bytes: wad.length, partes: ["freedoom1.0123456789abcdef.wad.gz"] } },
        }));
        await page.route("**/freedoom1.0123456789abcdef.wad.gz", (r) => r.fulfill({
            body: gzipSync(wad, { level: 1 }), contentType: "application/gzip",
        }));
        await jugar(page, "Fase 1");
        const tamano = await page.evaluate(() => window.Module.FS.stat("/freedoom1.wad").size);
        expect(tamano).toBe(wad.length);
    });

    test("cambiar el tamaño de la ventana en plena partida mantiene la proporción, sin estirar", async ({ page }) => {
        await jugar(page);
        const medir = () => page.evaluate(() => {
            const lienzo = document.querySelector("canvas");
            const caja = lienzo.getBoundingClientRect();
            return {
                pantalla: Math.round((caja.width / caja.height) * 1000) / 1000,
                imagen: Math.round((lienzo.width / lienzo.height) * 1000) / 1000,
                cabe: caja.width <= innerWidth + 0.5 && caja.height <= innerHeight + 0.5,
            };
        });
        const cuatroTercios = { pantalla: 1.333, imagen: 1.333, cabe: true };
        await expect.poll(medir).toEqual(cuatroTercios);
        for (const [ancho, alto] of [[900, 760], [1280, 520]]) {
            await page.setViewportSize({ width: ancho, height: alto });
            await expect.poll(medir, { timeout: 5000 }).toEqual(cuatroTercios);
        }
    });
});

// Cada pestaña carga una copia de las partidas y al guardar reemplaza el almacén entero con la suya: dos abiertas a la
// vez se borrarían las partidas entre sí.
test("abierto en dos pestañas, la segunda espera a que se cierre la primera", async ({ context }) => {
    const primera = await context.newPage();
    await primera.goto(RUTA);
    await expect(primera.getByRole("button", { name: /^Fase 1/ })).toBeVisible();
    const segunda = await context.newPage();
    await segunda.goto(RUTA);
    await expect(segunda.getByRole("status").filter({ hasText: "abierto en otra pestaña" })).toBeVisible();
    await expect(segunda.getByRole("button", { name: /^Fase 1/ })).toHaveCount(0);
    await primera.close();
    await expect(segunda.getByRole("button", { name: /^Fase 1/ })).toBeVisible();
});
