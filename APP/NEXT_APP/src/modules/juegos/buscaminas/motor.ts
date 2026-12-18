/**
 * Buscaminas, sin DOM. Las casillas van numeradas fila por fila (i = fila × columnas + columna).
 *
 * Tableros «sin adivinar»: las minas se ponen después del primer toque, fuera de esa casilla y sus vecinas, y se
 * vuelven a sortear hasta que un resolvedor lógico (punto único, subconjuntos y cuenta total) despeja todo el tablero
 * desde ese toque. Así nunca hace falta adivinar. Si el azar recibido no da uno en 600 intentos (con Math.random no
 * pasa en estos tres niveles), se sigue sorteando con azar del sistema; y si tampoco, va un tablero armado y comprobado.
 * Nunca se entrega uno sin comprobar.
 */
import { barajar } from "../comun/azar";

export type NivelBuscaminas = "principiante" | "intermedio" | "experto";

export const NIVELES_BUSCAMINAS: Record<NivelBuscaminas, { filas: number; columnas: number; minas: number }> = {
    principiante: { filas: 9, columnas: 9, minas: 10 },
    intermedio: { filas: 16, columnas: 16, minas: 40 },
    experto: { filas: 16, columnas: 30, minas: 99 },
};

export interface EstadoBuscaminas {
    filas: number;
    columnas: number;
    minas: number;
    /** Dónde están las minas (ordenadas), o null antes del primer toque. */
    mapa: number[] | null;
    abiertas: number[];
    banderas: number[];
    fin: null | "ganada" | "perdida";
    /** La mina que se abrió, al perder. */
    explotada?: number;
}

const MAX_INTENTOS = 600;

export function nuevo(filas: number, columnas: number, minas: number): EstadoBuscaminas {
    return { filas, columnas, minas, mapa: null, abiertas: [], banderas: [], fin: null };
}

export function vecinos(filas: number, columnas: number, i: number): number[] {
    const f = Math.floor(i / columnas), c = i % columnas, v: number[] = [];
    for (let df = -1; df <= 1; df++) for (let dc = -1; dc <= 1; dc++) {
        if (!df && !dc) continue;
        const ff = f + df, cc = c + dc;
        if (ff >= 0 && ff < filas && cc >= 0 && cc < columnas) v.push(ff * columnas + cc);
    }
    return v;
}

/** Cuántas minas tocan la casilla (con el tablero ya sorteado). */
export function numero(e: EstadoBuscaminas, i: number): number {
    if (!e.mapa) return 0;
    const m = new Set(e.mapa);
    return vecinos(e.filas, e.columnas, i).filter((v) => m.has(v)).length;
}

/**
 * ¿Se despeja el tablero solo con lógica desde `primera`? Simula a quien juega: abre lo seguro, marca lo seguro, y
 * falla si en algún momento solo queda adivinar.
 */
export function resolver(filas: number, columnas: number, minas: number[], primera: number): boolean {
    const total = filas * columnas;
    const esMina = new Uint8Array(total);
    for (const m of minas) esMina[m] = 1;
    if (esMina[primera]) return false;
    const vec: number[][] = Array.from({ length: total }, (_, i) => vecinos(filas, columnas, i));
    const num = new Uint8Array(total);
    for (let i = 0; i < total; i++) for (const v of vec[i]) num[i] += esMina[v];
    const abierta = new Uint8Array(total), marcada = new Uint8Array(total);
    let abiertas = 0, marcadas = 0;
    const seguras = total - minas.length;

    const abrirEn = (i: number) => {
        const pila = [i];
        while (pila.length) {
            const x = pila.pop()!;
            if (abierta[x] || marcada[x]) continue;
            abierta[x] = 1; abiertas++;
            if (num[x] === 0) for (const v of vec[x]) if (!abierta[v]) pila.push(v);
        }
    };
    const marcar = (i: number) => { if (!marcada[i] && !abierta[i]) { marcada[i] = 1; marcadas++; } };
    abrirEn(primera);

    while (abiertas < seguras) {
        let avanzo = false;
        // Las restricciones del borde: cada número abierto con vecinas sin resolver.
        const restricciones: { celdas: number[]; minas: number }[] = [];
        for (let i = 0; i < total; i++) {
            if (!abierta[i] || num[i] === 0) continue;
            const celdas: number[] = [];
            let banderas = 0;
            for (const v of vec[i]) { if (marcada[v]) banderas++; else if (!abierta[v]) celdas.push(v); }
            if (!celdas.length) continue;
            const r = num[i] - banderas;
            if (r === 0) { for (const v of celdas) abrirEn(v); avanzo = true; }
            else if (r === celdas.length) { for (const v of celdas) marcar(v); avanzo = true; }
            else restricciones.push({ celdas, minas: r });
        }
        if (avanzo) continue;

        // Subconjuntos: si las celdas de A están todas en B, la diferencia lleva B − A minas.
        const dueno = new Map<number, number[]>();
        restricciones.forEach((r, k) => { for (const c of r.celdas) { const l = dueno.get(c); if (l) l.push(k); else dueno.set(c, [k]); } });
        const marca = new Int32Array(total).fill(-1);
        for (let a = 0; a < restricciones.length && !avanzo; a++) {
            const A = restricciones[a];
            for (const c of A.celdas) marca[c] = a;
            const candidatas = new Set<number>();
            for (const c of A.celdas) for (const b of dueno.get(c)!) if (b !== a) candidatas.add(b);
            for (const b of candidatas) {
                const B = restricciones[b];
                if (B.celdas.length <= A.celdas.length) continue;
                let dentro = 0;
                for (const c of B.celdas) if (marca[c] === a) dentro++;
                if (dentro !== A.celdas.length) continue;
                const resto = B.celdas.filter((c) => marca[c] !== a), r = B.minas - A.minas;
                if (r === 0) { for (const c of resto) abrirEn(c); avanzo = true; break; }
                if (r === resto.length) { for (const c of resto) marcar(c); avanzo = true; break; }
            }
        }
        if (avanzo) continue;

        // La cuenta total: si las minas que faltan son 0 o llenan todo lo cerrado.
        const faltan = minas.length - marcadas;
        const cerradas: number[] = [];
        for (let i = 0; i < total; i++) if (!abierta[i] && !marcada[i]) cerradas.push(i);
        if (faltan === 0) { for (const c of cerradas) abrirEn(c); continue; }
        if (faltan === cerradas.length) { for (const c of cerradas) marcar(c); continue; }
        return false;
    }
    return true;
}

