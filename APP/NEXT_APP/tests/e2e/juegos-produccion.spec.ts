import { expect, test, type Page } from "@playwright/test";

/**
 * Los juegos de verdad, en producción y sin interceptar nada: el iframe de juegos.devnico.cl solo carga enmarcado por
 * https://devnico.cl (frame-ancestors), así que en local no hay cómo probarlo. Corre solo con PRODUCCION=1:
 *   PRODUCCION=1 PLAYWRIGHT_WEB_COMMAND=false npx playwright test tests/e2e/juegos-produccion.spec.ts
 */
test.skip(!process.env.PRODUCCION, "solo contra producción (PRODUCCION=1)");
test.use({ serviceWorkers: "block", viewport: { width: 1440, height: 900 } });
test.setTimeout(150_000);

const SITIO = "https://devnico.cl";
const ORIGEN = "https://juegos.devnico.cl";

/** El juego dentro de su iframe, ya cargado (sin su pantalla de carga), y lo que la página le delega. */
async function juegoEnMarcha(page: Page, fase?: string) {
    const marco = page.locator(`iframe[src^="${ORIGEN}/"]`);
    const juego = marco.contentFrame();
    if (fase) await juego.getByRole("button", { name: new RegExp(`^${fase}`) }).click();
    await expect(juego.locator(".marco-carga")).toBeHidden({ timeout: 120_000 });
    await expect(juego.locator("canvas").first()).toBeVisible();
    return marco.evaluate((f) => (f as HTMLIFrameElement & { featurePolicy: { allowedFeatures(): string[] } }).featurePolicy.allowedFeatures());
}

test("desde /juegos, sin recargar, OpenTTD carga en la caja con pantalla completa, mando y sonido", async ({ page }) => {
    await page.goto(`${SITIO}/juegos`, { waitUntil: "load" });
    await page.locator('a[href="/juegos/openttd"]').first().click();
    await page.waitForURL(`${SITIO}/juegos/openttd`);
    await page.locator(".jg-jugar button").click();
    expect(await juegoEnMarcha(page)).toEqual(expect.arrayContaining(["fullscreen", "gamepad", "autoplay"]));
});

test("en el modo escritorio, Freedoom carga en su ventana con pantalla completa, mando y sonido", async ({ page }) => {
    await page.goto(`${SITIO}/escritorio?abrir=juegos/freedoom`, { waitUntil: "load" });
    expect(await juegoEnMarcha(page, "Fase 1")).toEqual(expect.arrayContaining(["fullscreen", "gamepad", "autoplay"]));
});
