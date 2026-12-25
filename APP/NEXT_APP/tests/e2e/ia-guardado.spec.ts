import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";

/** Separar por persona, guardar en el equipo, seguir en otro caso y usar un caso sin internet: los recorridos completos, con los modelos reales. */
const fixture = (n: string) => fileURLToPath(new URL(`../fixtures/${n}`, import.meta.url));
const errores = (page: Page) => { const e: string[] = []; page.on("pageerror", (x) => e.push(x.message)); page.on("console", (m) => { if (m.type() === "error" && /Content Security Policy/i.test(m.text())) e.push(m.text()); }); return e; };
const sinDesborde = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

test("Voz: separa por persona, se guarda, se busca, se vuelve a abrir igual y sigue en Limpia", async ({ page }) => {
    test.setTimeout(300_000);
    // Lo único que sale son las medidas del sitio, y sin nada de lo que la persona dijo, escribió o guardó.
    const mal = errores(page), envios: string[] = [];
    page.on("request", (r) => { if (r.method() !== "GET" && (!/\/api\/(analytics|vitals)$/.test(r.url()) || /camila|rosa|f[aá]bula|camino|voz-dos/i.test(r.postData() ?? ""))) envios.push(`${r.method()} ${r.url()} ${r.postData() ?? ""}`); });
    await page.goto("/ia/voz");
    await page.locator('input[type="file"]').setInputFiles(fixture("voz-dos-personas.ogg"));
    await expect(page.locator(".ia-resultado")).toBeVisible({ timeout: 200_000 });
    await page.getByRole("button", { name: "Separar por persona" }).click();
    await expect(page.getByRole("heading", { name: "Quiénes hablan" })).toBeVisible({ timeout: 90_000 });
    await expect(page.locator(".vo-personas li")).toHaveCount(2);
    expect(await page.locator(".vo-turnos > li").count()).toBeGreaterThanOrEqual(3);
    await page.getByLabel("Nombre de la persona 1").fill("Camila");
    await expect(page.locator(".vo-turnos select").first().locator("option").first()).toHaveText("Camila");
    // El subtítulo lleva el nombre de quien habla.
    const [srt] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Bajar subtítulos (.srt)" }).click()]);
    expect(readFileSync(await srt.path(), "utf8")).toContain("Camila");
    const turnos = await page.locator(".vo-turnos").innerText();

    await page.getByRole("button", { name: "Guardar en este equipo" }).click();
    await expect(page.getByRole("button", { name: "Guardado en este equipo" })).toBeDisabled();
    // Un cambio después de guardar se guarda sobre lo mismo, no repite la pieza.
    await page.getByLabel("Nombre de la persona 2").fill("Rosa");
    await page.getByRole("button", { name: "Guardar los cambios" }).click();
    await expect(page.getByRole("button", { name: "Guardado en este equipo" })).toBeVisible();

    await page.getByRole("link", { name: "Ver lo guardado" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lo guardado");
    await expect(page.locator(".gu-fila")).toHaveCount(1);
    await expect(page.locator(".gu-texto")).toContainText("Camila");
    await page.getByRole("searchbox", { name: "Buscar" }).fill("palabra que no esta");
    await expect(page.locator(".gu-fila")).toHaveCount(0);
    await page.getByRole("searchbox", { name: "Buscar" }).fill("camino");
    await expect(page.locator(".gu-fila")).toHaveCount(1);
    await page.getByRole("searchbox", { name: "Buscar" }).fill("");
    await page.getByLabel("Título").fill("Fábula con dos voces"); await page.getByLabel("Título").press("Enter");
    await expect(page.locator(".gu-aviso")).toContainText("Título cambiado");
    await page.reload();
    await expect(page.getByLabel("Título")).toHaveValue("Fábula con dos voces");

    // Se abre tal como estaba, sin volver a transcribir ni bajar el modelo.
    const modelos: string[] = []; page.on("request", (r) => { if (/\.onnx$/.test(r.url())) modelos.push(r.url()); });
    await page.getByRole("button", { name: "Abrir en Voz" }).click();
    await expect(page.locator(".vo-turnos")).toBeVisible();
    expect(await page.locator(".vo-turnos").innerText()).toBe(turnos.replaceAll("Persona 2", "Rosa"));
    await expect(page.getByRole("button", { name: "Guardado en este equipo" })).toBeVisible();
    expect(modelos).toEqual([]);

    await page.goto("/ia/guardado");
    await page.getByRole("button", { name: "Seguir en Limpia" }).click();
    await expect(page).toHaveURL(/\/ia\/limpia$/);
    await expect(page.getByRole("button", { name: "Seguir en Voz" })).toBeVisible({ timeout: 90_000 });
    expect(mal).toEqual([]);
    expect(envios).toEqual([]);
});

test("lo guardado: borrar se puede deshacer y «Borrar todo» pregunta antes", async ({ page }) => {
    const mal = errores(page);
    await page.setViewportSize({ width: 360, height: 760 });
    await page.goto("/ia/guardado");
    await expect(page.locator(".gu-vacio")).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    // Dos fichas puestas directo en la base que ya creó la página.
    await page.evaluate(async () => {
        const base = await new Promise<IDBDatabase>((si, no) => { const r = indexedDB.open("devnico-ia"); r.onsuccess = () => si(r.result); r.onerror = () => no(r.error); });
        const t = base.transaction(["fichas", "contenido"], "readwrite");
        [["a", "voz", "Reunión del lunes", "Hablamos de la migración ".repeat(20)], ["b", "boleta", "Boletas de noviembre", "Panadería 3.200"]].forEach(([id, caso, titulo, texto], i) => {
            t.objectStore("fichas").put({ id, caso, titulo, texto, fecha: Date.now() - i * 1000, tipo: "", nombre: "", bytes: 400, seAbre: false }); t.objectStore("contenido").put({ id });
        });
        await new Promise((si) => { t.oncomplete = si; }); base.close();
    });
    await page.reload();
    await expect(page.locator(".gu-fila")).toHaveCount(2);
    await sinDesborde(page);
    await page.getByRole("searchbox", { name: "Buscar" }).fill("migracion");
    await expect(page.locator(".gu-fila")).toHaveCount(1);
    await page.getByRole("button", { name: "Leer todo" }).click();
    await expect(page.getByRole("button", { name: "Mostrar menos" })).toBeVisible();
    await page.getByRole("searchbox", { name: "Buscar" }).fill("");
    await page.getByRole("combobox", { name: "Caso" }).selectOption("boleta");
    await expect(page.locator(".gu-fila")).toHaveCount(1);
    await page.getByRole("button", { name: "Borrar Boletas de noviembre" }).click();
    await page.getByRole("button", { name: "Deshacer" }).click();
    await page.getByRole("combobox", { name: "Caso" }).selectOption("");
    await expect(page.locator(".gu-fila")).toHaveCount(2);

    const dialogo = page.getByRole("dialog");
    await page.getByRole("button", { name: "Borrar todo" }).click();
    const caja = (await dialogo.boundingBox())!, { width, height } = page.viewportSize()!;
    expect(Math.abs(caja.x + caja.width / 2 - width / 2)).toBeLessThan(12); expect(Math.abs(caja.y + caja.height / 2 - height / 2)).toBeLessThan(12);
    await expect(dialogo.getByRole("button", { name: "Dejarlo como está" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.locator(".gu-fila")).toHaveCount(2);
    await page.getByRole("button", { name: "Borrar todo" }).click();
    await dialogo.getByRole("button", { name: "Borrar todo" }).click();
    await expect(page.locator(".gu-fila")).toHaveCount(0);
    await expect(page.locator(".gu-vacio")).toBeVisible();
    expect(mal).toEqual([]);
});

test("un caso que se dejó listo se abre y funciona sin internet, y al quitarlo se borra", async ({ page, context }) => {
    test.setTimeout(180_000);
    const mal = errores(page);
    await page.goto("/ia/limpia");
    const caja = page.getByRole("group", { name: "Usarlo sin internet" });
    await caja.getByRole("button", { name: "Dejarlo listo" }).click();
    await expect(caja).toContainText("Listo para usarse sin internet", { timeout: 90_000 });
    await page.goto("/"); // sale del caso antes de cortar la red
    await context.setOffline(true);
    await page.goto("/ia/limpia");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Limpia");
    await expect(caja).toContainText("Listo para usarse sin internet");
    await page.locator('input[type="file"]').setInputFiles(fixture("voz-esopo-161.ogg"));
    await expect(page.getByRole("button", { name: "Guardar en este equipo" })).toBeVisible({ timeout: 90_000 });
    await context.setOffline(false);
    await caja.getByRole("button", { name: "Quitarlo" }).click();
    await expect(caja.getByRole("button", { name: "Dejarlo listo" })).toBeVisible();
    expect(await page.evaluate(() => caches.has("ia-sin-internet"))).toBe(false);
    expect(mal).toEqual([]);
});

test("Lápiz no ofrece usarse sin internet: su lectura la hace un servidor", async ({ page }) => {
    await page.goto("/ia/lapiz");
    await expect(page.getByRole("group", { name: "Usarlo sin internet" })).toHaveCount(0);
});

test("la cita se copia en APA y en BibTeX", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/investigacion/veneno");
    await page.getByRole("button", { name: "Copiar en APA" }).click();
    await expect(page.locator(".inv-copiar [role=status]")).toHaveText("Cita en APA copiada");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("Lopetegui, N. (2026, 24 de diciembre).");
    await page.getByRole("button", { name: "Copiar en BibTeX" }).click();
    await expect(page.locator(".inv-copiar [role=status]")).toHaveText("Cita en BibTeX copiada");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("@online{lopetegui2026veneno,");
});
