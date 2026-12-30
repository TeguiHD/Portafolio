import { expect, test, type Page } from "@playwright/test";

const RUTA = "/investigacion/teclado";
function errores(page: Page) { const mal: string[] = []; page.on("pageerror", (e) => mal.push(e.message)); page.on("console", (m) => { if (m.type() === "error" && !/favicon|analytics|cloudflareinsights/.test(m.text() + m.location().url)) mal.push(m.text()); }); return mal; }
/** Un micrófono de mentira donde cada tecla que se marca suena distinto. */
const conMicro = (page: Page, suena = true) => page.addInitScript((suena) => {
    navigator.mediaDevices.getUserMedia = async (c) => {
        (window as unknown as { pedido: unknown }).pedido = c; const ctx = new AudioContext(), sale = ctx.createMediaStreamDestination(); await ctx.resume(); const piso = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), y = piso.getChannelData(0); for (let i = 0; i < y.length; i++) y[i] = (Math.random() - 0.5) * 0.002;
        const f = ctx.createBufferSource(); f.buffer = piso; f.loop = true; f.connect(sale); f.start();
        if (suena) document.addEventListener("keydown", (e) => {
            const k = e.key.length === 1 ? e.key.toLowerCase().charCodeAt(0) % 41 : e.key.length + 30, b = ctx.createBuffer(1, ctx.sampleRate * 0.1, ctx.sampleRate), x = b.getChannelData(0), g = 0.15 + Math.random() * 0.1;
            for (let i = 0; i < x.length; i++) { const t = i / ctx.sampleRate; x[i] = g * Math.exp(-t / 0.03) * (Math.sin(2 * Math.PI * (1300 + k * 190) * t) + 0.6 * Math.sin(2 * Math.PI * (2900 + ((k * 7) % 41) * 160) * t)); }
            const s = ctx.createBufferSource(); s.buffer = b; s.connect(sale); s.start();
        }, true);
        return sale.stream;
    };
}, suena);

/** Con el ritmo desparejo de una persona: a ritmo de metrónomo no hay cómo saber qué golpe es de qué tecla. */
const escribe = async (page: Page, texto: string) => { for (const [i, c] of [...texto].entries()) { await page.keyboard.type(c); await page.waitForTimeout(40 + ((i * 7919) % 83)); } };

