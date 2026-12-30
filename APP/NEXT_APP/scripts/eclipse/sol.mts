/**
 * En cuántos días de comienzos de febrero se vio el Sol a la hora del eclipse, en cada lugar de /eclipse. Mira los satélites GOES-16 y GOES-19 de la
 * NOAA (sin cuenta, en AWS) a las 14:50 UTC, del 28 de enero al 15 de febrero de 2020 a 2026, y reescribe la última columna de `datos/lugares.json`.
 *
 *   node_modules/.bin/tsx scripts/eclipse/sol.mts <carpeta para lo que baja>            (~200 MB; se puede cortar y seguir)
 *   node_modules/.bin/tsx scripts/eclipse/sol.mts <carpeta> sitios.json                 (otros lugares: [[nombre, latitud, longitud], …]; solo los baja)
 *
 * Hay sol si, de los nueve cuadros de 4 km alrededor del lugar, en cinco o más no hay nube o su espesor óptico es de 3,5 o menos. Ese tope se eligió con
 * los años pares y se probó con los impares, contra fotómetros que solo miden cuando ven el Sol: `sol-comprobar.py`. La máscara de nubes sola no
 * sirve: cuenta como nublado un cielo con cirros, y en Arica daba 2 de cada 10 días cuando el Sol se vio en 8.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { porTramos } from "../../src/modules/mapa/planeta/hdf5";
import { leerLista } from "../../src/modules/mapa/planeta/focos";

const [carpeta, otros] = process.argv.slice(2); if (!carpeta) { console.error("Falta la carpeta."); process.exit(2); }
const DATOS = new URL("../../src/modules/eclipse/datos/lugares.json", import.meta.url), TOPE = 3.5, ESCALA = 0.0024416300002485514, SIN_DATO = 65530, TROZO = 226, LADO = 5424;
type Fila = [nombre: string, grupo: number, la: number, lo: number, sol: number | null];
const filas = JSON.parse(readFileSync(DATOS, "utf8")) as Fila[], puntos: [string, number, number][] = otros ? JSON.parse(readFileSync(otros, "utf8")) : filas.map((f) => [f[0], f[2], f[3]]);

/** Centro de un cuadro de 2 km en latitud y longitud, con la fórmula del manual del producto (PUG, volumen 3, 5.1.2.8.1). */
function centro(fila: number, columna: number): [number, number] | null {
    const H = 42_164_160, A = 6_378_137, R2 = (A / 6_356_752.31414) ** 2, x = columna * 5.6e-5 - 0.151844, y = 0.151844 - fila * 5.6e-5, cx = Math.cos(x), cy = Math.cos(y), sx = Math.sin(x), sy = Math.sin(y);
    const a = sx * sx + cx * cx * (cy * cy + R2 * sy * sy), b = -2 * H * cx * cy, q = b * b - 4 * a * (H * H - A * A); if (q < 0) return null;
    const r = (-b - Math.sqrt(q)) / (2 * a), X = r * cx * cy, Y = -r * sx, Z = r * cx * sy; return [(Math.atan((R2 * Z) / Math.hypot(H - X, Y)) * 180) / Math.PI, -75 - (Math.atan(Y / (H - X)) * 180) / Math.PI];
}
/** El cuadro más cercano al lugar, o null si queda en la orilla del disco, donde el satélite mira demasiado de lado. */
function cuadro(la: number, lo: number): [number, number] | null {
    let mejor = Infinity, f0 = 0, c0 = 0; const ve = (f: number, c: number) => { const x = centro(f, c); if (!x) return; const d = Math.hypot(x[0] - la, (x[1] - lo) * Math.cos((la * Math.PI) / 180)); if (d < mejor) { mejor = d; f0 = f; c0 = c; } };
    for (let f = 0; f < LADO; f += 24) for (let c = 0; c < LADO; c += 24) ve(f, c); const f1 = f0, c1 = c0; for (let f = f1 - 26; f <= f1 + 26; f++) for (let c = c1 - 26; c <= c1 + 26; c++) ve(f, c);
    return la < -60 || mejor > 0.1 ? null : [f0 >> 1, c0 >> 1];
}
const celdas = puntos.map(([, la, lo]) => cuadro(la, lo)), vecinos = [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => [a, b] as const));
const quiero = new Set(celdas.flatMap((q) => (q ? vecinos.map(([a, b]) => `${Math.floor((q[0] + a) / TROZO)},${Math.floor((q[1] + b) / TROZO)}`) : []))), van = [...quiero].map((x) => +x.split(",")[0]! * TROZO), banda = [Math.min(...van), Math.max(...van)] as const;