/** Azar del sistema, para cuando el azar recibido se repite (uno con semilla mal elegida baraja siempre igual). */
const azarFresco = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;

/**
 * El último recurso: las minas juntas en el rincón más lejano del primer toque, fila por fila. Se despeja entero con el
 * primer toque, así que es una partida corta, pero nunca obliga a adivinar. Solo se usa si el sorteo no da ninguno.
 */
export function respaldoSinAdivinar(filas: number, columnas: number, minas: number, primera: number): number[] {
    const f0 = Math.floor(primera / columnas), c0 = primera % columnas;
    const abajo = filas - 1 - f0 >= f0, derecha = columnas - 1 - c0 >= c0;
    const lista: number[] = [];
    for (let k = 0; lista.length < minas; k++) {
        const f = abajo ? filas - 1 - Math.floor(k / columnas) : Math.floor(k / columnas);
        const c = derecha ? columnas - 1 - (k % columnas) : k % columnas;
        lista.push(f * columnas + c);
    }
    return lista.sort((a, b) => a - b);
}

/** Sortea las minas para un primer toque en `primera`, hasta que el tablero se resuelva sin adivinar. */
export function generar(filas: number, columnas: number, minas: number, primera: number, azar: () => number): { minas: number[]; sinAdivinar: boolean } {
    const libres = new Set([primera, ...vecinos(filas, columnas, primera)]);
    const candidatas: number[] = [];
    for (let i = 0; i < filas * columnas; i++) if (!libres.has(i)) candidatas.push(i);
    for (const [fuente, intentos] of [[azar, MAX_INTENTOS], [azarFresco, MAX_INTENTOS * 4]] as const) {
        for (let k = 0; k < intentos; k++) {
            const m = barajar(candidatas.slice(), fuente).slice(0, minas).sort((a, b) => a - b);
            if (resolver(filas, columnas, m, primera)) return { minas: m, sinAdivinar: true };
        }
    }
    const armado = respaldoSinAdivinar(filas, columnas, minas, primera);
    return { minas: armado, sinAdivinar: resolver(filas, columnas, armado, primera) };
}

function abrirDesde(e: EstadoBuscaminas, inicio: number[]): EstadoBuscaminas {
    const mapa = e.mapa!;
    const minas = new Set(mapa), abiertas = new Set(e.abiertas), banderas = new Set(e.banderas);
    for (const i of inicio) if (minas.has(i) && !banderas.has(i)) {
        return { ...e, abiertas: [...abiertas], fin: "perdida", explotada: i };
    }
    const pila = inicio.filter((i) => !banderas.has(i));
    while (pila.length) {
        const x = pila.pop()!;
        if (abiertas.has(x) || banderas.has(x)) continue;
        abiertas.add(x);
        const v = vecinos(e.filas, e.columnas, x);
        if (!v.some((y) => minas.has(y))) for (const y of v) if (!abiertas.has(y)) pila.push(y);
    }
    const lista = [...abiertas];
    if (lista.length === e.filas * e.columnas - e.minas) return { ...e, abiertas: lista, banderas: [...mapa], fin: "ganada" };
    return { ...e, abiertas: lista };
}

