import { test, expect } from "@playwright/test";
import { PNG } from "pngjs";

// Con el WAD original de Freedoom, sin traducir. El audio se permite sin gesto para que la música OPL arranque
// como en la página real, donde el motor parte después del primer toque.
test.use({
    viewport: { width: 1366, height: 768 },
    launchOptions: { args: ["--autoplay-policy=no-user-gesture-required"] },
});

const KEY_ESCAPE = 0x1b;

async function pixeles(page) {
    return PNG.sync.read(await page.locator("canvas").screenshot()).data;
}

const brillo = (datos) => {
    let suma = 0;
    for (let i = 0; i < datos.length; i += 4) suma += datos[i] + datos[i + 1] + datos[i + 2];
    return suma / (datos.length / 4);
};

const distintos = (a, b) => {
    let n = 0;
    for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) n++;
    return n / (a.length / 4);
};

function registrar(page) {
    const errores = [];
    const consola = [];
    page.on("console", (m) => { consola.push(m.text()); if (m.type() === "error") errores.push(m.text()); });
    page.on("pageerror", (e) => errores.push(String(e)));
    return { errores, consola };
}

test("llega al título sin errores y una tecla enviada desde la página abre el menú", async ({ page }) => {
    const { errores } = registrar(page);
    await page.goto("/doom/prueba.html");
    await expect.poll(async () => brillo(await pixeles(page)), { timeout: 10_000 }).toBeGreaterThan(10);
    await expect.poll(() => page.evaluate(() => typeof window.Module._toque_tecla)).toBe("function");

    const antes = await pixeles(page);
    await page.evaluate((k) => window.Module._toque_tecla(k, 1), KEY_ESCAPE);
    await page.waitForTimeout(120);
    await page.evaluate((k) => window.Module._toque_tecla(k, 0), KEY_ESCAPE);
    await page.waitForTimeout(400);
    expect(distintos(antes, await pixeles(page))).toBeGreaterThan(0.02);
    expect(errores).toEqual([]);
});

test("acepta un reemplazo DEHACKED más largo que el original", async ({ page }) => {
    const { errores, consola } = registrar(page);
    await page.goto("/doom/prueba.html?deh=/doom/prueba-larga.deh");
    await expect.poll(async () => brillo(await pixeles(page)), { timeout: 10_000 }).toBeGreaterThan(10);
    expect(consola.join("\n")).not.toMatch(/longer than/i);
    expect(errores).toEqual([]);
});
