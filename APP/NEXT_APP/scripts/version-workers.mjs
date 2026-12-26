#!/usr/bin/env node
/**
 * Pone en la dirección de cada programa suelto de public/ia (Workers y módulos) la huella de su contenido: «trino.worker.js?v=1a2b3c4d».
 * Cloudflare y los navegadores los guardan una semana: sin la huella, tras un despliegue la página nueva cargaba el programa viejo.
 * Se corre después de cambiar cualquiera de ellos (tests/e2e/ia-rutas-logica.spec.ts avisa si falta).
 *   node scripts/version-workers.mjs
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const RAIZ = join(import.meta.dirname, ".."), IA = join(RAIZ, "public/ia"), PROGRAMA = /\.m?js$/;
export const huella = (nombre) => createHash("sha256").update(readFileSync(join(IA, nombre))).digest("hex").slice(0, 8);
const archivos = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? archivos(join(d, e.name)) : /\.tsx?$/.test(e.name) ? [join(d, e.name)] : []);
/** Cada mención entre comillas a un programa de public/ia; en src/proxy.ts se compara la ruta sin la huella. */
const MENCION = /(["'`])(\/ia\/|\.\/)([\w-]+(?:\.worker)?\.m?js)(\?v=[0-9a-f]*)?\1/g;
export function menciones() {
    const programas = new Set(readdirSync(IA).filter((n) => PROGRAMA.test(n)));
    // Los programas van primero: el que importa a otro cambia su propia huella al ponerle la del otro.
    return [...[...programas].map((n) => join(IA, n)), ...archivos(join(RAIZ, "src")).filter((f) => !f.endsWith("src/proxy.ts"))]
        .map((f) => ({ f, de: f.startsWith(IA) ? "./" : "/ia/", texto: readFileSync(f, "utf8") })).map((a) => ({ ...a, con: a.texto.replace(MENCION, (todo, c, base, n) => base === a.de && programas.has(n) ? `${c}${base}${n}?v=${huella(n)}${c}` : todo) }));
}
if (import.meta.main) for (let vuelta = 0; vuelta < 5; vuelta++) { const viejas = menciones().filter((m) => m.con !== m.texto); if (!viejas.length) break; for (const m of viejas) { writeFileSync(m.f, m.con); console.log(m.f.slice(RAIZ.length + 1)); } }
