import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

/** /ia/traduce con el modelo real: el glosario chileno, los dos sentidos, subtítulos, de vuelta y lo guardado. */
test.use({ serviceWorkers: "block", actionTimeout: 20_000 });
test.describe.configure({ mode: "serial" });

test("traduce el ejemplo, muestra lo que cambió, deshace un cambio y sigue al escribir", async ({ page }) => {
    test.setTimeout(180_000);
    const mal: string[] = [], pedidos: string[] = []; page.on("pageerror", (e) => mal.push(e.message)); page.on("console", (m) => { if (m.type() === "error" && /Content Security Policy/i.test(m.text())) mal.push(m.text()); });
    page.on("request", (r) => { if (/traduce\.worker|bergamot|traduccion-mozilla/.test(r.url())) pedidos.push(new URL(r.url()).pathname); });
    await page.goto("/ia/traduce");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Traduce");
    await page.waitForTimeout(600);
    expect(pedidos).toEqual([]); // el modelo no se baja al abrir
    await page.getByRole("button", { name: "Probar con un ejemplo" }).click();
    const sale = page.locator(".td-salida");
    await expect(page.getByRole("button", { name: "Copiar", exact: true })).toBeVisible({ timeout: 120_000 });
    await expect(sale).toContainText("40,000 pesos"); await expect(sale).toContainText(/plumber/i); await expect(sale).toContainText(/baby/i);
    await expect(sale).not.toContainText(/guagua|lucas/i);
    expect((await sale.innerText()).split("\n")).toHaveLength(3);
    await expect(page.locator(".td-cambios li")).not.toHaveCount(0);

    // Deshacer un cambio vuelve a traducir con la palabra original.
    await page.getByRole("button", { name: /^Dejarlo como estaba ?: 40 lucas/ }).click();
    await expect(sale).not.toContainText("40,000 pesos");
    await page.getByRole("button", { name: /^Volver a cambiarlo ?: 40 lucas/ }).click();
    await expect(sale).toContainText("40,000 pesos");

    // Con el modelo abierto, traduce sin apretar nada.
    await page.getByLabel("Tu texto").fill("Hay taco en la Alameda.");
    await expect(sale).toContainText(/traffic/i);

    await page.getByRole("button", { name: "Traducirlo de vuelta" }).click();
    await expect(page.locator(".td-vuelta")).toContainText(/tráfico/i, { timeout: 120_000 });
    expect(mal).toEqual([]);
});

test("del inglés al español de Chile, con unos subtítulos, y lo guardado se abre igual", async ({ page }) => {
    test.setTimeout(180_000);
    await page.goto("/ia/traduce");
    await page.locator('input[type="file"]').setInputFiles({ name: "clase.srt", mimeType: "application/x-subrip", buffer: Buffer.from("1\n00:00:01,000 --> 00:00:03,500\nWe need to stop for gas.\n\n2\n00:00:04,000 --> 00:00:06,000\nThe rent is due on Friday and the bus is late.\n") });
    // Reconoce el inglés y da vuelta el sentido.
    await expect(page.locator(".td-cab p")).toHaveText("Inglés a español");
    const sale = page.locator(".td-salida");
    await expect(page.getByRole("button", { name: "Bajar .srt" })).toBeVisible({ timeout: 120_000 });
    await expect(sale).toContainText(/bencina/i); await expect(sale).toContainText(/arriendo/i); await expect(sale).toContainText("00:00:01,000 --> 00:00:03,500");
    const [srt] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Bajar .srt" }).click()]);
    expect(srt.suggestedFilename()).toBe("clase-es.srt"); expect(readFileSync(await srt.path(), "utf8").split("\n").filter((l) => l.includes("-->"))).toHaveLength(2);
    // Aquí deshacer es inmediato: no hay que volver a traducir.
    await page.getByRole("button", { name: /^Dejarlo como estaba ?: gasolina/i }).click();
    await expect(sale).toContainText(/gasolina/i);
    const texto = await sale.innerText();

    await page.getByRole("button", { name: "Guardar en este equipo" }).click();
    await page.getByRole("link", { name: "Ver lo guardado" }).click();
    await page.getByRole("button", { name: "Abrir en Traduce" }).click();
    await expect(page.locator(".td-salida")).toContainText(/gasolina/i);
    expect(await page.locator(".td-salida").innerText()).toBe(texto);
});

test("un archivo que no es de texto se explica, y a 360 px nada se desborda", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 760 });
    await page.goto("/ia/traduce");
    await page.locator('input[type="file"]').setInputFiles({ name: "foto.txt", mimeType: "text/plain", buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 1, 2]) });
    await expect(page.locator(".ia-error")).toContainText("no es de texto");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