/** Abre una casilla. La primera vez sortea las minas alrededor de ese toque. Devuelve el mismo estado si no cambia nada. */
export function abrir(e: EstadoBuscaminas, i: number, azar: () => number = Math.random): EstadoBuscaminas {
    if (e.fin || e.abiertas.includes(i) || e.banderas.includes(i) || i < 0 || i >= e.filas * e.columnas) return e;
    const listo = e.mapa ? e : { ...e, mapa: generar(e.filas, e.columnas, e.minas, i, azar).minas };
    return abrirDesde(listo, [i]);
}

export function alternarBandera(e: EstadoBuscaminas, i: number): EstadoBuscaminas {
    if (e.fin || e.abiertas.includes(i) || i < 0 || i >= e.filas * e.columnas) return e;
    const banderas = e.banderas.includes(i) ? e.banderas.filter((b) => b !== i) : [...e.banderas, i];
    return { ...e, banderas };
}

/** Sobre un número abierto con tantas banderas alrededor como su número: abre las demás vecinas. */
export function acorde(e: EstadoBuscaminas, i: number): EstadoBuscaminas {
    if (e.fin || !e.mapa || !e.abiertas.includes(i)) return e;
    const v = vecinos(e.filas, e.columnas, i);
    const banderas = v.filter((x) => e.banderas.includes(x)).length;
    const n = numero(e, i);
    const cerradas = v.filter((x) => !e.abiertas.includes(x) && !e.banderas.includes(x));
    if (n === 0 || banderas !== n || !cerradas.length) return e;
    return abrirDesde(e, cerradas);
}

const esIndices = (x: unknown, total: number): x is number[] =>
    Array.isArray(x) && x.every((n) => Number.isInteger(n) && n >= 0 && n < total) && new Set(x).size === x.length;

/**
 * Un estado guardado que puede haber salido de una partida: índices dentro del tablero, nada abierto y con bandera a la
 * vez, nada abierto antes de sortear, ninguna mina abierta, «ganada» con todo lo seguro abierto y «perdida» con la mina
 * que explotó.
 */
export function esEstadoBuscaminas(x: unknown): x is EstadoBuscaminas {
    if (typeof x !== "object" || x === null) return false;
    const e = x as Record<string, unknown>;
    const { filas, columnas, minas } = e;
    if (!Number.isInteger(filas) || !Number.isInteger(columnas) || !Number.isInteger(minas)) return false;
    const total = (filas as number) * (columnas as number);
    if ((filas as number) < 2 || (columnas as number) < 2 || total > 600 || (minas as number) < 1 || (minas as number) > total - 9) return false;
    if (e.mapa !== null && !(esIndices(e.mapa, total) && e.mapa.length === minas)) return false;
    if (!esIndices(e.abiertas, total) || !esIndices(e.banderas, total)) return false;
    if (e.fin !== null && e.fin !== "ganada" && e.fin !== "perdida") return false;
    const banderas = new Set(e.banderas);
    if (e.abiertas.some((i) => banderas.has(i))) return false;
    if (e.mapa === null) return e.abiertas.length === 0 && e.fin === null && e.explotada === undefined;
    // Las minas se sortean con el primer toque, que siempre abre algo: con mapa hay al menos una casilla abierta.
    const mapa = new Set(e.mapa as number[]);
    if (e.abiertas.length === 0 || e.abiertas.some((i) => mapa.has(i))) return false;
    const seguras = total - (minas as number);
    if (e.fin === null) return e.explotada === undefined && e.abiertas.length < seguras;
    if (e.fin === "ganada") return e.explotada === undefined && e.abiertas.length === seguras;
    // Perdida: explotó una mina sin bandera (con bandera no se abre) y quedaba algo seguro por abrir (si no, ya había ganado).
    return Number.isInteger(e.explotada) && mapa.has(e.explotada as number) && !banderas.has(e.explotada as number) && e.abiertas.length < seguras;
}

/** ¿El tablero es del nivel? Vale en sus dos orientaciones (el experto va en vertical en pantallas angostas). */
export function esDelNivel(e: EstadoBuscaminas, nivel: NivelBuscaminas): boolean {
    const n = NIVELES_BUSCAMINAS[nivel];
    return e.minas === n.minas && ((e.filas === n.filas && e.columnas === n.columnas) || (e.filas === n.columnas && e.columnas === n.filas));
}

/** El mismo tablero girado (filas por columnas): la casilla (f, c) pasa a (c, f). Las vecinas siguen siendo vecinas. */
export function trasponer(e: EstadoBuscaminas): EstadoBuscaminas {
    const a = (i: number) => (i % e.columnas) * e.filas + Math.floor(i / e.columnas);
    const t: EstadoBuscaminas = { ...e, filas: e.columnas, columnas: e.filas, mapa: e.mapa ? e.mapa.map(a).sort((x, y) => x - y) : null, abiertas: e.abiertas.map(a), banderas: e.banderas.map(a) };
    if (e.explotada !== undefined) t.explotada = a(e.explotada);
    return t;
}
