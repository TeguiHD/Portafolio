/**
 * Baja el tiempo mundial del GFS (42 MB en 210 tramos) y deja en MUNDO_DIR un archivo que la web lee de a un punto y las capas para pintar el mapa.
 * Corre una vez y termina.
 *
 *   Empaquetar:  node_modules/.bin/esbuild scripts/mundo/tiempo.mts --bundle --platform=node --format=esm --target=node22 --outfile=tiempo-mundo.mjs
 *   Correr:      MUNDO_DIR=/ruta/de/la/carpeta node tiempo-mundo.mjs
 *
 * Conviene una vuelta por hora: si no hay corrida nueva, que son cuatro al día, no baja nada.
 */
import { mkdir, open, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import ciudades from "../../src/modules/mapa/datos/ciudades.json" with { type: "json" };
import { pedirA, type Pedir } from "../../src/modules/mapa/servidor/red";
import { ARCHIVO, bajaMundo, CABECERA, cabeceraDe, HOST, leeCabecera, type Mundo } from "../../src/modules/mapa/planeta/tiempo";
import { armaCapa, resumenDe, type Ciudad } from "../../src/modules/mapa/planeta/tiempo-arma";
import { archivoCapa, DE_TIEMPO, HORAS, RESUMEN, versionDe } from "../../src/modules/mapa/planeta/tiempo-capas";

const carpeta = process.env.MUNDO_DIR;
if (!carpeta) {
    console.error("Falta MUNDO_DIR: la carpeta donde se escribe el pronóstico.");
    process.exit(2);
}
let [bajados, pedidos] = [0, 0];
const afuera = pedirA(new Set([HOST]));
/** La nube de la NOAA corta alguna conexión de vez en cuando: tres intentos por tramo. */
const pedir: Pedir = async (url, o) => {
    for (let i = 0; ; i++) {
        try {
            pedidos++;
            const r = await afuera(url, o);
            if (r.estado >= 500 && i < 2) throw new Error(`respuesta ${r.estado}`);
            bajados += r.cuerpo.length;
            return r;
        } catch (e) {
            if (i === 2) throw e;
            await new Promise((s) => setTimeout(s, 1500 * (i + 1)));
        }
    }
};
async function previa() {
    const f = await open(join(carpeta!, ARCHIVO)).catch(() => null);
    if (!f) return null;
    try {
        const b = new Uint8Array(CABECERA);
        return (await f.read(b, 0, CABECERA, 0)).bytesRead === CABECERA ? leeCabecera(b) : null;
    } finally {
        await f.close();
    }
}

const CARPETA = /^tiempo-(20\d{8})$/;
/** Las capas van a su carpeta y al final se nombra esa carpeta: quien está mirando la corrida anterior la sigue teniendo hasta la próxima. */
async function capas(m: Mundo) {
    const v = versionDe(m.corrida), destino = join(carpeta!, `tiempo-${v}`);
    await mkdir(destino, { recursive: true });
    let pesan = 0;
    for (const k of DE_TIEMPO) for (let h = 0; h < HORAS; h++) {
        const b = gzipSync(armaCapa(m, k, h), { level: 9 });
        pesan += b.length;
        await writeFile(join(destino, archivoCapa(k, h)), b, { mode: 0o644 });
    }
    const paises = ciudades.paises as Record<string, string>;
    const resumen = resumenDe(m, (ciudades.lugares as [string, string, number, number, number][]).map(([n, iso, la, lo]): Ciudad => [n, paises[iso] ?? "", la, lo]));
    const suelto = join(carpeta!, `.${RESUMEN}.${process.pid}`);
    await writeFile(suelto, JSON.stringify(resumen), { mode: 0o644 });
    await rename(suelto, join(carpeta!, RESUMEN));
    const viejas = (await readdir(carpeta!)).filter((n) => CARPETA.test(n)).sort().slice(0, -2);
    for (const n of viejas) await rm(join(carpeta!, n), { recursive: true, force: true });
    return pesan;
}

/** Si las capas de esa corrida ya quedaron hechas: falta cuando la vuelta se cortó a la mitad o el archivo es de antes de que existieran. */
const tieneCapas = (corrida: number) => readFile(join(carpeta, RESUMEN), "utf8").then((x) => (JSON.parse(x) as { v?: unknown }).v === versionDe(corrida)).catch(() => false);

const inicio = Date.now();
await mkdir(carpeta, { recursive: true });
const provisorio = join(carpeta, `.${ARCHIVO}.${process.pid}`);
try {
    const anterior = await previa(), m = await bajaMundo(pedir, anterior);
    if (!m && anterior && !(await tieneCapas(anterior.corrida))) {
        const pesan = await capas({ ...anterior, datos: new Uint8Array(await readFile(join(carpeta, ARCHIVO))).subarray(CABECERA) });
        console.log(`sin corrida nueva; capas de la que había, ${(pesan / 1e6).toFixed(1)} MB, ${((Date.now() - inicio) / 1000).toFixed(0)} s, memoria pico ${Math.round(process.resourceUsage().maxRSS / 1024)} MB.`);
    } else if (!m) console.log(`sin corrida nueva; ${pedidos} pedidos.`);
    else {
        const f = await open(provisorio, "w", 0o644);
        try {
            await f.writeFile(cabeceraDe(m));
            await f.writeFile(m.datos);
            await f.sync();
        } finally {
            await f.close();
        }
        const pesan = await capas(m);
        await rename(provisorio, join(carpeta, ARCHIVO));
        console.log(`corrida ${new Date(m.corrida).toISOString().slice(0, 13)}, ${pedidos} pedidos, ${(bajados / 1e6).toFixed(1)} MB, capas ${(pesan / 1e6).toFixed(1)} MB, ${((Date.now() - inicio) / 1000).toFixed(0)} s, memoria pico ${Math.round(process.resourceUsage().maxRSS / 1024)} MB.`);
    }
} catch (e) {
    await rm(provisorio, { force: true });
    console.error(`no se pudo: ${e instanceof Error ? e.message : String(e)}. Queda el anterior.`);
    process.exit(1);
}
