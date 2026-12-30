#!/usr/bin/env node
/**
 * Lo que se revisa en el sitio publicado después de cada despliegue. Cada revisión está aquí porque algo falló una vez (/fallas) y las
 * pruebas de antes de publicar no podían verlo: pasaba entre el servidor y quien visita.
 *
 *   node scripts/revisar-produccion.mjs                      todo; termina con error si algo no calza
 *   node scripts/revisar-produccion.mjs --solo=correo,archivos   paginas, programas, archivos, correo, fechas o lapiz
 *   BASE=https://… node scripts/revisar-produccion.mjs       otra dirección
 */
import { createHash } from "node:crypto";
import { resolveCaa, resolveTxt } from "node:dns/promises";
import { readFile, readdir, stat } from "node:fs/promises";
import { join, resolve } from "node:path";

const BASE = (process.env.BASE ?? "https://devnico.cl").replace(/\/$/, ""), RAIZ = resolve(import.meta.dirname, "..");
const cabeceras = { "user-agent": "revision-portafolio/1.0" };
const pide = async (ruta, segundos = 30) => fetch(ruta.startsWith("http") ? ruta : BASE + ruta, { headers: cabeceras, signal: AbortSignal.timeout(segundos * 1000) });
/** El servidor deja pedir unas diez páginas por segundo a cada visitante; lo que pasa de ahí recibe 429. Aquí se pide mucho más seguido,
 *  y una página recién publicada, que aún no tiene copia en el borde, lo muestra. Se espera y se repite: solo es falla si sigue. */
async function conPausa(ruta) { for (let i = 0; ; i++) { const x = await pide(ruta); if (x.status !== 429 || i === 4) return x; await x.body?.cancel(); await new Promise((r) => setTimeout(r, 2500 * (i + 1))); } }
/** De a `n` a la vez. */
async function porTandas(lista, n, f) { const cola = [...lista.entries()], salida = []; await Promise.all(Array.from({ length: n }, async () => { for (let x; (x = cola.shift());) salida[x[0]] = await f(x[1]); })); return salida; }
async function archivos(dir, sirve) {
    const hay = await readdir(join(RAIZ, dir), { recursive: true, withFileTypes: true });
    return hay.filter((e) => e.isFile() && sirve(e.name)).map((e) => join(e.parentPath, e.name));
}

/** «hola» escrito con trazos gruesos (PNG de 320 × 128). */
const HOLA = "iVBORw0KGgoAAAANSUhEUgAAAUAAAACAAQAAAABSdI0HAAABv0lEQVR42u3YS27DIBAA0Iks1d35CEi5iHszuEmv4mVuUY6QpReuXeYDMZgWpKSpVBHJkUUezPjDL7BVfqDBBp8F9aH8IwsXdYB9Fs5DWrx298HrIdByarDBBhtskCDoOjjDUAcnONVBgDj2d/DFwZELznoHL+/bZwSdkyQlWYYrdNtVp5BvkSTL0JVrO6aQZxZJluEEoI6QW3InKkCMM6kYbobnMEmW4IpxEti7A8+s5EAQa0ECB1eqOSvKgSBl9BbD0cXBrA2cATy08Go45Rt0rRGkZLXACUabQmxMYfqYwyjQdHg9WbhQDkogXr+JIQUiiDkEqDB8BPGOWFd/phoDwxVrXfOQT3qGC9C9zMNeehBBuqEx9L/bXqohmn+C+JxnDzt63lk4+TcHD+7E90J8jKuH1ClMFhqCwNA+FfIo4L4R8rs93QcNlRkJPT6gxX+V4x8+6+r38fFdoboXVvfr6pGiOPZ4WBzNQsTS+HiDhRHXw+IY7mFxVgiwNM8EWJq5AizNhQGWZtcAC/M17TR5uykrAN5pHlYAOyhrCoaHNQXthnlL7JdUfXaVwvtrvVv3yP46Xfe0/yka/F34BWBUdd8UxFdCAAAAAElFTkSuQmCC";