const pedir = async (url: string, tramo?: readonly [number, number]) => { for (let i = 0; ; i++) try {
    const r = await fetch(url, { headers: { "User-Agent": "indicadores/1.0", ...(tramo && { Range: `bytes=${tramo[0]}-${tramo[1]}` }) }, signal: AbortSignal.timeout(30_000) }); if (r.status >= 500) throw new Error(`respuesta ${r.status}`); return { estado: r.status, cuerpo: Buffer.from(await r.arrayBuffer()) };
} catch (e) { if (i > 3) throw e; await new Promise((s) => setTimeout(s, 500 * 2 ** i)); } };
/** Los nueve cuadros de cada lugar un día: en cuántos había sol, o null si no hay dato. */
async function dia(ms: number): Promise<(number | null)[] | null> {
    const d = new Date(ms), n = Math.floor((ms - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5) + 1, raiz = `https://noaa-goes${ms < Date.UTC(2025, 3, 7, 16) ? 16 : 19}.s3.amazonaws.com/`;
    const lista = leerLista((await pedir(`${raiz}?list-type=2&prefix=ABI-L2-CODF/${d.getUTCFullYear()}/${String(n).padStart(3, "0")}/14/`)).cuerpo.toString("utf8"));
    const e = lista.flatMap((x) => { const m = /_s\d{9}(\d\d)/.exec(x.clave); return m ? [{ ...x, lejos: Math.abs(+m[1]! - 50) }] : []; }).sort((a, b) => a.lejos - b.lejos)[0]; if (!e) return null;
    const v = new Map<string, number>();
    await porTramos((url, o) => pedir(url, o.tramo), raiz + e.clave, e.octetos, [[0, Math.min(e.octetos, 32_768)]], (h) => { h.dato("COD").trozos(([f0, c0], [, ancho], w) => { for (let i = 0; i < w.length; i++) v.set(`${f0! + Math.floor(i / ancho!)},${c0! + (i % ancho!)}`, w[i]!); }, ([f, c]) => quiero.has(`${f! / TROZO},${c! / TROZO}`), banda); return 0; }, { maxBytes: 6_000_000, maxPedidos: 120, bloque: 16_384 });
    return celdas.map((q) => (q ? vecinos.filter(([a, b]) => { const x = v.get(`${q[0] + a},${q[1] + b}`)!; return x > SIN_DATO || x * ESCALA <= TOPE; }).length : null));
}

mkdirSync(carpeta, { recursive: true }); const dias: number[] = []; for (let a = 2020; a <= 2026; a++) for (let d = 0; d < 19; d++) dias.push(Date.UTC(a, 0, 28 + d, 14, 50));
const archivo = (ms: number) => join(carpeta, `${new Date(ms).toISOString().slice(0, 10)}.json`), cola = dias.filter((d) => !existsSync(archivo(d)));
await Promise.all([0, 1, 2].map(async () => { for (let d; (d = cola.shift()) !== undefined; ) { const s = await dia(d); if (!s) { console.log("sin escena", archivo(d)); continue; } writeFileSync(`${archivo(d)}.n`, JSON.stringify(s)); renameSync(`${archivo(d)}.n`, archivo(d)); } }));
const medidos = dias.filter((d) => existsSync(archivo(d))).map((d) => JSON.parse(readFileSync(archivo(d), "utf8")) as (number | null)[]); console.log(medidos.length, "días");
if (!otros) {
    filas.forEach((f, i) => { const s = medidos.map((m) => m[i]).filter((x) => x !== null && x !== undefined); f[4] = s.length < 100 ? null : Math.round((100 * s.filter((x) => x >= 5).length) / s.length) / 10; });
    writeFileSync(DATOS, `[\n${filas.map((f) => JSON.stringify(f)).join(",\n")}\n]\n`);
}
