import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

/** Calculadora de notas en la página. */
const grande = (page: Page) => page.locator(".md-grande"), leido = (page: Page) => page.evaluate(() => navigator.clipboard.readText());
const sinDesborde = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test("la migración registra las dos como públicas, sin pisar las que ya existan", () => {
    const sql = readFileSync("prisma/migrations/20261223210000_herramientas_notas_censurar/migration.sql", "utf8");
    for (const [s, n] of [["notas", 52], ["censurar-imagen", 53]]) expect(sql).toMatch(new RegExp(`'${s}', '[^']+', '[^']+', '${s}', '\\w+', true, true, ${n},`)); expect(sql).toContain('ON CONFLICT ("slug") DO NOTHING');
});

test("una prueba: la nota, la barra, la exigencia y la tabla para copiar o bajar", async ({ page, context, baseURL }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: baseURL }); await page.goto("/herramientas/notas");
    await expect(grande(page)).toHaveText("4,8"); await expect(page.locator(".md-cifra")).toContainText("El 4,0 se alcanza con 18 puntos");
    await page.getByLabel("Tu puntaje", { exact: true }).fill("17"); await expect(grande(page)).toHaveText("3,8"); await expect(grande(page)).toHaveAttribute("data-roja", "true"); await expect(page.locator(".md-cifra")).toContainText("Te faltó 1 punto para el 4,0.");
    await page.getByRole("slider", { name: "Mover tu puntaje" }).fill("30"); await expect(grande(page)).toHaveText("7,0"); await expect(page.getByLabel("Tu puntaje", { exact: true })).toHaveValue("30");
    await page.getByRole("button", { name: "50 %" }).click(); await page.getByLabel("Tu puntaje", { exact: true }).fill("15"); await expect(grande(page)).toHaveText("4,0");
    await page.getByRole("button", { name: "Copiar tabla" }).click(); await expect.poll(() => leido(page)).toContain("Puntaje\tNota\n0\t1,0\n"); expect((await leido(page)).split("\n")).toHaveLength(32);
    const baja = page.waitForEvent("download"); await page.getByRole("button", { name: "Bajar para Excel" }).click(); const d = await baja; expect(d.suggestedFilename()).toBe("escala-de-notas-30-puntos-50.csv"); expect(readFileSync(await d.path(), "utf8")).toContain("\n15;4,0\n");
    await page.getByText("Cambiar la escala", { exact: true }).click(); await page.getByRole("button", { name: "Medios" }).click(); await expect(page.locator(".nt-tabla li")).toHaveCount(61);
    await page.getByLabel("Puntaje máximo").fill(""); await expect(page.getByText("Escribe el puntaje máximo de la prueba.")).toBeVisible();
});

test("el ramo: lo que falta para el 4,0, lo que se escribe queda guardado y 55 es un 5,5", async ({ page }) => {
    await page.goto("/herramientas/notas"); await page.getByRole("button", { name: "Promedio del ramo" }).click(); await expect(grande(page)).toHaveText("1,6"); await expect(page.locator(".md-cifra")).toContainText("En el 30 % que falta.");
    await page.getByRole("button", { name: "3,9 (se corta)" }).click(); await expect(grande(page)).toHaveText("1,8"); await page.getByRole("button", { name: "4,0 (se aproxima)" }).click();
    await page.getByLabel(/^Quiero terminar con un/).fill("65"); await expect(grande(page)).toHaveText("No alcanza"); await page.getByLabel(/^Quiero terminar con un/).fill("5"); await expect(grande(page)).toHaveText("5,0");
    const examen = page.getByLabel("Nota de Examen"); await examen.click(); await page.keyboard.type("55"); await expect(examen).toHaveValue("5,5"); await expect(page.locator(".md-cifra")).toContainText("Tu promedio final"); await expect(grande(page)).toHaveText("5,1");
    await page.reload(); await page.getByRole("button", { name: "Promedio del ramo" }).click(); await expect(page.getByLabel("Nota de Examen")).toHaveValue("5,5");
    await page.getByLabel("Cuánto vale Examen, en %").fill("60"); await expect(page.getByText("Las ponderaciones suman 130 %: tienen que llegar a 100 %.")).toBeVisible();
    await page.getByText("Todas valen lo mismo").click(); await expect(grande(page)).toHaveText("5,2"); await page.getByRole("button", { name: "Empezar de cero" }).click(); await expect(page.getByLabel("Nombre de la evaluación 1")).toBeFocused();
    await page.getByRole("button", { name: "Agregar evaluación" }).click(); await expect(page.getByLabel("Nombre de la evaluación 3")).toBeFocused();
});

test("cabe en un reloj, un teléfono y un televisor, también insertada en otro sitio", async ({ page }) => {
    for (const [width, height] of [[240, 320], [320, 640], [1920, 1080]] as const) { await page.setViewportSize({ width, height }); for (const ruta of ["/herramientas/notas", "/insertar/notas"]) { await page.goto(ruta); expect(await sinDesborde(page), `${ruta} a ${width}`).toBeLessThanOrEqual(0); await page.getByRole("button", { name: "Promedio del ramo" }).click(); expect(await sinDesborde(page), `${ruta} ramo a ${width}`).toBeLessThanOrEqual(0); } }
});