test("el caso grabado se lee sin apretar nada, y cambia con el ruido y con lo que ya sabe", async ({ page }) => {
    const mal = errores(page); await page.goto(RUTA); const caso = page.locator(".td").first();
    await expect(caso.locator(".td-fila")).toHaveCount(2); await expect(caso.locator("[data-falta]")).toHaveCount(0); const acierto = async () => Number(/(\d+)\s%/.exec(await caso.locator(".td-acierto").innerText())![1]);
    const base = await acierto(), malas = await caso.locator("[data-mal]").count(); expect(malas).toBeGreaterThan(5);
    await caso.getByLabel("1.000").check(); expect(await acierto()).toBeGreaterThan(base); await caso.getByLabel("300", { exact: true }).check(); await caso.getByLabel("Tan fuerte como las teclas").check(); expect(await acierto()).toBeLessThan(base); expect(mal).toEqual([]);
});
test("al escuchar, las teclas aparecen a medida que suenan, y al pausar se detiene", async ({ page }) => {
    await page.goto(RUTA); const caso = page.locator(".td").first(); await caso.getByRole("button", { name: "Escuchar" }).click(); await expect(caso.getByRole("button", { name: "Pausar" })).toBeVisible();
    await expect.poll(() => caso.locator("[data-falta]").count()).toBeGreaterThan(20); const antes = await caso.locator("[data-falta]").count(); await expect.poll(() => caso.locator("[data-falta]").count()).toBeLessThan(antes);
    await caso.getByRole("button", { name: "Pausar" }).click(); await expect(caso.getByRole("button", { name: "Escuchar" })).toBeVisible();
});
/** El piso y el volumen del micrófono de prueba son al azar: en cuatro corridas dio 69, 75, 75 y 78 %. Sin aprender nada quedaría cerca de 19 %. */
test("aprende un teclado de verdad y adivina lo que se escribe después", async ({ page }) => {
    test.setTimeout(110_000); const mal = errores(page); await conMicro(page); await page.goto(RUTA); const mio = page.locator(".td").nth(1); await mio.getByRole("button", { name: "Usar el micrófono" }).click();
    const copia = await mio.locator(".td-copia").innerText(), listo = mio.getByRole("button", { name: "Ya lo copié" }); await expect(listo).toBeDisabled(); await expect(mio.locator("textarea")).toBeFocused();
    expect(await page.evaluate(() => (window as unknown as { pedido: { audio: object } }).pedido.audio)).toEqual({ echoCancellation: false, noiseSuppression: false, autoGainControl: false });
    await escribe(page, copia.normalize("NFD").replace(/[\u0300\u0301]/g, "").normalize("NFC")); await listo.click();
    await expect(mio.getByText("recibe solo el audio")).toBeVisible({ timeout: 30_000 }); await escribe(page, "nos vemos el sabado en la plaza con toda la familia"); await mio.getByRole("button", { name: "Adivinar" }).click();
    await expect(mio.locator(".td-acierto")).toBeVisible({ timeout: 30_000 }); const pct = async () => Number(/(\d+)\s%/.exec(await mio.locator(".td-acierto").innerText())![1]); expect(await pct()).toBeGreaterThan(50); await expect(mio.locator(".td-fila")).toHaveCount(2);
    await mio.getByRole("button", { name: "Apagar el micrófono" }).click(); await expect(mio.getByRole("button", { name: "Usar el micrófono" })).toBeVisible(); expect(mal).toEqual([]);
});
test("si las teclas no se oyen, lo dice y deja repetir", async ({ page }) => {
    test.setTimeout(80_000); await conMicro(page, false); await page.goto(RUTA); const mio = page.locator(".td").nth(1); await mio.getByRole("button", { name: "Usar el micrófono" }).click(); await expect(mio.locator("textarea")).toBeFocused();
    await page.keyboard.type("una frase cualquiera para llegar a las teclas que hacen falta, ".repeat(4), { delay: 20 }); await mio.getByRole("button", { name: "Ya lo copié" }).click();
    await expect(mio.getByRole("alert")).toContainText("No se oyen bien tus teclas", { timeout: 30_000 }); await expect(mio.locator(".td-copia")).toBeVisible();
});
test("sin permiso para el micrófono explica dónde se cambia", async ({ page }) => {
    await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("no", "NotAllowedError")); }); await page.goto(RUTA); const mio = page.locator(".td").nth(1);
    await mio.getByRole("button", { name: "Usar el micrófono" }).click(); await expect(mio.getByRole("alert")).toContainText("candado"); await expect(mio.getByRole("button", { name: "Usar el micrófono" })).toBeEnabled();
});
test("la página permite el micrófono y las demás investigaciones no", async ({ request }) => {
    const p = async (r: string) => (await request.get(r)).headers()["permissions-policy"]; expect(await p(RUTA)).toContain("microphone=(self)"); expect(await p("/investigacion/huella")).toContain("microphone=()");
});
for (const [w, h] of [[320, 640], [390, 844], [820, 1180], [1366, 768]] as const) test(`nada se sale del borde a ${w} px`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h }); await page.goto(RUTA);
    const fuera = await page.locator(".td").evaluateAll((l) => l.flatMap((c) => { const b = c.getBoundingClientRect(); return [...c.querySelectorAll("*")].filter((e) => !e.closest(".ia-oculto") && e.getBoundingClientRect().width > 0 && (e.getBoundingClientRect().right > b.right + 1 || e.getBoundingClientRect().left < b.left - 1)).map((e) => e.className || e.tagName); }));
    expect(fuera).toEqual([]); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
