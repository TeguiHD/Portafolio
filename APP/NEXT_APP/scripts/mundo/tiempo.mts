/**
 * Baja el tiempo mundial del GFS (42 MB en 210 tramos) y deja en MUNDO_DIR un solo archivo que la web lee de a un punto. Corre una vez y termina.
 *
 *   Empaquetar:  node_modules/.bin/esbuild scripts/mundo/tiempo.mts --bundle --platform=node --format=esm --target=node22 --outfile=tiempo-mundo.mjs
 *   Correr:      MUNDO_DIR=/ruta/de/la/carpeta node tiempo-mundo.mjs
 *
 * Conviene una vuelta por hora: si no hay corrida nueva, que son cuatro al día, no baja nada.
 */
import { mkdir, open, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { pedirA, type Pedir } from "../../src/modules/mapa/servidor/red";
import { ARCHIVO, bajaMundo, CABECERA, cabeceraDe, HOST, leeCabecera } from "../../src/modules/mapa/planeta/tiempo";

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

const inicio = Date.now();
await mkdir(carpeta, { recursive: true });
const provisorio = join(carpeta, `.${ARCHIVO}.${process.pid}`);
try {
    const m = await bajaMundo(pedir, await previa());
    if (!m) console.log(`sin corrida nueva; ${pedidos} pedidos.`);
    else {
        const f = await open(provisorio, "w", 0o644);
        try {
            await f.writeFile(cabeceraDe(m));
            await f.writeFile(m.datos);
            await f.sync();
        } finally {
            await f.close();
        }
        await rename(provisorio, join(carpeta, ARCHIVO));
        console.log(`corrida ${new Date(m.corrida).toISOString().slice(0, 13)}, ${pedidos} pedidos, ${(bajados / 1e6).toFixed(1)} MB, ${((Date.now() - inicio) / 1000).toFixed(0)} s, memoria pico ${Math.round(process.resourceUsage().maxRSS / 1024)} MB.`);
    }
} catch (e) {
    await rm(provisorio, { force: true });
    console.error(`no se pudo: ${e instanceof Error ? e.message : String(e)}. Queda el anterior.`);
    process.exit(1);
}
