/**
 * La esquina: para un punto, qué calle pasa más cerca y cuál la cruza. Es lo que se le lee a Bomberos: «Av. Libertad con 4 Norte».
 *
 * Se calcula con las calles que el mapa ya bajó, así que el punto no sale del equipo. Y se calla cuando no está segura: una esquina equivocada
 * manda la ayuda a otra parte, y eso es peor que no decir ninguna. Si hay otra esquina casi igual de cerca, no elige.
 *
 * Una esquina es el lugar donde dos calles con nombre distinto se tocan. Un puente que pasa por encima de una calle no hace esquina.
 */
import { MARCA, VIA } from "./clases";
import { LAT_MAXIMA, proyecta, VUELTA_M } from "./mercator";
import { NIVEL_MAXIMO } from "./niveles";

/** Una calle de una tesela de nivel 14, en sus unidades: nombre, clase (VIA), marcas (MARCA) y puntos x, y, x, y… */
export interface Calle { n: string; k: number; f: number; xy: ArrayLike<number> }
export interface Esquina {
    /** La calle más cercana. */
    calle: string;
    /** La que la cruza ahí mismo. Null a mitad de cuadra, o si no es seguro cuál. */
    cruce: string | null;
    /** A mitad de cuadra, entre qué calles está: primero la más cercana. */
    entre: readonly [string, string] | null;
    /** Metros hasta la esquina dicha, o hasta la primera de `entre`. Si no se dice ninguna, hasta la calle. */
    metros: number;
}

const LADO = 4096;
/** Metros a la redonda que se miran. Una cuadra larga cabe entera. */
const MIRA = 260;
/** Las coordenadas van a medio metro, y a veces simplificadas: una calle que termina en otra no calza justo. */
const TOCA = 1.8;
/** Dos cruces a menos de estos metros son el mismo. */
const MISMO = 1.2;
/** Hasta aquí se está en la esquina; más lejos, a mitad de cuadra. */
const EN_LA_ESQUINA = 28;
/** De una calle a más de esto no se dice entre cuáles se está; ni se nombra si queda más lejos que lo segundo. */
const EN_LA_CALLE = 40, A_LA_VISTA = 100;
/** Con una ubicación peor que esto no hay esquina que valga. */
const ERROR_MAXIMO = 60;

interface Tramo { g: number; x0: number; y0: number; x1: number; y1: number; f: number; /** La línea empieza o termina aquí. */ p0: boolean; p1: boolean }
interface Grupo { n: string; /** Metros al punto, y el tramo más cercano. */ d: number; t: Tramo | null }
interface Nudo { x: number; y: number; d: number; de: Set<number>; /** Qué tan en ángulo se cruza cada par: 0 es seguir derecho, 1 es a escuadra. */ pares: Map<string, number> }

/** Lo que queda de un nombre sin tilde, sin mayúscula y sin «avenida» o «pasaje», y si era un pasaje. */
const raiz = (n: string): [nombre: string, pasaje: boolean] => {
    const t = n.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase(), sin = t.replace(/^(avenida|avda|av|calle|pasaje|psje|pje|camino|cno)\b\.?\s*/u, "");
    return [sin.replace(/[^\p{L}\p{N}]+/gu, " ").trim(), /^(pasaje|psje|pje)\b/u.test(t)];
};
const SIN_NOMBRE = /^(s ?n|sin nombre|.* sin nombre|sin nombre .*|)$/u;
/** «Avenida Libertad» y «Libertad» son la misma calle escrita de dos formas: eso no es una esquina. «Rutur» con «Pasaje Rutur» sí, y hay muchas. */
const seDice = (a: string, b: string) => { const [p, x] = raiz(a), [q, y] = raiz(b); return (p !== q || x !== y) && !SIN_NOMBRE.test(p) && !SIN_NOMBRE.test(q); };

/** A cuánto queda el origen de un tramo, y dónde. */
function alOrigen({ x0, y0, x1, y1 }: Tramo): [d: number, x: number, y: number] {
    const dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, -(x0 * dx + y0 * dy) / l)) : 0, x = x0 + dx * t, y = y0 + dy * t;
    return [Math.hypot(x, y), x, y];
}
const lejosDe = (t: Tramo, x: number, y: number) => alOrigen({ ...t, x0: t.x0 - x, y0: t.y0 - y, x1: t.x1 - x, y1: t.y1 - y })[0];