const REVISIONES = {
    /** Todas las direcciones del mapa del sitio y las ventanas del modo escritorio, que no salen en él. */
    async paginas() {
        const mapa = await (await pide("/sitemap.xml")).text(), registro = await readFile(join(RAIZ, "src/lib/tool-registry.ts"), "utf8");
        const todas = [...new Set([...[...mapa.matchAll(/<loc>([^<]+)/g)].map((m) => m[1].replace(/^https?:\/\/[^/]+/, "") || "/"), ...[...registro.matchAll(/slug: "([^"]+)"/g)].map((m) => `/escritorio/app/${m[1]}`)])];
        const mira = async (r) => { try { const x = await conPausa(r); await x.arrayBuffer(); return x.status === 200 ? null : `${x.status} ${r}`; } catch (e) { return `${e.name} ${r}`; } };
        let malas = (await porTandas(todas, 3, mira)).filter(Boolean);
        // Lo que quedó en 429 lo provocó el apuro de esta misma revisión: se mira otra vez, de a una y con calma. Si fueran muchas, es una falla.
        const lentas = malas.filter((m) => m.startsWith("429 "));
        if (lentas.length && lentas.length <= 10) { await new Promise((r) => setTimeout(r, 15_000)); malas = [...malas.filter((m) => !lentas.includes(m)), ...(await porTandas(lentas.map((m) => m.slice(4)), 1, mira)).filter(Boolean)]; }
        return { dice: `${todas.length} direcciones`, malas };
    },
    /** Los programas sueltos de /ia, tal como los pide la página: lo que entrega Cloudflare tiene que ser lo que se publicó. */
    async programas() {
        const textos = await Promise.all((await archivos("src", (n) => /\.tsx?$/.test(n))).map((f) => readFile(f, "utf8")));
        const rutas = [...new Set(textos.flatMap((t) => [...t.matchAll(/"(\/ia\/[a-z0-9-]+(?:\.worker)?\.m?js\?v=[0-9a-f]+)"/g)].map((m) => m[1])))];
        const huella = (b) => createHash("sha256").update(b).digest("hex");
        const malas = (await porTandas(rutas, 3, async (r) => { const [mio, suyo] = [await readFile(join(RAIZ, "public", r.split("?")[0])), Buffer.from(await (await pide(r)).arrayBuffer())]; return huella(mio) === huella(suyo) ? null : `no es el publicado: ${r}`; })).filter(Boolean);
        return { dice: `${rutas.length} programas de IA`, malas };
    },
    /** Los archivos de más de 60 MB, completos y sin pasar por la copia de Cloudflare: así recorren el mismo camino que la primera visita. */
    async archivos() {
        const grandes = []; for (const f of await archivos("public/ia", (n) => /\.(onnx|bin|wasm)$/.test(n))) { const { size } = await stat(f); if (size > 60e6) grandes.push([f, size]); }
        const malas = [];
        for (const [f, size] of grandes) {
            const ruta = f.slice(join(RAIZ, "public").length); let n = 0;
            try { const x = await pide(`${ruta}?revision=${Date.now()}`, 240); for await (const t of x.body) n += t.length; if (x.status !== 200) malas.push(`${x.status} ${ruta}`); else if (n !== size) malas.push(`llegaron ${n} de ${size} bytes: ${ruta}`); }
            catch (e) { malas.push(`se cortó a los ${n} de ${size} bytes (${e.name}): ${ruta}`); }
        }
        return { dice: `${grandes.length} archivos de más de 60 MB`, malas: grandes.length ? malas : ["no encontré los archivos grandes para comparar"] };
    },
    /** Los registros que impiden escribir correos a nombre del dominio y sacar certificados en cualquier parte. */
    async correo() {
        const dominio = new URL(BASE).hostname, txt = async (n) => (await resolveTxt(n).catch(() => [])).map((p) => p.join("")), malas = [];
        const dmarc = (await txt(`_dmarc.${dominio}`)).find((t) => t.startsWith("v=DMARC1")) ?? "", spf = (await txt(dominio)).find((t) => t.startsWith("v=spf1")) ?? "";
        if (!/\bp=(quarantine|reject)\b/.test(dmarc)) malas.push(`DMARC no protege: «${dmarc || "sin registro"}»`);
        if (!/[~-]all\b/.test(spf)) malas.push(`SPF no cierra la lista: «${spf || "sin registro"}»`);
        if (!(await resolveCaa(dominio).catch(() => [])).some((c) => c.issue)) malas.push("no hay registro CAA");
        return { dice: "DMARC, SPF y CAA", malas };
    },
    /** Las fechas del mapa. Sin su índice la página las esconde sin quejarse, y así estuvo publicada un día entero. */
    async fechas() {
        const i = await (await pide("/api/mapa/bitacora/indice.json")).json().catch(() => null), malas = []; if (!i) return { dice: "fechas del mapa", malas: ["no hay bitácora: el mapa no ofrece fechas"] };
        const fichas = Object.entries(i.indicadores).filter(([, f]) => f.trozos.length), viejos = fichas.filter(([, f]) => Date.now() - Date.parse(f.hasta) > 4 * 86_400_000);
        if (viejos.length) malas.push(`sin datos hace más de cuatro días: ${viejos.map(([k, f]) => `${k} (${f.hasta})`).join(", ")}`);
        for (const [k, f] of fichas) { const t = f.trozos.at(-1), x = await conPausa(`/api/mapa/bitacora/${t.archivo}?v=${t.v}`), b = Buffer.from(await x.arrayBuffer()); if (x.status !== 200 || b.length !== t.octetos || b.readUInt16BE(0) !== 0x1f8b) malas.push(`${k}: ${x.status}, ${b.length} de ${t.octetos} bytes`); }
        return { dice: `fechas del mapa: ${fichas.length} indicadores`, malas };
    },
    /** Los datos de /planeta: el índice, un lugar, lo del último año, el mapa y un archivo completo. Sin ellos la página abre igual, vacía. */
    async planeta() {
        const i = await (await pide("/api/planeta/indice.json")).json().catch(() => null); if (!i?.base) return { dice: "datos de /planeta", malas: ["no hay índice: la página no muestra nada"] };
        const malas = [];
        for (const [u, v, magia] of [["lugar/30-27.gz", i.base, 0x1f8b], ["reciente/30-27.gz", i.reciente, 0x1f8b], ["mapa/lluvia-decadas.gz", i.base, 0x1f8b], ["completo/agua.zip", i.base, 0x504b]]) {
            const x = await conPausa(`/api/planeta/${u}?v=${v}`), b = Buffer.from(await x.arrayBuffer());
            if (x.status !== 200 || b.length < 300 || b.readUInt16BE(0) !== magia) malas.push(`${u}: ${x.status}, ${b.length} bytes`); else if (!/immutable/.test(x.headers.get("cache-control") ?? "")) malas.push(`${u}: no se guarda (${x.headers.get("cache-control")})`);
        }
        return { dice: `datos de /planeta hasta ${i.series.temperatura.hasta}`, malas };
    },
    /** Una lectura de verdad en /ia/lapiz, que es lo único de /ia que depende de un modelo ajeno y de una cuota diaria. */
    async lapiz() {
        const r = await fetch(`${BASE}/api/ia/leer`, { method: "POST", headers: { ...cabeceras, origin: new URL(BASE).origin, "content-type": "image/png" }, body: Buffer.from(HOLA, "base64"), signal: AbortSignal.timeout(40_000) });
        const d = await r.json().catch(() => ({}));
        return { dice: "Lápiz lee «hola»", malas: /^hola$/i.test(d.texto ?? "") ? [] : [`${r.status} ${d.error ?? `leyó «${d.texto ?? ""}»`}`] };
    },
};

const pedidas = process.argv.find((a) => a.startsWith("--solo="))?.slice(7).split(",") ?? Object.keys(REVISIONES);
const raras = pedidas.filter((p) => !(p in REVISIONES)); if (raras.length) { console.error(`No conozco: ${raras.join(", ")}`); process.exit(2); }
let fallas = 0;
for (const p of pedidas) {
    const t = Date.now(); let r; try { r = await REVISIONES[p](); } catch (e) { r = { dice: p, malas: [`no se pudo revisar: ${e.message}`] }; }
    fallas += r.malas.length; console.log(`${r.malas.length ? "MAL " : "bien"}  ${r.dice} (${Math.round((Date.now() - t) / 1000)} s)`); for (const m of r.malas) console.log(`      ${m}`);
}
process.exit(fallas ? 1 : 0);
