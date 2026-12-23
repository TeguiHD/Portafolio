/**
 * Cuatro en línea: reglas y bot, sin DOM. Tablero de 7 columnas por 6 filas; 0 es la persona y 1 el bot.
 *
 * La partida se guarda como la lista de columnas jugadas: así se valida, se deshace y se guarda sin más.
 *
 * El bot es negamax con poda alfa-beta sobre tableros de bits, con profundización iterativa (cada profundidad
 * terminada informa su mejor jugada, y si se acaba el tiempo vale la última), columnas desde el centro y una tabla de
 * transposición. Los tableros de bits caben en dos enteros de 32 bits (BigInt sería mucho más lento):
 * cada columna usa 8 bits (6 filas y 2 de relleno, siempre en 0, que impiden que una línea salte de columna); las
 * columnas 0 a 3 van en la mitad baja y las 4 a 6 en la alta. La casilla (columna c, fila r) es el bit 8c + r del
 * número de 56 bits que forman las dos mitades, así que los desplazamientos de 1 (vertical), 8 (horizontal), 7 y 9
 * (diagonales) recorren las líneas.
 */
export type NivelCuatro = "facil" | "medio" | "dificil";
export interface EstadoCuatro { jugadas: number[]; empieza: 0 | 1 }
export type ResultadoCuatro = { fin: false } | { fin: true; ganador: 0 | 1 | null; linea?: [number, number][] };

export const COLUMNAS = 7;
export const FILAS = 6;

/**
 * `margen`: cuánto peor que la mejor puede ser una jugada para que el bot la elija igual (una amenaza vale 4, una ficha en
 * el centro 1). Sin él jugaba siempre al centro: es apenas mejor, pero siempre lo es.
 */
export const NIVELES_CUATRO: Record<NivelCuatro, Pick<OpcionesBusqueda, "profundidad" | "limiteMs" | "error" | "margen" | "apertura">> = {
    facil: { profundidad: 2, error: 0.15, margen: 3 },
    medio: { profundidad: 6, margen: 2 },
    dificil: { limiteMs: 1500, margen: 1, apertura: { fichas: 4, profundidad: 6, margen: 2 } },
};

// ── Reglas (sobre una grilla: es lo claro para validar y para devolver la línea ganadora) ──────────────────────

/** grilla[c][r]: la ficha de la columna c en la fila r (0 abajo), o undefined. */
type Grilla = (0 | 1)[][];

const DIRECCIONES: [number, number][] = [[1, 0], [0, 1], [1, 1], [1, -1]];

function lineaDesde(g: Grilla, c: number, r: number): [number, number][] | null {
    const f = g[c][r];
    const en = (x: number, y: number) => x >= 0 && x < COLUMNAS && y >= 0 && g[x][y] === f;
    for (const [dc, dr] of DIRECCIONES) {
        let x = c, y = r;
        while (en(x - dc, y - dr)) { x -= dc; y -= dr; }
        const linea: [number, number][] = [];
        while (en(x, y)) { linea.push([x, y]); x += dc; y += dr; }
        if (linea.length >= 4) return linea;
    }
    return null;
}

/** Repite la partida. Lanza si alguna jugada no se podía hacer (columna inexistente o llena, o partida terminada). */
function reproducir(e: EstadoCuatro): { grilla: Grilla; resultado: ResultadoCuatro } {
    const grilla: Grilla = Array.from({ length: COLUMNAS }, () => []);
    let resultado: ResultadoCuatro = { fin: false };
    e.jugadas.forEach((c, i) => {
        if (resultado.fin) throw new Error("La partida ya terminó");
        if (!Number.isInteger(c) || c < 0 || c >= COLUMNAS || grilla[c].length >= FILAS) throw new Error(`Jugada no permitida: ${c}`);
        const ficha = ((e.empieza + i) % 2) as 0 | 1;
        grilla[c].push(ficha);
        const linea = lineaDesde(grilla, c, grilla[c].length - 1);
        if (linea) resultado = { fin: true, ganador: ficha, linea };
        else if (i === COLUMNAS * FILAS - 1) resultado = { fin: true, ganador: null };
    });
    return { grilla, resultado };
}

export function nuevaPartida(empieza: 0 | 1): EstadoCuatro {
    return { jugadas: [], empieza };
}

export function resultado(e: EstadoCuatro): ResultadoCuatro {
    return reproducir(e).resultado;
}

export function espaciosLibres(e: EstadoCuatro, columna: number): number {
    return FILAS - e.jugadas.filter((c) => c === columna).length;
}

