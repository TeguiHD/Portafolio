import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

/**
 * «Oído» usado de verdad: con un micrófono de mentira que hace sonar el timbre y la alarma de ejemplo, y con un audio elegido
 * del equipo. El modelo corre en el navegador de la prueba.
 */
test.use({ serviceWorkers: "block", actionTimeout: 15_000 });
test.setTimeout(150_000);

/** El micrófono toca la grabación una y otra vez. Cuenta cuántas veces lo abrieron y cuántas pistas siguen vivas. */
const conMicrofono = (page: Page, archivo: string) => page.addInitScript((url) => {
    const w = window as unknown as { pistas: MediaStreamTrack[] }; w.pistas = [];
    navigator.mediaDevices.getUserMedia = async () => {
        const ctx = new AudioContext(), dest = ctx.createMediaStreamDestination(), f = ctx.createBufferSource(); await ctx.resume();
        f.buffer = await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer()); f.loop = true; f.connect(dest); f.start(); w.pistas.push(...dest.stream.getTracks()); return dest.stream;
    };
}, archivo);
const vivas = (page: Page) => page.evaluate(() => (window as unknown as { pistas: MediaStreamTrack[] }).pistas.filter((t) => t.readyState === "live").length);
const modo = (page: Page, n: string) => page.getByRole("radio", { name: n, exact: true });

test("con el micrófono avisa, se pausa, sigue y al terminar lo suelta; lo anotado queda", async ({ page }) => {
    await conMicrofono(page, "/ia/oido-timbre.mp3"); await page.goto("/ia/oido");
    await page.getByRole("combobox", { name: /^Por cuánto tiempo/ }).selectOption("30"); await page.getByRole("button", { name: "Escuchar con el micrófono" }).click();
    await expect(page.locator(".oi-aviso")).toContainText(/Escuchando hasta las \d\d:\d\d|Timbre/, { timeout: 90_000 });
    await expect(page.locator(".oi-aviso[data-hay] .oi-que")).toHaveText("Timbre", { timeout: 30_000 }); await expect(page).toHaveTitle(/^Timbre: /);
    await page.getByRole("button", { name: "Pausar 10 minutos" }).click(); await page.getByRole("button", { name: "Listo, ya lo vi" }).click();
    await expect(page.locator(".oi-calma")).toHaveText(/^En pausa hasta las \d\d:\d\d\.$/); expect(await vivas(page)).toBe(0); await expect(page).not.toHaveTitle(/^Timbre: /);
    await page.getByRole("button", { name: "Seguir escuchando" }).click(); await expect(page.getByRole("button", { name: "Pausar 10 minutos" })).toBeVisible({ timeout: 20_000 }); expect(await vivas(page)).toBe(1);
    await page.getByRole("button", { name: "Dejar de escuchar" }).click(); await expect(page.getByRole("button", { name: "Escuchar con el micrófono" })).toBeEnabled(); expect(await vivas(page)).toBe(0);
    await page.reload(); await expect(page.locator(".oi-registro .oi-historia li").first()).toContainText("Timbre"); await expect(page.getByRole("combobox", { name: /^Por cuánto tiempo/ })).toHaveValue("30");
    const baja = page.waitForEvent("download"); await page.getByRole("button", { name: "Bajar como planilla" }).click(); expect(readFileSync((await (await baja).path())!, "utf8")).toMatch(/Fecha;Hora;Sonido;Segundos\r\n.*;Timbre;/);
    await page.getByRole("button", { name: "Borrar", exact: true }).click(); await page.getByRole("button", { name: "Sí, borrar todo" }).click(); await expect(page.locator(".oi-registro")).toContainText("Todavía nada.");
});

test("lo que solo se anota no interrumpe", async ({ page }) => {
    await conMicrofono(page, "/ia/oido-timbre.mp3"); await page.goto("/ia/oido");
    await page.getByText("Elegir sonido por sonido").click(); await page.getByRole("radiogroup", { name: "Timbre", exact: true }).getByRole("radio", { name: "Anota" }).check();
    await expect(modo(page, "A mi medida")).toBeChecked(); await page.getByRole("button", { name: "Escuchar con el micrófono" }).click();
    await expect(page.locator(".oi-registro .oi-historia li").first()).toContainText("Timbre", { timeout: 90_000 }); await expect(page.locator(".oi-aviso[data-hay]")).toHaveCount(0);
});

