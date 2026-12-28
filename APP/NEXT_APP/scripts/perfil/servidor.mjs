/**
 * Perfil del servidor ya compilado y levantado: latencias, gráfico de llama de CPU y de memoria, fugas y escrituras a disco.
 *
 *   node scripts/perfil/servidor.mjs <carpeta de salida> [ruta ruta …]
 *
 * Con el servidor de producción en :3000 (nunca `next dev`: mide otra cosa). Abre el inspector con SIGUSR1, así que no
 * hace falta levantarlo distinto. Deja en la carpeta:
 *   resumen.json, llama-cpu.svg, llama-memoria.svg y servidor.cpuprofile (se abre en las herramientas de Chrome).
 * En los gráficos, el ancho es el tiempo (o los bytes pedidos) y cada piso hacia abajo es una función llamada por la de arriba.
 * Variables: PUERTO (3000), SEGUNDOS por perfil (10), RONDAS de la prueba de fugas (6).
 */
import { execFileSync } from "node:child_process"; import { mkdirSync, readFileSync, writeFileSync } from "node:fs"; import http from "node:http"; import { join } from "node:path"; import { deCpu, deMemoria, propios, svg } from "./llama.mjs";

const [salida, ...pedidas] = process.argv.slice(2);
if (!salida) { console.error("uso: node scripts/perfil/servidor.mjs <carpeta> [rutas…]"); process.exit(1) }
const PUERTO = Number(process.env.PUERTO ?? 3000), SEGUNDOS = Number(process.env.SEGUNDOS ?? 10), RONDAS = Number(process.env.RONDAS ?? 6);
const RUTAS = pedidas.length ? pedidas : ["/", "/blog", "/herramientas/rut", "/juegos/pool", "/indice-web-chilena", "/api/health"];
mkdirSync(salida, { recursive: true });

// ── El proceso ──────────────────────────────────────────────────────────────────────────────────────────────────
const linea = execFileSync("ss", ["-ltnp"], { encoding: "utf8" }).split("\n").find((l) => l.includes(`:${PUERTO} `));
const pid = Number(linea?.match(/pid=(\d+)/)?.[1]);
if (!pid) { console.error(`no hay un servidor en :${PUERTO}`); process.exit(1) }
const disco = () => Object.fromEntries(readFileSync(`/proc/${pid}/io`, "utf8").trim().split("\n").map((l) => l.split(": ")).map(([k, v]) => [k, Number(v)]));
const residente = () => Number(readFileSync(`/proc/${pid}/status`, "utf8").match(/VmRSS:\s+(\d+)/)[1]) / 1024;
const abiertos = () => execFileSync("ls", [`/proc/${pid}/fd`], { encoding: "utf8" }).trim().split("\n").length;

// ── El inspector ────────────────────────────────────────────────────────────────────────────────────────────────
process.kill(pid, "SIGUSR1");
let destino;
for (let i = 0; i < 40 && !destino; i++) { await new Promise((r) => setTimeout(r, 100)); destino = await fetch("http://127.0.0.1:9229/json/list").then((r) => r.json()).then((l) => l[0].webSocketDebuggerUrl).catch(() => null) }
if (!destino) { console.error("el inspector no abrió"); process.exit(1) }
const ws = new WebSocket(destino), espera = new Map(); let n = 0;
await new Promise((ok, mal) => { ws.onopen = ok; ws.onerror = mal });
ws.onmessage = (e) => { const m = JSON.parse(e.data), p = espera.get(m.id); if (!p) return; espera.delete(m.id); if (m.error) p.mal(new Error(m.error.message)); else p.ok(m.result) };
const cdp = (method, params = {}) => new Promise((ok, mal) => { espera.set(++n, { ok, mal }); ws.send(JSON.stringify({ id: n, method, params })) });

// ── La carga ────────────────────────────────────────────────────────────────────────────────────────────────────
const agente = new http.Agent({ keepAlive: true, maxSockets: 64 }); let visitante = 0;
/** Un pedido como de una visita distinta (direcciones de documentación, RFC 3849): sin esto se mide el límite de tasa. */
const pedir = (path) => new Promise((ok, mal) => {
    const v = (++visitante).toString(16).padStart(8, "0"), t = performance.now();
    http.get({ host: "127.0.0.1", port: PUERTO, path, agent: agente, headers: { host: `localhost:${PUERTO}`, "user-agent": "revision-portafolio/1.0", accept: "text/html", "cf-connecting-ip": `2001:db8:${v.slice(0, 4)}:${v.slice(4)}::1` } }, (r) => {
        let bytes = 0, primero = 0; r.on("data", (d) => { primero ||= performance.now() - t; bytes += d.length }); r.on("end", () => ok({ ms: performance.now() - t, primero, bytes, estado: r.statusCode })); r.on("error", mal);
    }).on("error", mal);
});
async function carga({ rutas, total = Infinity, ms = Infinity, a = 8 }) {
    const fin = performance.now() + ms, res = []; let i = 0;
    await Promise.all(Array.from({ length: a }, async () => { while (i < total && performance.now() < fin) res.push(await pedir(rutas[i++ % rutas.length])) }));
    return res;
}
const pct = (xs, p) => { const o = [...xs].sort((x, y) => x - y); return +(o[Math.min(o.length - 1, Math.floor(o.length * p))] ?? 0).toFixed(1) };

