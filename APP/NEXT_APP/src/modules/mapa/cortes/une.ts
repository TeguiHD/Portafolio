/** Junta los avisos que hablan de lo mismo y decide qué se muestra. */
import { kmEntre, llano } from "./limpia";
import { pasaProtesta, rango, respaldo, vigencia, voces, type Respaldo, type Vigencia } from "./peso";
import type { Causa, Corte } from "./tipos";

export interface Suceso {
    /** El aviso que manda: el de más rango y, a igual rango, el más nuevo. */
    c: Corte;
    respaldo: Respaldo; vigencia: Vigencia;
    /** Voces distintas que lo dicen, con la que manda primero. */
    voces: Corte[];
    /** Alguien de menos rango dice que ya se abrió: se cuenta, no se esconde. */
    dudan: Corte | null;
}
const ORDEN: readonly Vigencia[] = ["ahora", "callado", "noticia"];
const D = 24 * 60, hora = (c: Corte) => c.avisado ?? c.desde;
/** «Ruta 5 Sur», «RUTA 5» y «Panamericana» son la misma. */
const claveVia = (c: Corte) => { if (!c.via) return null; const r = /^(?:ruta|rn) ((?:[a-z] )?\d+)(?: norte| sur)?$/.exec(llano(c.via)); return r ? `r${r[1]}` : llano(c.via).replace(/^(?:calle|avenida|av|avda|ruta(?: nacional)?|camino|paso(?: fronterizo| internacional)?) /, "").replace(/^(?:a|de|del|la|el|los|las) /, ""); };
/** Causas que se confunden al contarlas: barro, agua y cerro abajo suelen ser el mismo hecho dicho por dos personas. */
const PARIENTES: readonly (readonly Causa[])[] = [["aluvion", "crecida", "derrumbe", "tiempo", "socavon"], ["nieve", "hielo", "viento", "tiempo", "temporada"], ["arbol", "viento", "tiempo"]];
const calzan = (a: Causa | null, b: Causa | null) => !a || !b || a === b || PARIENTES.some(p => p.includes(a) && p.includes(b));
export function mismoHecho(a: Corte, b: Corte): boolean {
    if (a.pais !== b.pais || a.parte !== b.parte || a.fuente === b.fuente && a.id === b.id) return false; const ta = hora(a), tb = hora(b);
    const va = claveVia(a), vb = claveVia(b);
    // Una fuente oficial que abre dos fichas habla de dos cosas, salvo que haya partido un mismo corte en tramos (así lo hace Argentina).
    if (a.fuente === b.fuente && rango(a) >= 2) return va !== null && va === vb && a.estado === b.estado && a.causa === b.causa && ta !== null && ta === tb && !a.puntos.length && !b.puntos.length && !a.km && !b.km;
    // La lista oficial guarda avisos de hace meses que siguen vivos: su hora no sirve para separarlos. La de la prensa, sí.
    if (rango(a) < 2 && rango(b) < 2 && (ta === null || tb === null || Math.abs(ta - tb) > D)) return false;
    const contraria = (a.estado === "abierto") !== (b.estado === "abierto"); if (!contraria && !calzan(a.causa, b.causa)) return false;
    const pa = a.puntos[0], pb = b.puntos[0], d = pa && pb ? kmEntre(pa, pb) : null;
    if (va && vb) {
        if (va !== vb) return d !== null && d <= 0.3 && a.causa !== null && a.causa === b.causa;
        if (d !== null) return d <= 3; if (a.km && b.km) return Math.min(Math.abs(a.km[0] - b.km[0]), Math.abs(a.km[1] - b.km[1])) <= 5 && (!a.region || !b.region || a.region === b.region);
        if (a.comuna && b.comuna) return llano(a.comuna) === llano(b.comuna); return Boolean(a.region && b.region && a.region === b.region);
    }
    // Sin vía en uno de los dos hace falta la misma comuna y la misma causa.
    return Boolean(a.comuna && b.comuna && llano(a.comuna) === llano(b.comuna) && a.causa && a.causa === b.causa);
}

