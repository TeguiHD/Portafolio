/**
 * Lee la capa `places` (OpenStreetMap, ODbL) de un fondo PMTiles, tesela por tesela, en Chile continental y sus islas.
 * Lo usan localidades.mjs y centros.mjs.
 */
import { gunzipSync } from "node:zlib";
import { Teselas } from "../../src/modules/mapa/servidor/teselas.ts";

const txt = new TextDecoder(), ZONAS = [[-17.4, -56.6, -76, -66], [-26.9, -27.4, -109.7, -109.1], [-33.5, -33.9, -81, -78.6]];
/** Campos de un mensaje protobuf: [número, valor], con los trozos como Uint8Array. */
function* campos(b) {
    let p = 0; const v = () => { let r = 0, m = 1, x; do { x = b[p++]; r += (x & 127) * m; m *= 128; } while (x & 128); return r; };
    while (p < b.length) { const t = v(), k = t >> 3, w = t & 7; if (w === 0) yield [k, v()]; else if (w === 2) { const l = v(); yield [k, b.subarray(p, p += l)]; } else yield [k, b.subarray(p, p += w === 1 ? 8 : 4)]; }
}
const enteros = (b) => { const s = []; let r = 0, m = 1; for (const x of b) { r += (x & 127) * m; if (x & 128) m *= 128; else { s.push(r); r = 0; m = 1; } } return s; };
const zig = (n) => n % 2 ? -(n + 1) / 2 : n / 2;


/** Entrega { nombre, la, lo, tipo, clase, gente } de cada lugar con nombre. */
export async function* lugaresDe(ruta) {
    const base = await Teselas.abrir(ruta), z = base.max, N = 2 ** z, tx = (lo) => Math.floor((lo + 180) / 360 * N), ty = (la) => Math.floor((1 - Math.asinh(Math.tan(la * Math.PI / 180)) / Math.PI) / 2 * N);
    for (const [norte, sur, oeste, este] of ZONAS) for (let y = ty(norte); y <= ty(sur); y++) for (let x = tx(oeste); x <= tx(este); x++) {
        const t = await base.tesela(z, x, y); if (!t) continue;
        for (const [k, capa] of campos(gunzipSync(t))) {
            if (k !== 3) continue; const partes = [...campos(capa)]; if (txt.decode(partes.find((c) => c[0] === 1)[1]) !== "places") continue;
            const claves = partes.filter((c) => c[0] === 3).map((c) => txt.decode(c[1])), valores = partes.filter((c) => c[0] === 4).map((c) => { const [q, w] = [...campos(c[1])][0] ?? []; return q === 1 ? txt.decode(w) : q === 6 ? zig(w) : typeof w === "number" ? w : null; }), ext = partes.find((c) => c[0] === 5)?.[1] ?? 4096;
            for (const [q, f] of partes) {
                if (q !== 2) continue; const c = new Map(campos(f)), et = enteros(c.get(2) ?? []), p = {}; for (let i = 0; i < et.length; i += 2) p[claves[et[i]]] = valores[et[i + 1]];
                const [, dx, dy] = enteros(c.get(4)), a = zig(dx) / ext, b = zig(dy) / ext; if (!p.name || a < 0 || a >= 1 || b < 0 || b >= 1) continue;
                yield { nombre: p.name, la: +(Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + b) / N))) * 180 / Math.PI).toFixed(3), lo: +((x + a) / N * 360 - 180).toFixed(3), tipo: p.kind, clase: p.kind_detail, gente: p.population ?? 0 };
            }
        }
    }
    await base.cerrar();
}