// ── La medición ─────────────────────────────────────────────────────────────────────────────────────────────────
const resumen = { fecha: new Date().toISOString(), node: process.version, memoriaAlPartir: +residente().toFixed(0) };
await cdp("Runtime.enable"); await cdp("HeapProfiler.enable"); await cdp("Profiler.enable");
await carga({ rutas: RUTAS, total: RUTAS.length * 25 });

resumen.rutas = {};
for (const ruta of RUTAS) {
    const sola = await carga({ rutas: [ruta], total: 40, a: 1 }), t = performance.now(), junta = await carga({ rutas: [ruta], ms: 2500, a: 16 }), seg = (performance.now() - t) / 1000;
    const malas = [...sola, ...junta].filter((r) => r.estado !== 200).length;
    resumen.rutas[ruta] = { kB: +(sola[0].bytes / 1024).toFixed(0), p50: pct(sola.map((r) => r.ms), 0.5), p95: pct(sola.map((r) => r.ms), 0.95), primerByte: pct(sola.map((r) => r.primero), 0.5), porSegundo: +(junta.length / seg).toFixed(0), p95ConCarga: pct(junta.map((r) => r.ms), 0.95), ...(malas ? { malas } : {}) };
}

await cdp("Profiler.setSamplingInterval", { interval: 500 }); await cdp("Profiler.start");
const io0 = disco(), pedidosCpu = (await carga({ rutas: RUTAS, ms: SEGUNDOS * 1000 })).length;
const { profile } = await cdp("Profiler.stop"), io1 = disco();
writeFileSync(join(salida, "servidor.cpuprofile"), JSON.stringify(profile));
const cpu = deCpu(profile); writeFileSync(join(salida, "llama-cpu.svg"), svg(cpu, `CPU del servidor: ${pedidosCpu} pedidos en ${SEGUNDOS} s`, (v) => `${(v / 1000).toFixed(0)} ms`));
resumen.cpu = { pedidos: pedidosCpu, msPorPedido: +(cpu.total / 1000 / pedidosCpu).toFixed(2), propios: propios(cpu) };
resumen.disco = { escritoKB: +((io1.write_bytes - io0.write_bytes) / 1024).toFixed(0), llamadasDeEscritura: io1.syscw - io0.syscw, leidoKB: +((io1.read_bytes - io0.read_bytes) / 1024).toFixed(0), pedidos: pedidosCpu };

await cdp("HeapProfiler.startSampling", { samplingInterval: 16384, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
const pedidosMem = (await carga({ rutas: RUTAS, ms: SEGUNDOS * 500 })).length;
const mem = deMemoria((await cdp("HeapProfiler.stopSampling")).profile.head);
writeFileSync(join(salida, "llama-memoria.svg"), svg(mem, `Memoria pedida por el servidor en ${pedidosMem} pedidos`, (v) => `${(v / 1048576).toFixed(1)} MB`));
resumen.memoria = { pedidos: pedidosMem, kBPorPedido: +(mem.total / 1024 / pedidosMem).toFixed(0), propios: propios(mem, 15) };

resumen.fugas = [];
for (let i = 0; i <= RONDAS; i++) {
    if (i) await carga({ rutas: RUTAS, total: RUTAS.length * 100, a: 12 });
    await cdp("HeapProfiler.collectGarbage"); await cdp("HeapProfiler.collectGarbage");
    const u = await cdp("Runtime.getHeapUsage"); resumen.fugas.push({ pedidos: i * RUTAS.length * 100, montonMB: +(u.usedSize / 1048576).toFixed(1), bufferesMB: +((u.backingStorageSize ?? 0) / 1048576).toFixed(1), residenteMB: +residente().toFixed(0), descriptores: abiertos() });
}
const f = resumen.fugas, medio = f[Math.ceil(f.length / 2)], ultimo = f.at(-1);
/** La primera mitad es calentamiento: se mira cuánto crece la segunda, por cada mil pedidos. */
resumen.fugaKBPorMilPedidos = +(((ultimo.montonMB + ultimo.bufferesMB - medio.montonMB - medio.bufferesMB) * 1024) / ((ultimo.pedidos - medio.pedidos) / 1000)).toFixed(0);
writeFileSync(join(salida, "resumen.json"), JSON.stringify(resumen, null, 1));

console.table(resumen.rutas); console.log(`CPU: ${resumen.cpu.msPorPedido} ms por pedido`); console.table(resumen.cpu.propios.slice(0, 18));
console.log(`Memoria pedida: ${resumen.memoria.kBPorPedido} kB por pedido`); console.table(resumen.memoria.propios.slice(0, 8));
console.log("Disco:", JSON.stringify(resumen.disco)); console.table(resumen.fugas); console.log(`Crecimiento: ${resumen.fugaKBPorMilPedidos} kB por cada mil pedidos`);
ws.close(); agente.destroy();
