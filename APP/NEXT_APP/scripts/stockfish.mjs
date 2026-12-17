#!/usr/bin/env node
/**
 * Publica Stockfish (GPL-3) en public/motores/stockfish-<versión>/: el motor liviano de un hilo de Stockfish.js tal como
 * salió en esa versión, su licencia (COPYING.txt) y el archivo con el código fuente exacto de esa versión, con sus
 * scripts de compilación (fuentes/). Servir el motor es distribuirlo: los tres van juntos y se actualizan juntos.
 *
 * Baja los archivos publicados de la versión en GitHub y comprueba cada uno contra su SHA-256 fijado aquí (no se usa el
 * paquete de npm como dependencia: trae todas las variantes del motor y pesa 205 MB).
 *
 *   node scripts/stockfish.mjs
 *
 * Al cambiar de versión: VERSION, los SHA-256 y RUTA_MOTOR / PESO_MOTOR_MB en src/modules/juegos/ajedrez/motor.ts.
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const VERSION = "19.0.2";
const MAYOR = VERSION.split(".")[0];
const PUBLICADOS = `https://github.com/nmrugg/stockfish.js/releases/download/v${VERSION}`;
const FUENTE = `https://github.com/nmrugg/stockfish.js/archive/refs/tags/v${VERSION}.tar.gz`;
const SHA256 = {
    [`stockfish-${MAYOR}-lite-single.js`]: "2ecba87750dc4dbd47085c1975610980f0cedba87ebab2e47a91f43ba5c3404c",
    [`stockfish-${MAYOR}-lite-single.wasm`]: "ee4f115bdb2d32cadf96cada104a05b5ec257d7ad6f57582190b49bc71f096de",
    [`stockfish.js-${VERSION}.tar.gz`]: "f0b23385f49b2352ea2625324736d0feaa74857dba8d7d5cfcceccb3723c8e3e",
};
const DESTINO = fileURLToPath(new URL(`../public/motores/stockfish-${VERSION}/`, import.meta.url));

async function bajar(url, nombre) {
    const r = await fetch(url, { redirect: "follow" });
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    const datos = Buffer.from(await r.arrayBuffer());
    const suma = createHash("sha256").update(datos).digest("hex");
    if (suma !== SHA256[nombre]) throw new Error(`${nombre}: SHA-256 ${suma}, se esperaba ${SHA256[nombre]}`);
    return datos;
}

await mkdir(join(DESTINO, "fuentes"), { recursive: true });
for (const nombre of [`stockfish-${MAYOR}-lite-single.js`, `stockfish-${MAYOR}-lite-single.wasm`]) {
    const datos = await bajar(`${PUBLICADOS}/${nombre}`, nombre);
    await writeFile(join(DESTINO, nombre), datos);
    console.log(nombre, `${(datos.length / 1e6).toFixed(2)} MB`);
}

const archivo = `stockfish.js-${VERSION}.tar.gz`;
const fuente = await bajar(FUENTE, archivo);
await writeFile(join(DESTINO, "fuentes", archivo), fuente);
console.log(`fuentes/${archivo}`, `${(fuente.length / 1e6).toFixed(2)} MB`);

// La licencia, tal como viene en el código fuente de la versión.
const tmp = await mkdtemp(join(tmpdir(), "stockfish-"));
try {
    execFileSync("tar", ["-xzf", join(DESTINO, "fuentes", archivo), "-C", tmp, `stockfish.js-${VERSION}/Copying.txt`]);
    await writeFile(join(DESTINO, "COPYING.txt"), await readFile(join(tmp, `stockfish.js-${VERSION}`, "Copying.txt")));
    console.log("COPYING.txt");
} finally {
    await rm(tmp, { recursive: true, force: true });
}
