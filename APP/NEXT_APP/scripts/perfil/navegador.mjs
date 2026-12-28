/**
 * Perfil del sitio en el navegador, como en un teléfono modesto (procesador cuatro veces más lento).
 *
 *   node scripts/perfil/navegador.mjs <carpeta de salida> [ruta ruta …]
 *
 * Por página: cuánto trabaja el hilo principal, cuánto JavaScript baja y cuánto de eso no se usa, y su gráfico de llama.
 * Después entra y sale varias veces de las mismas páginas sin recargar y mira si la memoria, los nodos o los oyentes
 * crecen: lo que sigue subiendo después de recoger la basura es una fuga.
 * Variables: BASE (http://localhost:3000), VUELTAS (6), SOLO=fugas para saltarse los perfiles, PARES="/juegos>/juegos/pool,…".
 */
import { mkdirSync, writeFileSync } from "node:fs"; import { join } from "node:path"; import { chromium } from "playwright"; import { deCpu, propios, svg } from "./llama.mjs";

const [salida, ...pedidas] = process.argv.slice(2);
if (!salida) { console.error("uso: node scripts/perfil/navegador.mjs <carpeta> [rutas…]"); process.exit(1) }
const BASE = process.env.BASE ?? "http://localhost:3000", VUELTAS = Number(process.env.VUELTAS ?? 6);
const RUTAS = pedidas.length ? pedidas : ["/", "/blog", "/herramientas/rut", "/juegos/pool", "/juegos/rayuela", "/ia/oido", "/indice-web-chilena"];
mkdirSync(salida, { recursive: true });
const nav = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--use-angle=swiftshader-webgl"] }), limpio = (r) => r.replace(/\W+/g, "-").replace(/^-|-$/g, "") || "portada";
const metricas = async (c) => Object.fromEntries((await c.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));

const paginas = {};
async function pagina(ruta) {
    const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: "block" }), p = await ctx.newPage(), c = await ctx.newCDPSession(p);
    await c.send("Performance.enable"); await c.send("Profiler.enable"); await c.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await c.send("Profiler.setSamplingInterval", { interval: 500 });
    let js = 0; c.on("Network.loadingFinished", () => {}); await c.send("Network.enable"); const guiones = new Set();
    c.on("Network.responseReceived", (e) => { if (e.type === "Script") guiones.add(e.requestId) }); c.on("Network.loadingFinished", (e) => { if (guiones.has(e.requestId)) js += e.encodedDataLength });
    await c.send("Profiler.startPreciseCoverage", { callCount: false, detailed: true }); await c.send("Profiler.start");
    await p.goto(BASE + ruta, { waitUntil: "load" }); await p.waitForTimeout(3500);
    const { profile } = await c.send("Profiler.stop"), m = await metricas(c), { result } = await c.send("Profiler.takePreciseCoverage");
    let total = 0, usado = 0;
    for (const g of result) { if (!g.url.includes("/_next/")) continue; const largo = Math.max(...g.functions.flatMap((f) => f.ranges.map((r) => r.endOffset))), marca = new Uint8Array(largo); for (const f of g.functions) for (const r of f.ranges) marca.fill(r.count ? 1 : 0, r.startOffset, r.endOffset); total += largo; usado += marca.reduce((a, b) => a + b, 0) }
    const raiz = deCpu(profile); writeFileSync(join(salida, `llama-${limpio(ruta)}.svg`), svg(raiz, `${ruta}: hilo principal en los primeros segundos`, (v) => `${(v / 1000).toFixed(0)} ms`));
    const nodos = await p.evaluate(() => document.querySelectorAll("*").length);
    paginas[ruta] = { tareasMs: Math.round(m.TaskDuration * 1000), jsMs: Math.round(m.ScriptDuration * 1000), estiloMs: Math.round((m.LayoutDuration + m.RecalcStyleDuration) * 1000), jsKB: Math.round(js / 1024), sinUsar: `${Math.round(100 * (1 - usado / (total || 1)))} %`, montonMB: +(m.JSHeapUsedSize / 1048576).toFixed(1), nodos, propios: propios(raiz, 12) };
    await ctx.close();
}
if (process.env.SOLO !== "fugas") for (let i = 0; i < RUTAS.length; i += 2) await Promise.all(RUTAS.slice(i, i + 2).map(pagina));

async function cuantos(c, clase) {
    const { result: proto } = await c.send("Runtime.evaluate", { expression: `globalThis.${clase}?.prototype` }); if (!proto.objectId) return 0;
    const { objects } = await c.send("Runtime.queryObjects", { prototypeObjectId: proto.objectId }), { result } = await c.send("Runtime.callFunctionOn", { objectId: objects.objectId, functionDeclaration: "function () { return this.length }", returnByValue: true });
    await c.send("Runtime.releaseObject", { objectId: objects.objectId }); return result.value;
}
/** Ida y vuelta sin recargar entre el índice de una sección y una de sus páginas. */
async function vueltas(desde, hacia) {
    const ctx = await nav.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: "block" }), p = await ctx.newPage(), c = await ctx.newCDPSession(p), filas = []; let lienzos = 0;
    await c.send("Performance.enable"); await c.send("HeapProfiler.enable"); await p.goto(BASE + desde, { waitUntil: "load" }); await p.waitForTimeout(800);
    for (let i = 0; i <= VUELTAS; i++) {
        if (i) { await p.locator(`main a:is([href="${hacia}"], [href^="${hacia}#"]):visible`).first().click({ timeout: 6000 }); await p.waitForURL((u) => u.pathname === hacia); await p.waitForTimeout(900);
            if (/^\/juegos\//.test(hacia)) lienzos = Math.max(lienzos, await p.locator("main canvas").first().waitFor({ timeout: 5000 }).then(() => p.waitForTimeout(700)).then(() => p.locator("main canvas").count()).catch(() => 0));
            await p.goBack(); await p.waitForURL((u) => u.pathname === desde); await p.waitForTimeout(400) }
        await c.send("HeapProfiler.collectGarbage"); await c.send("HeapProfiler.collectGarbage"); const m = await metricas(c), vivos = {};
        // Lo que la memoria de JavaScript no cuenta: contextos gráficos, de audio y trabajadores que nadie soltó.
        for (const k of ["WebGL2RenderingContext", "AudioContext", "Worker"]) vivos[k] = await cuantos(c, k);
        filas.push({ vuelta: i, montonMB: +(m.JSHeapUsedSize / 1048576).toFixed(2), nodos: m.Nodes, oyentes: m.JSEventListeners, lienzos, ...vivos });
    }
    await ctx.close(); return filas;
}
const PARES = (process.env.PARES ?? "/herramientas>/herramientas/rut,/juegos>/juegos/pool,/juegos>/juegos/rayuela,/ia>/ia/oido").split(",").map((x) => x.split(">")), fugas = {};
await Promise.all(PARES.map(async ([a, b]) => { fugas[b] = await vueltas(a, b).catch((e) => [{ vuelta: 0, error: e.message.split("\n")[0] }]) }));
await nav.close();

writeFileSync(join(salida, process.env.SOLO === "fugas" ? "fugas.json" : "navegador.json"), JSON.stringify({ fecha: new Date().toISOString(), paginas, fugas }, null, 1));
console.table(Object.fromEntries(Object.entries(paginas).map(([k, { propios: _, ...v }]) => [k, v])));
for (const [k, v] of Object.entries(paginas)) console.log(k, v.propios.slice(0, 5).map((x) => `${x.funcion} ${x.porciento}%`).join(" | "));
for (const [k, v] of Object.entries(fugas)) { console.log(`ida y vuelta a ${k}`); console.table(v) }