test("fuera del horario espera con el micrófono apagado", async ({ page }) => {
    await conMicrofono(page, "/ia/oido-timbre.mp3"); await page.goto("/ia/oido"); await page.getByRole("combobox", { name: /^Por cuánto tiempo/ }).selectOption("horario");
    const h = (m: number) => { const d = new Date(Date.now() + m * 60_000); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; }, desde = h(120);
    await page.getByLabel("Desde las").fill(desde); await page.getByLabel("Hasta las").fill(h(180)); await page.getByRole("button", { name: "Escuchar con el micrófono" }).click();
    await expect(page.locator(".oi-calma")).toContainText(`a las ${desde}`, { timeout: 90_000 }); expect(await vivas(page)).toBe(0);
    await page.getByRole("button", { name: "Dejar de escuchar" }).click(); await expect(page.locator(".oi-calma")).not.toContainText(desde);
});

test("los modos cambian lo que avisa y se recuerdan", async ({ page }) => {
    await page.goto("/ia/oido"); await expect(modo(page, "Casa")).toBeChecked(); await expect(page.locator(".oi-resumen")).toContainText("timbre");
    await modo(page, "Calle").check(); await expect(page.locator(".oi-resumen dd").first()).toHaveText("nada"); await expect(page.locator(".oi-resumen dd").last()).toContainText("avión");
    await page.reload(); await expect(modo(page, "Calle")).toBeChecked();
});

test("revisa un audio del equipo, y cambiar el modo no lo vuelve a escuchar", async ({ page }) => {
    await page.goto("/ia/oido"); await modo(page, "Revisar un audio").check(); await page.locator('.oi-soltar input[type="file"]').setInputFiles("public/ia/oido-timbre.mp3");
    const r = page.locator(".oi-hallado"); await expect(r).toBeVisible({ timeout: 90_000 }); await expect(r.locator(".oi-historia li").first()).toContainText("Timbre");
    const baja = page.waitForEvent("download"); await r.getByRole("button", { name: "Bajar como planilla" }).click(); const d = await baja; expect(d.suggestedFilename()).toBe("oido-timbre-sonidos.csv"); expect(readFileSync((await d.path())!, "utf8")).toContain("Timbre");
    await modo(page, "Calle").check(); await expect(r).toContainText("Nada de lo elegido"); await modo(page, "Casa").check(); await expect(r.locator(".oi-historia li").first()).toContainText("Timbre");
});

test("un archivo que no es audio se avisa", async ({ page }) => {
    await page.goto("/ia/oido"); await modo(page, "Revisar un audio").check(); await page.locator('.oi-soltar input[type="file"]').setInputFiles({ name: "nota.mp3", mimeType: "audio/mpeg", buffer: Buffer.from("no soy un audio") });
    await expect(page.locator(".ia-error")).toContainText("No se pudo leer ese archivo", { timeout: 20_000 });
});

for (const ancho of [360, 1366]) test(`no se desborda a ${ancho} píxeles, con la lista de sonidos abierta`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 800 }); await page.goto("/ia/oido"); await page.getByText("Elegir sonido por sonido").click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await modo(page, "Revisar un audio").check(); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

/** Una noche guardada: de 23:00 a 07:00 con doce minutos sin escuchar, y otra jornada tres días antes. */
const conNoche = (page: Page) => page.addInitScript(() => {
    if (localStorage.getItem("oido-registro")) return;
    const en = (dias: number, h: number, m = 0) => { const d = new Date(); d.setDate(d.getDate() + dias); d.setHours(h, m, 0, 0); return d.getTime(); }, s = (clave: string, t: number, dura = 2) => ({ id: `${t}-${clave}`, clave, t, dura });
    const l = [s("timbre", en(-4, 10, 30)), ...[1, 2, 3].map((m) => s("perro", en(0, 0, m * 9))), s("perro", en(0, 5, 40)), s("auto", en(0, 2, 5), 14), s("ronquido", en(0, 3, 0), 1500), s("sirena", en(0, 4, 15), 22)];
    localStorage.setItem("oido-registro", JSON.stringify(l.sort((a, b) => b.t - a.t)));
    localStorage.setItem("oido-ratos", JSON.stringify([{ de: en(-4, 10), a: en(-4, 12) }, { de: en(-1, 23), a: en(0, 2, 30) }, { de: en(0, 2, 42), a: en(0, 7) }]));
});

