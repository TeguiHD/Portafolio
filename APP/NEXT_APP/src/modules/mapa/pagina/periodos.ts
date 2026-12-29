/** Fechas y comparaciones sobre la bitácora diaria. Los días van contados desde 1970, en el calendario de Chile. */
export interface Periodo { /** Los dos días entran. */ de: number; a: number }
/** Un valor por comuna y día. Null es «no se sabe», nunca cero. */
export type Valor = (comuna: number, dia: number) => number | null;

const DIA = 86_400_000;
/** «2026-04-30» a día. Null si no es una fecha de verdad: el 31 de abril no existe. */
export function aDia(texto: string): number | null {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
    if (!m) return null;
    const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return aTexto(t / DIA) === texto ? t / DIA : null;
}
export const aTexto = (dia: number) => new Date(dia * DIA).toISOString().slice(0, 10);
export const largoDe = (p: Periodo) => p.a - p.de + 1;

/** El mismo tramo del calendario, `n` años antes. El 29 de febrero cae al 28 si ese año no lo tuvo. */
export function aniosAntes(p: Periodo, n: number): Periodo {
    const mueve = (dia: number) => { const f = new Date(dia * DIA), y = f.getUTCFullYear() - n, m = f.getUTCMonth(), ultimo = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); return Date.UTC(y, m, Math.min(f.getUTCDate(), ultimo)) / DIA; };
    const de = mueve(p.de), a = mueve(p.a), f = new Date(p.a * DIA);
    // Febrero completo se compara con febrero completo, también si el otro fue bisiesto.
    const finDeFebrero = f.getUTCMonth() === 1 && new Date((p.a + 1) * DIA).getUTCDate() === 1;
    return { de, a: finDeFebrero ? Date.UTC(f.getUTCFullYear() - n, 2, 0) / DIA : a };
}
/** Los mismos días justo antes. Un mes completo se compara con el mes completo anterior. */
export function justoAntes(p: Periodo): Periodo {
    const de = new Date(p.de * DIA), sigue = new Date((p.a + 1) * DIA);
    if (de.getUTCDate() === 1 && sigue.getUTCDate() === 1) {
        const meses = (sigue.getUTCFullYear() - de.getUTCFullYear()) * 12 + sigue.getUTCMonth() - de.getUTCMonth();
        return { de: Date.UTC(de.getUTCFullYear(), de.getUTCMonth() - meses, 1) / DIA, a: p.de - 1 };
    }
    return { de: p.de - largoDe(p), a: p.de - 1 };
}

export type Modo = "suma" | "promedio" | "mayor";
/** Con menos de estos días con dato, o con un hueco de tantos seguidos, no se da cifra. */
export const COBERTURA = 0.9, HUECO = 5;
/**
 * Resume un período en una comuna. Los huecos no caen al azar: una estación suele fallar justo en el temporal, y en un año el 10 % es un mes de invierno.
 * El tope de cinco días seguidos es el de la guía de prácticas climatológicas (OMM-N.º 100, 4.8.4) para promedios. A una suma esa guía le pide todos los
 * días: aquí se acepta con pocos huecos, y la página dice cuántos días faltan.
 */
export function resume(v: Valor, comuna: number, p: Periodo, modo: Modo): number | null {
    let n = 0, s = 0, m = -Infinity, hueco = 0;
    for (let d = p.de; d <= p.a; d++) { const x = v(comuna, d); if (x === null) { if (++hueco >= HUECO) return null; continue; } hueco = 0; n++; s += x; if (x > m) m = x; }
    if (!n || n < largoDe(p) * COBERTURA) return null;
    return modo === "suma" ? s : modo === "promedio" ? s / n : m;
}

/** Cuántos días del período no tienen dato. */
export function faltan(v: Valor, comuna: number, p: Periodo): number { let n = 0; for (let d = p.de; d <= p.a; d++) if (v(comuna, d) === null) n++; return n; }

/** Cuánto hay que diferir para decir «más» o «menos»: las dos cosas a la vez. Bajo eso es «parecido». */
export interface Umbral { absoluto: number; relativo: number }
export type Juicio = "mas" | "menos" | "parecido";
export function juzga(a: number, b: number, u: Umbral): Juicio {
    const d = a - b;
    return Math.abs(d) < u.absoluto || Math.abs(d) < Math.max(Math.abs(a), Math.abs(b)) * u.relativo ? "parecido" : d > 0 ? "mas" : "menos";
}
/** Desde cuántos días lo que esconden unos pocos huecos es chico: en un año, 19 de cada 20 casos pierden 2,3 % o menos; en un mes, uno de cada cinco pierde más de 20 %. */
export const LARGO = 90;
/**
 * El juicio cuando a una suma le faltan días. Un día sin dato solo puede sumar: si el que quedó corto es el menor, o salen parecidos, la diferencia podría
 * ser justo lo que no se midió, y no se dice nada. Si el que quedó corto ya es el mayor, sí.
 */
export function juicioCon(a: number, b: number, u: Umbral, f: { a: number; b: number; largo: number }): Juicio | null {
    const j = juzga(a, b, u);
    if (f.largo >= LARGO) return j;
    return (j !== "mas" && f.a) || (j !== "menos" && f.b) ? null : j;
}
export interface Cuadro { comuna: number; a: number; b: number; juicio: Juicio }
export interface Balance { cuadros: Cuadro[]; mas: number; menos: number; parecido: number; /** Comunas sin todos los datos que hacen falta en alguno de los dos períodos. */ sin: number }
/**
 * Todas las comunas, un período contra otro. `en` da el resumen de una comuna y `falta`, sus días sin dato. En un tramo corto entran solo las que tienen
 * todos los días en los dos: contar los «más» de las que tienen huecos y callar sus «menos» cargaría el conteo hacia un lado.
 */
export function compara(en: (comuna: number, p: Periodo) => number | null, falta: (comuna: number, p: Periodo) => number, comunas: readonly number[], a: Periodo, b: Periodo, u: Umbral): Balance {
    const r: Balance = { cuadros: [], mas: 0, menos: 0, parecido: 0, sin: 0 }, corto = largoDe(a) < LARGO;
    for (const c of comunas) {
        const x = en(c, a), y = en(c, b);
        if (x === null || y === null || (corto && (falta(c, a) || falta(c, b)))) { r.sin++; continue; }
        const juicio = juzga(x, y, u); r[juicio]++; r.cuadros.push({ comuna: c, a: x, b: y, juicio });
    }
    return r;
}

/** El mismo tramo del calendario en cada año desde `primero`, del más viejo al elegido. */
export function anioPorAnio(v: Valor, comuna: number, p: Periodo, modo: Modo, primero: number): { anio: number; valor: number | null }[] {
    const este = new Date(p.a * DIA).getUTCFullYear(), r: { anio: number; valor: number | null }[] = [];
    for (let y = primero; y <= este; y++) r.push({ anio: y, valor: resume(v, comuna, y === este ? p : aniosAntes(p, este - y), modo) });
    return r;
}
/** Qué lugar ocupa el último año entre los que tienen dato: 1 es el mayor. Null si falta el suyo o no hay con qué comparar. */
export function lugarDe(l: { valor: number | null }[]): { lugar: number; de: number } | null {
    const x = l.at(-1)?.valor, hay = l.filter((y) => y.valor !== null);
    return x === null || x === undefined || hay.length < 3 ? null : { lugar: 1 + hay.filter((y) => y.valor! > x).length, de: hay.length };
}