export function legales(e: EstadoCuatro): number[] {
    const { grilla, resultado: r } = reproducir(e);
    if (r.fin) return [];
    return grilla.flatMap((col, c) => (col.length < FILAS ? [c] : []));
}

export function soltar(e: EstadoCuatro, columna: number): EstadoCuatro {
    const siguiente = { jugadas: [...e.jugadas, columna], empieza: e.empieza };
    reproducir(siguiente);
    return siguiente;
}

export function esEstadoCuatro(x: unknown): x is EstadoCuatro {
    if (typeof x !== "object" || x === null) return false;
    const e = x as Record<string, unknown>;
    if ((e.empieza !== 0 && e.empieza !== 1) || !Array.isArray(e.jugadas)) return false;
    try {
        reproducir(e as unknown as EstadoCuatro);
        return true;
    } catch {
        return false;
    }
}

// ── Tableros de bits ────────────────────────────────────────────────────────────────────────────────────────────

const TABLERO_BAJO = 0x3f3f3f3f; // las 6 filas de las columnas 0 a 3
const TABLERO_ALTO = 0x003f3f3f; // las de las columnas 4 a 6
const FONDO_BAJO = 0x01010101;
const FONDO_ALTO = 0x00010101;
const CENTRO_BAJO = 0x3f000000; // la columna 3

/**
 * Las casillas que completarían cuatro para quien tiene las fichas (bajo, alto), en la mitad baja o en la alta.
 * Puede incluir casillas ocupadas o fuera del tablero: quien llama las cruza con las vacías.
 */
function ganadorasBajo(b: number, a: number): number {
    let r = (b << 1) & (b << 2) & (b << 3);
    for (let s = 7; s <= 9; s++) {
        const i1 = b << s, i2 = b << (2 * s), i3 = b << (3 * s);
        const d1 = (b >>> s) | (a << (32 - s)), d2 = (b >>> (2 * s)) | (a << (32 - 2 * s)), d3 = (b >>> (3 * s)) | (a << (32 - 3 * s));
        r |= (i1 & i2 & (i3 | d1)) | (d1 & d2 & (i1 | d3));
    }
    return r;
}

function ganadorasAlto(b: number, a: number): number {
    let r = ((a << 1) | (b >>> 31)) & ((a << 2) | (b >>> 30)) & ((a << 3) | (b >>> 29));
    for (let s = 7; s <= 9; s++) {
        const i1 = (a << s) | (b >>> (32 - s)), i2 = (a << (2 * s)) | (b >>> (32 - 2 * s)), i3 = (a << (3 * s)) | (b >>> (32 - 3 * s));
        const d1 = a >>> s, d2 = a >>> (2 * s), d3 = a >>> (3 * s);
        r |= (i1 & i2 & (i3 | d1)) | (d1 & d2 & (i1 | d3));
    }
    return r;
}