test("la noche se ve en una línea: cuánto escuchó, dónde se cortó, y tocar un sonido deja solo ese en la lista", async ({ page }) => {
    await conNoche(page); await page.goto("/ia/oido"); const b = page.locator(".oi-registro");
    await expect(b.getByRole("combobox", { name: "Cuándo" }).locator("option:checked")).toHaveText("Anoche, de 23:00 a 07:00"); await expect(b).toContainText("Escuchó 7 h 48 min. Dejó de escuchar una vez, 12 min en total.");
    await expect(b.locator(".oi-pistas button")).toHaveText(["Perro que ladra 4 veces", "Auto, micro o camión una vez", "Ronquidos una vez", "Sirena una vez"]); await expect(b.locator(".oi-historia li")).toHaveCount(7);
    // La fila entera es el botón: se toca sobre la línea, no sobre el nombre.
    const fila = b.locator(".oi-pistas li").first(); await fila.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" })); const caja = (await fila.boundingBox())!; await page.mouse.click(caja.x + caja.width - 12, caja.y + caja.height / 2);
    await expect(fila.getByRole("button")).toHaveAttribute("aria-pressed", "true"); await expect(b.getByRole("list", { name: "Solo perro que ladra" }).getByRole("listitem")).toHaveCount(4);
    await page.keyboard.press("Enter"); await expect(b.locator(".oi-historia li")).toHaveCount(7);
    // El ronquido de 25 minutos se ve más ancho que un ladrido, y el corte cae donde corresponde (2:30 de 23:00 a 7:00).
    const ancho = (n: number) => b.locator(".oi-pistas li").nth(n).locator("i").first().evaluate((e) => e.getBoundingClientRect().width); expect(await ancho(2)).toBeGreaterThan(2 * await ancho(1));
    const corte = await fila.locator("s").evaluate((e) => { const r = e.getBoundingClientRect(), p = e.parentElement!.getBoundingClientRect(); return (r.left - p.left) / p.width; }); expect(corte).toBeCloseTo(3.5 / 8, 1);
    await b.getByRole("combobox", { name: "Cuándo" }).selectOption({ index: 1 }); await expect(b.locator(".oi-historia li")).toHaveCount(1); await expect(b.locator(".oi-historia")).toContainText("Timbre");
});

for (const ancho of [320, 360, 768, 1366]) test(`la línea de tiempo cabe a ${ancho} píxeles`, async ({ page }) => {
    await conNoche(page); await page.setViewportSize({ width: ancho, height: 800 }); await page.goto("/ia/oido"); await expect(page.locator(".oi-linea")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    // La página recorta lo que sobra, así que además se mira pieza por pieza que nada se salga del caso.
    expect(await page.locator(".oi-caso").evaluate((c) => { const d = c.getBoundingClientRect().right; return [...c.querySelectorAll("select, button, li, p, i")].filter((e) => e.getClientRects().length && e.getBoundingClientRect().right > d + 0.5).map((e) => e.className || e.tagName); })).toEqual([]);
    // Las horas de abajo no se pisan ni se salen.
    const h = await page.locator(".oi-horas span").evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(), p = e.parentElement!.getBoundingClientRect(); return [r.left - p.left, r.right - p.left, p.width]; }));
    expect(h.length).toBeGreaterThan(2); h.forEach(([de, a, w], i) => { expect(de).toBeGreaterThanOrEqual(-0.5); expect(a).toBeLessThanOrEqual(w! + 1); if (i) expect(de).toBeGreaterThan(h[i - 1]![1]!); });
});

