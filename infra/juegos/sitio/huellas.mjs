/**
 * Pone la huella del contenido en el nombre de los archivos pesados (motor.wasm → motor.0123456789abcdef.wasm) y
 * corrige los archivos que los nombran. Así el navegador los guarda un año sin preguntar y, al publicar una versión
 * nueva, el nombre cambia solo.
 *
 *   node huellas.mjs <carpeta del sitio>
 */
import { createHash } from "node:crypto";
import { readFile, writeFile, rename } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** Los archivos del sitio que llevan huella y dónde se nombra cada uno (entre comillas dobles). */
export const SITIO = [
    { archivo: "openttd/openttd.js", en: ["openttd/juego.mjs"] },
    { archivo: "openttd/openttd.wasm", en: ["openttd/index.html", "openttd/juego.mjs"] },
    { archivo: "openttd/openttd.data", en: ["openttd/juego.mjs"] },
    { archivo: "freedoom/motor.js", en: ["freedoom/juego.mjs"] },
    { archivo: "freedoom/motor.wasm", en: ["freedoom/index.html", "freedoom/juego.mjs"] },
    { archivo: "freedoom/freedoom1.wad.gz", en: ["freedoom/wads.json"] },
    { archivo: "freedoom/freedoom2.wad.gz", en: ["freedoom/wads.json"] },
];

export function nombreConHuella(nombre, huella) {
    const punto = nombre.indexOf(".");
    return `${nombre.slice(0, punto)}.${huella}${nombre.slice(punto)}`;
}

/** Devuelve { ruta vieja: ruta nueva }. Falla sin tocar nada más si un archivo que debía nombrar a otro no lo hace. */
export async function ponerHuellas(raiz, lista) {
    const nombres = {};
    for (const { archivo, en } of lista) {
        const viejo = basename(archivo);
        const huella = createHash("sha256").update(await readFile(join(raiz, archivo))).digest("hex").slice(0, 16);
        const nuevo = nombreConHuella(viejo, huella);
        const textos = [];
        for (const ruta of en) {
            const texto = await readFile(join(raiz, ruta), "utf8");
            if (!texto.includes(`"${viejo}"`)) throw new Error(`${ruta} no nombra "${viejo}"`);
            textos.push([ruta, texto.replaceAll(`"${viejo}"`, `"${nuevo}"`)]);
        }
        for (const [ruta, texto] of textos) await writeFile(join(raiz, ruta), texto);
        const destino = join(dirname(archivo), nuevo);
        await rename(join(raiz, archivo), join(raiz, destino));
        nombres[archivo] = destino;
    }
    return nombres;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const raiz = process.argv[2];
    if (!raiz) throw new Error("uso: node huellas.mjs <carpeta del sitio>");
    for (const [viejo, nuevo] of Object.entries(await ponerHuellas(raiz, SITIO))) console.log(`  ${viejo} → ${basename(nuevo)}`);
}