function bits(x: number): number {
    x -= (x >>> 1) & 0x55555555;
    x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
    return (Math.imul((x + (x >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24);
}

/** La columna de un bit de «jugables» (hay a lo más uno por columna). */
const columnaDe = (bajo: number, alto: number) => (bajo ? (31 - Math.clz32(bajo & -bajo)) >> 3 : 4 + ((31 - Math.clz32(alto & -alto)) >> 3));

// ── Búsqueda ────────────────────────────────────────────────────────────────────────────────────────────────────

/** Ganar con la ficha número n vale GANAR − n: antes es mejor. Es propio de la posición, así que sirve en la tabla. */
const GANAR = 1000;
const DECIDIDO = GANAR - COLUMNAS * FILAS;
const ORDEN = [3, 2, 4, 1, 5, 0, 6];

const BITS_TABLA = 19;
const TAM_TABLA = 1 << BITS_TABLA;
let tabla: { bajo: Int32Array; alto: Int32Array; prof: Uint8Array; tipo: Uint8Array; valor: Int16Array; jugada: Int8Array } | null = null;
const EXACTO = 1, MINIMO = 2, MAXIMO = 3;

let nodos = 0;
let plazo = Infinity;
let cortado = false;
let reloj: () => number = () => performance.now();

/** Valor de una posición sin resolver para quien mueve: amenazas propias menos ajenas, y fichas en el centro. */
function evaluar(cb: number, ca: number, mb: number, ma: number): number {
    const vb = TABLERO_BAJO & ~mb, va = TABLERO_ALTO & ~ma;
    const ob = cb ^ mb, oa = ca ^ ma;
    const propias = bits(ganadorasBajo(cb, ca) & vb) + bits(ganadorasAlto(cb, ca) & va);
    const ajenas = bits(ganadorasBajo(ob, oa) & vb) + bits(ganadorasAlto(ob, oa) & va);
    return 4 * (propias - ajenas) + bits(cb & CENTRO_BAJO) - bits(ob & CENTRO_BAJO);
}

/**
 * Negamax desde quien mueve: (cb, ca) son sus fichas, (mb, ma) todas las ocupadas, n cuántas hay.
 * Antes de mirar jugadas: si puede ganar ya, gana; si el rival amenaza en dos casillas, pierde; si en una, tapa.
 */
function negamax(cb: number, ca: number, mb: number, ma: number, n: number, prof: number, alfa: number, beta: number): number {
    if ((++nodos & 4095) === 0 && reloj() > plazo) cortado = true;
    if (cortado) return 0;
    if (n === COLUMNAS * FILAS) return 0;

    const jb = (mb + FONDO_BAJO) & TABLERO_BAJO, ja = (ma + FONDO_ALTO) & TABLERO_ALTO;
    if ((ganadorasBajo(cb, ca) & jb) | (ganadorasAlto(cb, ca) & ja)) return GANAR - (n + 1);
    const ob = cb ^ mb, oa = ca ^ ma;
    const tb = ganadorasBajo(ob, oa) & jb, ta = ganadorasAlto(ob, oa) & ja;
    let forzada = -1;
    if (tb | ta) {
        if (bits(tb) + bits(ta) > 1) return -(GANAR - (n + 2));
        forzada = columnaDe(tb, ta);
    }
    if (prof === 0) return evaluar(cb, ca, mb, ma);

    const t = tabla!;
    const kb = (cb + mb) | 0, ka = (ca + ma) | 0; // única por posición: dentro de cada columna no hay acarreo
    const h = (Math.imul(kb, 0x9e3779b1) ^ Math.imul(ka, 0x85ebca77)) >>> (32 - BITS_TABLA);
    let delaTabla = -1;
    if (t.prof[h] && t.bajo[h] === kb && t.alto[h] === ka) {
        delaTabla = t.jugada[h];
        if (t.prof[h] - 1 >= prof) {
            const v = t.valor[h];
            if (t.tipo[h] === EXACTO) return v;
            if (t.tipo[h] === MINIMO && v > alfa) alfa = v;
            else if (t.tipo[h] === MAXIMO && v < beta) beta = v;
            if (alfa >= beta) return v;
        }
    }

    const alfaInicial = alfa;
    let mejor = -Infinity, mejorJugada = -1;
    for (let k = -1; k < COLUMNAS; k++) {
        const c = k < 0 ? delaTabla : ORDEN[k];
        if (c < 0 || (k >= 0 && c === delaTabla)) continue;
        if (forzada >= 0 && c !== forzada) continue;
        let nb = mb, na = ma;
        if (c < 4) { if (!(jb & (0xff << (8 * c)))) continue; nb = mb | (mb + (1 << (8 * c))); }
        else { if (!(ja & (0xff << (8 * (c - 4))))) continue; na = ma | (ma + (1 << (8 * (c - 4)))); }
        const v = -negamax(ob, oa, nb, na, n + 1, prof - 1, -beta, -alfa);
        if (cortado) return 0;
        if (v > mejor) { mejor = v; mejorJugada = c; }
        if (v > alfa) alfa = v;
        if (alfa >= beta) break;
    }

    t.bajo[h] = kb; t.alto[h] = ka; t.prof[h] = prof + 1; t.valor[h] = mejor; t.jugada[h] = mejorJugada;
    t.tipo[h] = mejor <= alfaInicial ? MAXIMO : mejor >= beta ? MINIMO : EXACTO;
    return mejor;
}

export interface OpcionesBusqueda {
    profundidad?: number;
    limiteMs?: number;
    /** Probabilidad de jugar al azar en vez de buscar (los errores del nivel fácil). */
    error?: number;
    /** Cuánto peor que la mejor puede ser la jugada elegida (0: solo entre las que empatan). */
    margen?: number;
    /**
     * Con menos de `fichas` en el tablero manda esto. Pensando un segundo y medio, a quien abre en el centro (casi todos) le
     * respondía siempre ahí mismo; y cuánto variaba dependía de lo rápido del equipo.
     */
    apertura?: { fichas: number; profundidad: number; margen: number };
    azar?: () => number;
    alInformar?: (columna: number, profundidad: number) => void;
    /** Solo para pruebas. */
    ahora?: () => number;
}

export function buscar(e: EstadoCuatro, o: OpcionesBusqueda): number {
    const jugadas = legales(e);
    if (jugadas.length === 0) throw new Error("La partida terminó");
    const azar = o.azar ?? Math.random;
    const alAzar = (lista: number[]) => lista[Math.min(lista.length - 1, Math.floor(azar() * lista.length))];
    if (jugadas.length === 1) return jugadas[0];
    if (o.error && azar() < o.error) return alAzar(jugadas);

    reloj = o.ahora ?? (() => performance.now());
    plazo = o.limiteMs ? reloj() + o.limiteMs : Infinity;
    cortado = false;
    nodos = 0;
    if (!tabla) {
        tabla = { bajo: new Int32Array(TAM_TABLA), alto: new Int32Array(TAM_TABLA), prof: new Uint8Array(TAM_TABLA), tipo: new Uint8Array(TAM_TABLA), valor: new Int16Array(TAM_TABLA), jugada: new Int8Array(TAM_TABLA) };
    } else {
        tabla.prof.fill(0);
    }

    // De la lista de jugadas a los tableros de bits de quien mueve.
    let cb = 0, ca = 0, mb = 0, ma = 0;
    for (const c of e.jugadas) {
        cb ^= mb; ca ^= ma;
        if (c < 4) mb |= mb + (1 << (8 * c)); else ma |= ma + (1 << (8 * (c - 4)));
    }
    const n = e.jugadas.length;
    const tras = (c: number) => {
        const nb = c < 4 ? mb | (mb + (1 << (8 * c))) : mb;
        const na = c < 4 ? ma : ma | (ma + (1 << (8 * (c - 4))));
        return { cb: cb ^ mb, ca: ca ^ ma, nb, na };
    };

    // Ganar en una no necesita búsqueda.
    const jb = (mb + FONDO_BAJO) & TABLERO_BAJO, ja = (ma + FONDO_ALTO) & TABLERO_ALTO;
    const gb = ganadorasBajo(cb, ca) & jb, ga = ganadorasAlto(cb, ca) & ja;
    if (gb | ga) {
        const ganan = ORDEN.filter((c) => (c < 4 ? gb & (0xff << (8 * c)) : ga & (0xff << (8 * (c - 4)))));
        const c = alAzar(ganan);
        o.alInformar?.(c, 1);
        return c;
    }

    const abre = o.apertura && n < o.apertura.fichas ? o.apertura : null;
    const margen = (abre ?? o).margen ?? 0;
    /**
     * Entre las que quedan a `margen` de la mejor, más seguido las mejores. Si la partida ya está decidida no se varía: quien
     * va ganando gana cuanto antes y quien va perdiendo resiste lo más posible.
     */
    const elegir = (notas: { c: number; v: number }[], mejor: number) => {
        const tope = Math.abs(mejor) >= DECIDIDO ? 0 : margen;
        const buenas = notas.filter((x) => x.v >= mejor - tope), pesos = buenas.map((x) => 1 / (1 + mejor - x.v));
        let tiro = azar() * pesos.reduce((a, b) => a + b, 0);
        return buenas[Math.max(0, pesos.findIndex((p) => (tiro -= p) < 0))].c;
    };
    const maxProf = Math.min((abre ?? o).profundidad ?? COLUMNAS * FILAS, COLUMNAS * FILAS - n);
    let elegida = ORDEN.find((c) => jugadas.includes(c))!;
    let orden = ORDEN.filter((c) => jugadas.includes(c));
    for (let prof = 1; prof <= maxProf; prof++) {
        let mejor = -Infinity;
        const notas: { c: number; v: number }[] = [];
        for (const c of orden) {
            const s = tras(c);
            // Ventana desde «mejor − margen − 1»: las que se pueden elegir salen con su valor exacto.
            const v = -negamax(s.cb, s.ca, s.nb, s.na, n + 1, prof - 1, -Infinity, mejor === -Infinity ? Infinity : -(mejor - margen - 1));
            if (cortado) break;
            notas.push({ c, v });
            if (v > mejor) mejor = v;
        }
        if (cortado) break;
        elegida = elegir(notas, mejor);
        o.alInformar?.(elegida, prof);
        // La próxima vuelta mira primero la mejor, no la elegida: así la poda corta antes.
        orden = [...notas].sort((a, b) => b.v - a.v).map((x) => x.c);
        if (Math.abs(mejor) >= DECIDIDO) break;
    }
    return elegida;
}