/** Dónde se tocan dos tramos. Null si no se tocan, o si uno pasa por encima del otro. */
function contacto(a: Tramo, b: Tramo): [x: number, y: number, recto: number] | null {
    const ax = a.x1 - a.x0, ay = a.y1 - a.y0, bx = b.x1 - b.x0, by = b.y1 - b.y0, cruz = ax * by - ay * bx, largo = Math.hypot(ax, ay) * Math.hypot(bx, by);
    if (!largo) return null;
    let x = NaN, y = NaN;
    const qx = b.x0 - a.x0, qy = b.y0 - a.y0, t = (qx * by - qy * bx) / cruz, s = (qx * ay - qy * ax) / cruz;
    if (t >= 0 && t <= 1 && s >= 0 && s <= 1) { x = a.x0 + ax * t; y = a.y0 + ay * t; }
    else {
        let menor = TOCA;
        for (const [px, py, otro] of [[a.x0, a.y0, b], [a.x1, a.y1, b], [b.x0, b.y0, a], [b.x1, b.y1, a]] as const) { const d = lejosDe(otro, px, py); if (d < menor) { menor = d; x = px; y = py; } }
        if (menor === TOCA) return null;
    }
    // De distinta altura solo se tocan donde el puente o el túnel empieza o termina.
    const altura = MARCA.puente | MARCA.tunel, enPunta = (q: Tramo) => (q.p0 && Math.hypot(q.x0 - x, q.y0 - y) < TOCA) || (q.p1 && Math.hypot(q.x1 - x, q.y1 - y) < TOCA);
    if ((a.f ^ b.f) & altura && ((a.f & altura && !enPunta(a)) || (b.f & altura && !enPunta(b)))) return null;
    return [x, y, Math.abs(cruz) / largo];
}

/**
 * `calles` entrega las de una tesela de nivel 14, o undefined si todavía no baja. `error` es cuántos metros puede errar la ubicación: mientras
 * peor, más clara tiene que ser la esquina. Null: no hay calle cerca, falta bajar, o no es seguro cuál es.
 */
