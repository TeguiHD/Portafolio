/**
 * Baja los focos de calor de todo el mundo (12 MB), los resume y deja en MUNDO_DIR lo que sirve la web. Corre una vez y termina.
 *
 *   Empaquetar:  node_modules/.bin/esbuild scripts/mundo/focos.mts --bundle --platform=node --format=esm --target=node22 --outfile=focos-mundo.mjs
 *   Correr:      MUNDO_DIR=/ruta/de/la/carpeta node focos-mundo.mjs
 *
 * Empaquetado no necesita nada más que Node. Conviene una vuelta por hora: la NASA tarda más que eso en publicar cada pasada. La web lo lee
 * si tiene la misma MUNDO_DIR; escribe en un archivo aparte y lo cambia de nombre al final, así que nunca se lee uno a medias.
 */
import { mkdir, open, readdir, readFile, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { archivoDe, empaca, INDICE, leeIndice, VERSION, type Indice } from "../../src/modules/mapa/planeta/paquete";
import { ARCHIVO as PAISES } from "../../src/modules/mapa/pais/focos-paises";
import { escribeGuardado, leeGuardado, recolecta } from "../../src/modules/mapa/planeta/recolecta";
import { pedirA, type Pedir } from "../../src/modules/mapa/servidor/red";

const carpeta = process.env.MUNDO_DIR;
if (!carpeta) {
    console.error("Falta MUNDO_DIR: la carpeta donde se escriben los focos.");
    process.exit(2);
}
const GUARDADO = "guardado.gz";

let [bajados, pedidos] = [0, 0];
const afuera = pedirA(new Set(["firms.modaps.eosdis.nasa.gov", "noaa-nesdis-n20-pds.s3.amazonaws.com", "noaa-nesdis-n21-pds.s3.amazonaws.com"]));
const pedir: Pedir = async (url, o) => {
    pedidos++;
    const r = await afuera(url, { ...o, seguido: true });
    bajados += r.cuerpo.length;
    return r;
};

async function escribe(nombre: string, b: Uint8Array | string) {
    const provisorio = join(carpeta!, `.${nombre}.${process.pid}`);
    const f = await open(provisorio, "w", 0o644);
    try {
        await f.writeFile(b);
        await f.sync();
    } finally {
        await f.close();
    }
    await rename(provisorio, join(carpeta!, nombre));
}

const inicio = Date.now();
await mkdir(carpeta, { recursive: true });
const anterior = await readFile(join(carpeta, INDICE), "utf8").then(leeIndice).catch(() => null);
try {
    const x = await recolecta(pedir, leeGuardado(await readFile(join(carpeta, GUARDADO)).catch(() => null)));
    const indice: Indice = { v: Math.floor(Date.now() / 1000).toString(36), previa: anterior?.v ?? null, ...x.indice };
    const paquete = empaca(x.resumen);
    // Primero el paquete y al final el índice que lo nombra.
    await escribe(archivoDe(indice.v), paquete);
    await escribe(GUARDADO, escribeGuardado(x.guardado));
    await escribe(PAISES, JSON.stringify(x.paises));
    await escribe(INDICE, JSON.stringify(indice));
    // La versión anterior se queda: quien abrió el mapa hace un rato todavía la pide.
    for (const n of await readdir(carpeta)) {
        const v = /^focos-(.+)\.bin$/.exec(n)?.[1];
        if ((v && VERSION.test(v) && v !== indice.v && v !== indice.previa) || /^\.(focos|guardado).*\.\d+$/.test(n)) await rm(join(carpeta, n), { force: true });
    }
    for (const f of x.fallas) console.warn(`aviso: ${f}`);
    const u = process.cpuUsage();
    console.log(
        `${indice.total} focos en ${indice.horas} h, según ${indice.fuente}; el más nuevo es de hace ${indice.hecho - indice.hasta} min. ` +
            `Bajados ${(bajados / 1e6).toFixed(1)} MB en ${pedidos} pedidos; escritos ${(paquete.length / 1e6).toFixed(2)} MB. ` +
            `${((Date.now() - inicio) / 1000).toFixed(1)} s, procesador ${((u.user + u.system) / 1e6).toFixed(1)} s, memoria pico ${Math.round(process.resourceUsage().maxRSS / 1024)} MB.`,
    );
} catch (e) {
    // Lo anterior queda como estaba: la web mira su hora y dice que está atrasado.
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
}
// La conexión que quedó abierta para reutilizarse no debe dejar el proceso esperando.
process.exit();