/**
 * `cambio(fuente)`: última vez que cambió la lista de esa fuente. `prensaSola`: deja pasar lo que solo dice la prensa.
 * Viene apagado: la prensa no pasó su examen en lugar, causa ni vigencia. Encendida sirve para acompañar, no para pintar un mapa.
 */
export function sucesos(cortes: readonly Corte[], ahora: number, cambio: (fuente: string) => number | null, { prensaSola = false } = {}): Suceso[] {
    const xs = cortes.filter(c => vigencia(c, ahora, cambio(c.fuente)) !== null), jefe = xs.map((_, i) => i), raiz = (i: number): number => { while (jefe[i] !== i) i = jefe[i] = jefe[jefe[i]!]!; return i; };
    // Solo se comparan los que comparten vía, comuna o vecindad: con miles de avisos, todos contra todos no alcanza. Un grupo de más de 400 no se compara: quedan repetidos, no se pierde ninguno.
    const cajas = new Map<string, number[]>(); xs.forEach((c, i) => { const p = c.puntos[0], ks = [claveVia(c) && `v${claveVia(c)}`, c.comuna && `c${llano(c.comuna)}`]; if (p) for (const dx of [0, 1]) for (const dy of [0, 1]) ks.push(`p${Math.floor(p[0] * 100 + dx / 2)},${Math.floor(p[1] * 100 + dy / 2)},${dx}${dy}`); for (const k of ks) if (k) { const l = cajas.get(`${c.pais}${k}`); if (l) l.push(i); else cajas.set(`${c.pais}${k}`, [i]); } });
    for (const l of cajas.values()) if (l.length > 1 && l.length <= 400) for (let i = 1; i < l.length; i++) for (let j = 0; j < i; j++) if (raiz(l[i]!) !== raiz(l[j]!) && mismoHecho(xs[l[i]!]!, xs[l[j]!]!)) jefe[raiz(l[i]!)] = raiz(l[j]!);
    const g = new Map<number, Corte[]>(); xs.forEach((c, i) => { const r = raiz(i), l = g.get(r); if (l) l.push(c); else g.set(r, [c]); });
    const o: Suceso[] = [];
    for (const l of g.values()) {
        const abren = l.filter(c => c.estado === "abierto"), cierran = l.filter(c => c.estado !== "abierto"); if (!cierran.length) continue;
        // Una reapertura cancela lo que dijo alguien de igual o menor rango antes que ella.
        const vivos = cierran.filter(c => !abren.some(a => rango(a) >= rango(c) && (hora(a) ?? 0) >= (hora(c) ?? 0))); if (!vivos.length) continue;
        if (!prensaSola && vivos.every(c => rango(c) < 2)) continue;
        // De una protesta sale el corte y nada más: el texto de la fuente puede nombrar a quien convoca, así que no viaja.
        const protesta = l.some(c => c.causa === "manifestacion"), sin = (x: Corte): Corte => protesta ? { ...x, detalle: "" } : x; if (protesta && !pasaProtesta(vivos)) continue;
        vivos.sort((a, b) => rango(b) - rango(a) || (hora(b) ?? 0) - (hora(a) ?? 0)); const c = vivos[0]!, v = voces(vivos), dudan = abren.filter(a => (hora(a) ?? 0) >= (hora(c) ?? 0)).sort((a, b) => (hora(b) ?? 0) - (hora(a) ?? 0))[0] ?? null;
        o.push({ c: sin(c), respaldo: respaldo(vivos), vigencia: vivos.map(x => vigencia(x, ahora, cambio(x.fuente))!).sort((a, b) => ORDEN.indexOf(a) - ORDEN.indexOf(b))[0]!, voces: [c, ...v.filter(x => x !== c && x.familia !== c.familia)].map(sin), dudan: dudan && sin(dudan) });
    }
    return o;
}