export function esquina(la: number, lo: number, calles: (x: number, y: number) => readonly Calle[] | undefined, error = 10): Esquina | null {
    if (!(error <= ERROR_MAXIMO) || !(Math.abs(la) < LAT_MAXIMA) || !(Math.abs(lo) <= 180)) return null;
    const n = 2 ** NIVEL_MAXIMO, [mx, my] = proyecta(la, lo), lado = (VUELTA_M * Math.cos((la * Math.PI) / 180)) / n, u = lado / LADO, r = MIRA / lado, margen = Math.max(12, error * 1.5);
    const grupos: Grupo[] = [], numero = new Map<string, number>(), nudos: Nudo[] = [];
    /** Hasta dónde se conoce: una tesela que falta puede esconder otra esquina. */
    let ve = MIRA;
    for (let j = Math.max(0, Math.floor(my * n - r)); j <= Math.min(n - 1, Math.floor(my * n + r)); j++) for (let i = Math.floor(mx * n - r); i <= Math.floor(mx * n + r); i++) {
        const X = (i - mx * n) * lado, Y = (j - my * n) * lado, l = calles(((i % n) + n) % n, j);
        if (!l) { ve = Math.min(ve, Math.hypot(Math.max(X, -X - lado, 0), Math.max(Y, -Y - lado, 0))); continue; }
        const tramos: Tramo[] = [];
        for (const c of l) {
            if (!c.n || (c.k > VIA.calle && c.k !== VIA.peatonal)) continue;
            let g = numero.get(c.n);
            for (let q = 2; q < c.xy.length; q += 2) {
                const t: Tramo = { g: g ?? grupos.length, x0: X + c.xy[q - 2]! * u, y0: Y + c.xy[q - 1]! * u, x1: X + c.xy[q]! * u, y1: Y + c.xy[q + 1]! * u, f: c.f, p0: q === 2, p1: q + 2 >= c.xy.length };
                if (Math.min(t.x0, t.x1) > MIRA || Math.max(t.x0, t.x1) < -MIRA || Math.min(t.y0, t.y1) > MIRA || Math.max(t.y0, t.y1) < -MIRA) continue;
                const [d] = alOrigen(t);
                if (d > MIRA) continue;
                if (g === undefined) { g = grupos.length; numero.set(c.n, g); grupos.push({ n: c.n, d: Infinity, t: null }); }
                tramos.push(t);
                if (d < grupos[g]!.d) { grupos[g]!.d = d; grupos[g]!.t = t; }
            }
        }
        // De izquierda a derecha: cada tramo se compara solo con los que alcanzan a tocarlo.
        const izq = (t: Tramo) => Math.min(t.x0, t.x1);
        tramos.sort((a, b) => izq(a) - izq(b));
        for (let a = 0; a < tramos.length; a++) {
            const p = tramos[a]!, tope = Math.max(p.x0, p.x1) + TOCA, y0 = Math.min(p.y0, p.y1) - TOCA, y1 = Math.max(p.y0, p.y1) + TOCA;
            for (let b = a + 1; b < tramos.length && izq(tramos[b]!) <= tope; b++) {
                const q = tramos[b]!;
                if (q.g === p.g || Math.min(q.y0, q.y1) > y1 || Math.max(q.y0, q.y1) < y0) continue;
                const c = contacto(p, q);
                // Cada tesela trae un poco de sus vecinas: vale solo lo que cae adentro, donde están las dos calles enteras.
                if (!c || c[0] < X || c[1] < Y || c[0] >= X + lado || c[1] >= Y + lado) continue;
                let m = nudos.find((o) => Math.hypot(o.x - c[0], o.y - c[1]) < MISMO);
                if (!m) nudos.push((m = { x: c[0], y: c[1], d: Math.hypot(c[0], c[1]), de: new Set(), pares: new Map() }));
                m.de.add(p.g).add(q.g);
                const par = p.g < q.g ? `${p.g},${q.g}` : `${q.g},${p.g}`;
                m.pares.set(par, Math.max(m.pares.get(par) ?? 0, c[2]));
            }
        }
    }
    nudos.sort((a, b) => a.d - b.d);
    const s = grupos.reduce<Grupo | null>((a, b) => (a && a.d <= b.d ? a : b), null);
    if (!s || s.d > Math.min(ve, A_LA_VISTA)) return null;

    /** De las que tocan a la calle `g` en ese nudo, la que la cruza más a escuadra. */
    const cruza = (o: Nudo, g: number): number | null => [...o.de].filter((q) => q !== g && seDice(grupos[g]!.n, grupos[q]!.n)).map((q) => [q, o.pares.get(q < g ? `${q},${g}` : `${g},${q}`) ?? 0] as const).sort((p, q) => q[1] - p[1])[0]?.[0] ?? null;
    const sola = (g: Grupo): Esquina | null => (SIN_NOMBRE.test(raiz(g.n)[0]) ? null : { calle: g.n, cruce: null, entre: null, metros: g.d });

    // En la esquina: el nudo más cercano, y de los que se cruzan ahí, dos que no se confundan con otra esquina. Si la persona está sobre una
    // tercera calle, esa esquina no es la suya.
    const aqui = nudos[0], suya = (g: number) => grupos[g]!.d - s.d < 3;
    if (aqui && aqui.d <= EN_LA_ESQUINA && [...aqui.de].some(suya)) {
        const pares = [...aqui.pares].map(([k, recto]) => { const [a, b] = k.split(",").map(Number) as [number, number]; return { a, b, vale: Math.min(recto, 0.5) * 100 - grupos[a]!.d - grupos[b]!.d }; }).sort((p, q) => q.vale - p.vale);
        for (const { a, b } of pares) {
            const rival = nudos.find((o) => !(o.de.has(a) && o.de.has(b)))?.d ?? Infinity;
            if (Math.min(rival, ve) - aqui.d < margen || !(suya(a) || suya(b)) || !seDice(grupos[a]!.n, grupos[b]!.n)) continue;
            const [calle, cruce] = grupos[a]!.d <= grupos[b]!.d ? [a, b] : [b, a];
            return { calle: grupos[calle]!.n, cruce: grupos[cruce]!.n, entre: null, metros: aqui.d };
        }
        // Varias esquinas casi a la misma distancia. Si todas son de una misma calle, esa es segura; y si son dos, está entre las dos.
        const cerca = nudos.filter((o) => o.d - aqui.d < margen), comun = [...aqui.de].filter((g) => suya(g) && cerca.every((o) => o.de.has(g))).sort((p, q) => grupos[p]!.d - grupos[q]!.d)[0];
        if (comun === undefined || ve - aqui.d < margen) return null;
        const otras = [...new Set(cerca.map((o) => cruza(o, comun)))], [a, b] = otras, calle = sola(grupos[comun]!);
        return calle && otras.length === 2 && a != null && b != null ? { ...calle, entre: [grupos[a]!.n, grupos[b]!.n], metros: aqui.d } : calle;
    }
    // A mitad de cuadra: la calle tiene que ser una sola.
    const yo = grupos.indexOf(s), calle = sola(s);
    if (!calle || grupos.some((g) => g !== s && g.d - s.d < margen) || ve - s.d < margen) return null;
    if (s.d > EN_LA_CALLE) return calle;
    // La primera esquina de la calle hacia cada lado. Si dobla antes de llegar, no se sabe cuál es cuál.
    const t = s.t!, [, px, py] = alOrigen(t), largo = Math.hypot(t.x1 - t.x0, t.y1 - t.y0) || 1, ux = (t.x1 - t.x0) / largo, uy = (t.y1 - t.y0) / largo;
    const hacia = (lado: 1 | -1): { n: string; d: number } | null => {
        for (const o of nudos) {
            if (!o.de.has(yo) || o.d > ve) continue;
            const a = ((o.x - px) * ux + (o.y - py) * uy) * lado;
            if (a <= 0) continue;
            const otra = a < 0.8 * Math.hypot(o.x - px, o.y - py) ? null : cruza(o, yo);
            return otra === null ? null : { n: grupos[otra]!.n, d: o.d };
        }
        return null;
    };
    const lados = [hacia(1), hacia(-1)].filter((e) => e !== null).sort((a, b) => a.d - b.d), [a, b] = lados;
    return a && b && a.n !== b.n ? { ...calle, entre: [a.n, b.n], metros: a.d } : calle;
}

/** «Av. Libertad con 4 Norte», «Av. Libertad, entre 3 y 4 Norte» o solo la calle. */
export const diceEsquina = (e: Esquina | null): string => (!e ? "" : e.cruce ? `${e.calle} con ${e.cruce}` : e.entre ? `${e.calle}, entre ${e.entre[0]} y ${e.entre[1]}` : e.calle);