test("escuchar deja anotado el rato, y se alarga al terminar", async ({ page }) => {
    await conMicrofono(page, "/ia/oido-timbre.mp3"); await page.goto("/ia/oido"); await page.getByRole("button", { name: "Escuchar con el micrófono" }).click();
    await expect(page.locator(".oi-registro .oi-historia li").first()).toContainText("Timbre", { timeout: 90_000 }); await page.waitForTimeout(3000); await page.getByRole("button", { name: "Dejar de escuchar" }).click();
    const r = await page.evaluate(() => JSON.parse(localStorage.getItem("oido-ratos")!) as { de: number; a: number }[]); expect(r).toHaveLength(1); expect(r[0]!.a - r[0]!.de).toBeGreaterThan(3000);
    await expect(page.locator(".oi-registro")).toContainText(/Escuchó \d+ s\./);
});

test("aprende un sonido propio, lo reconoce al escuchar y se puede borrar", async ({ page }) => {
    await conMicrofono(page, "/ia/oido-timbre.mp3"); await page.goto("/ia/oido"); const p = page.getByRole("group", { name: "Un sonido tuyo" });
    await p.getByRole("button", { name: "Enseñarle un sonido" }).click(); await expect(p.getByRole("button", { name: "Grabar" })).toBeDisabled();
    await p.getByRole("textbox", { name: "Cómo se llama" }).fill("Campana del patio"); await p.getByRole("button", { name: "Grabar" }).click();
    await expect(p.getByText(/^Listo: avisará cuando suene Campana del patio\./)).toBeVisible({ timeout: 110_000 }); expect(await vivas(page)).toBe(0);
    const fila = p.getByRole("radiogroup", { name: "Campana del patio" }); await expect(fila.getByRole("radio", { name: "Avisa" })).toBeChecked(); await fila.getByRole("radio", { name: "Anota" }).check();
    await page.getByRole("button", { name: "Escuchar con el micrófono" }).click(); await expect(page.locator(".oi-registro .oi-pistas")).toContainText("Campana del patio", { timeout: 60_000 }); await expect(fila.getByRole("button", { name: "Borrar" })).toBeDisabled();
    await page.getByRole("button", { name: "Dejar de escuchar" }).click(); await page.reload(); await expect(fila.getByRole("radio", { name: "Anota" })).toBeChecked();
    // Lo guardado son números, no audio; y lo anotado conserva el nombre aunque se borre.
    expect(await page.evaluate(() => localStorage.getItem("oido-propios")!.length)).toBeLessThan(5000);
    await fila.getByRole("button", { name: "Borrar" }).click(); await expect(fila).toHaveCount(0); await page.reload(); await expect(page.locator(".oi-registro .oi-pistas")).toContainText("Campana del patio");
});

test("si no se oyó nada al enseñarle, lo dice y suelta el micrófono", async ({ page }) => {
    await page.addInitScript(() => { const w = window as unknown as { pistas: MediaStreamTrack[] }; w.pistas = []; navigator.mediaDevices.getUserMedia = async () => { const ctx = new AudioContext(), d = ctx.createMediaStreamDestination(), c = ctx.createConstantSource(); c.offset.value = 0; c.connect(d); c.start(); await ctx.resume(); w.pistas.push(...d.stream.getTracks()); return d.stream; }; });
    await page.goto("/ia/oido"); const p = page.getByRole("group", { name: "Un sonido tuyo" }); await p.getByRole("button", { name: "Enseñarle un sonido" }).click(); await p.getByRole("textbox").fill("Nada"); await page.keyboard.press("Enter");
    await p.getByRole("button", { name: "Ya sonó" }).click({ timeout: 90_000 }); await expect(p.locator(".ia-error")).toContainText("Casi no se oyó nada"); expect(await vivas(page)).toBe(0); await expect(p.getByRole("textbox")).toHaveValue("Nada");
    await p.getByRole("button", { name: "Cancelar" }).click(); await expect(p.getByRole("button", { name: "Enseñarle un sonido" })).toBeEnabled();
});

for (const ancho of [320, 768]) test(`un sonido propio de nombre largo cabe a ${ancho} píxeles`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("oido-propios", JSON.stringify([{ clave: "propio-a", nombre: "Portóneléctricodelestacionamien", que: "avisar", m: btoa("\x81".repeat(447)) }])));
    await page.setViewportSize({ width: ancho, height: 800 }); await page.goto("/ia/oido"); await expect(page.getByRole("button", { name: /^Borrar Portón/ })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
