/**
 * Arma los archivos del mapa hasta la calle: recorre recortes de Protomaps y los deja solo con lo que se dibuja (src/modules/mapa/adelgaza.ts).
 *
 * Si el crudo llega al nivel 15, las teselas del 14 llevan adentro las vías del 15. Las del 1 y el 2 llevan los nombres de países del 3.
 *
 *   node_modules/.bin/tsx scripts/mapa-calles.mts <salida.pmtiles> <parte: calles|casas> <niveles: 8-14> <crudo.pmtiles> [otro crudo…]
 */
import { gunzipSync, gzipSync } from "node:zlib";
import { adelgaza } from "../src/modules/mapa/adelgaza";
import type { Parte } from "../src/modules/mapa/clases";
import { idTesela } from "../src/modules/mapa/servidor/teselas";
import { conHijas, conPaises, type Hija } from "./mapa-calles/hijas";
import { Archivo, Escritura, lugarDe, type Crudo } from "./mapa-calles/pmtiles";

const [salida, parte, niveles, ...crudos] = process.argv.slice(2);
if (!salida || !/^(calles|casas)$/.test(parte ?? "") || !/^\d+-\d+$/.test(niveles ?? "") || !crudos.length) { console.error("Uso: mapa-calles.mts <salida.pmtiles> <calles|casas> <desde-hasta> <crudo.pmtiles>…"); process.exit(1); }
const [desde, hasta] = niveles!.split("-").map(Number) as [number, number], archivos = crudos.map((r) => new Archivo(r)), escribe = new Escritura(salida);
/** Las entradas de todos los archivos en un solo orden. Donde dos traen la misma tesela, vale la del primero: salen de la misma copia del planeta. */
function* todas(): Generator<[Archivo, Crudo]> {
    const g = archivos.map((a) => ({ a, i: a.entradas(desde, hasta) })), u = g.map((x) => x.i.next());
    for (let hecho = -1; ;) {
        let k = -1;
        u.forEach((x, i) => { if (!x.done && (k < 0 || x.value.id < (u[k]!.value as Crudo).id)) k = i; });
        if (k < 0) return;
        const e = u[k]!.value as Crudo; u[k] = g[k]!.i.next();
        const salta = Math.max(0, hecho + 1 - e.id);
        if (salta >= e.repite) continue;
        yield [g[k]!.a, { ...e, id: e.id + salta, repite: e.repite - salta }]; hecho = e.id + e.repite - 1;
    }
}
const t0 = Date.now(), porNivel = new Map<number, [teselas: number, bytes: number]>(), mayores: [number, string][] = [], hechas = new Map<string, Buffer>();
let antes = 0, n = 0;
// Las hijas del 15, por si la tesela 14 las lleva adentro. La lista del 15 tiene un millón de entradas: se guarda solo lo justo para encontrarlas.
const CON_HIJAS = parte === "calles" && hasta === 14, hijas = new Map<number, [Archivo, Crudo]>();
if (CON_HIJAS) for (const a of archivos) if (a.max >= 15) for (const e of a.entradas(15, 15)) if (e.repite === 1 && e.n > 200 && !hijas.has(e.id)) hijas.set(e.id, [a, e]);
const hijasDe = (x: number, y: number): Hija[] => ([[0, 0], [1, 0], [0, 1], [1, 1]] as const).flatMap(([dx, dy]) => { const h = hijas.get(idTesela(15, 2 * x + dx, 2 * y + dy)); return h ? [[dx, dy, adelgaza(gunzipSync(h[0].datos(h[1])), 15, "protomaps")] as Hija] : []; });
const PAISES = 3, paises = new Map<number, Uint8Array>();
if (parte === "calles" && desde < PAISES) for (const a of archivos) for (const e of a.entradas(PAISES, PAISES)) { const t = adelgaza(gunzipSync(a.datos(e)), PAISES, "protomaps"); for (let i = 0; i < e.repite; i++) paises.set(e.id + i, t); }
for (const [a, e] of todas()) {
    // Una entrada puede repetirse a lo largo de miles de teselas de mar: todas del mismo nivel, salvo en el borde entre dos.
    const [z, x, y] = lugarDe(e.id), k = `${a.ruta}:${e.o}:${z}`;
    let b = hechas.get(k);
    if (!b) {
        const crudo = a.datos(e);
        // Cubierta y sin nada que dibujar no es lo mismo que sin cubrir: se guarda vacía para que el servidor lo sepa.
        let t = adelgaza(gunzipSync(crudo), z, "protomaps", parte as Parte);
        if (CON_HIJAS && z === 14 && e.repite === 1) t = conHijas(t, hijasDe(x, y));
        if (parte === "calles" && z > 0 && z < PAISES) t = conPaises(t, PAISES - z, (dx, dy) => paises.get(idTesela(PAISES, (x << (PAISES - z)) + dx, (y << (PAISES - z)) + dy)));
        b = gzipSync(t, { level: 9 });
        antes += crudo.length;
        if (e.n < 400) { if (hechas.size > 50_000) hechas.clear(); hechas.set(k, b); }
    }
    escribe.pone(e.id, e.repite, b);
    const q = porNivel.get(z) ?? [0, 0]; q[0] += e.repite; q[1] += b.length; porNivel.set(z, q);
    if (b.length > (mayores[0]?.[0] ?? 0) || mayores.length < 8) { mayores.push([b.length, `${z}/${x}/${y}`]); mayores.sort((p, r) => p[0] - r[0]); if (mayores.length > 8) mayores.shift(); }
    if (++n % 100_000 === 0) console.log(`${n} entradas, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
const caja: [number, number, number, number] = desde === 0 ? [-180, -85.0511, 180, 85.0511] : [-109.6, -56.6, -66.2, -17.3];
const total = await escribe.cierra({ name: "devnico.cl", description: "Datos de OpenStreetMap, recortados por Protomaps y reducidos a lo que dibuja el mapa", attribution: "© OpenStreetMap", type: "baselayer", version: "1", fuente: archivos[0]!.meta["planetiler:osm:osmosisreplicationtime"] ?? "", vector_layers: [] }, [desde, hasta], caja);
for (const [z, [c, b]] of [...porNivel].sort((p, r) => p[0] - r[0])) console.log(`nivel ${z}: ${c} teselas, ${(b / 1e6).toFixed(1)} MB`);
console.log(`mayores: ${mayores.reverse().map(([b, k]) => `${k} ${(b / 1024).toFixed(0)} KB`).join(", ")}`);
console.log(`${salida}: ${(total / 1e6).toFixed(1)} MB, ${escribe.teselas} teselas, ${escribe.distintas} distintas; crudas pesaban ${(antes / 1e6).toFixed(1)} MB; ${((Date.now() - t0) / 1000).toFixed(0)} s`);
