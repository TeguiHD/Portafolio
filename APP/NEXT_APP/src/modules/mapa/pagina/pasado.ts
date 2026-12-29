/** Lo que pasó entre dos fechas, solo o contra otro período: las filas, la lista de comunas y la tira. Sin nada del navegador. */
import { km } from "../geo";
import { num, uno, type Fila, type Indicador } from "./filas";
import type { Centros } from "./pinturas";
import { aTexto, compara, juicioCon, largoDe, type Juicio, type Periodo, type Umbral } from "./periodos";
import { enTira, type Tira } from "./tiras";
import type { Zona, Zonas } from "./zonas";

/** Un indicador de la bitácora, listo para leer. */
export interface Diaria {
    id: Indicador;
    /** Null si todavía no se mide cuánto tiene que cambiar para que importe: se muestran las dos cifras y no se juzga. */
    umbral: (Umbral & { /** En tramos más cortos que estos días, tampoco. */ dias: number }) | null;
    /** Primer y último día con dato, y desde cuál todavía puede corregirse. */
    desde: number; hasta: number; provisorio: number;
    /** De dónde salen los días que ya pasaron: no siempre es la fuente de ahora. */
    fuente: { n: string; url: string };
    /** Las comunas con una estimación en vez de una medición propia. */
    estimadas: ReadonlySet<number>;
    /** Las que la fuente no mira. */
    sinCobertura: ReadonlySet<number>;
    /** Cuándo parte el día para esta fuente. */
    dia: "chile" | "lluvia" | "utc";
    comunas: readonly number[];
    /** El resumen de una comuna en un período. Null es «no se sabe». */
    en: (comuna: number, p: Periodo) => number | null;
    /** Los días sin dato de una suma o de un máximo, que por eso pueden quedar cortos. En un promedio, siempre 0. */
    faltan: (comuna: number, p: Periodo) => number;
    /** Si en cada período midió otra estación: ahí la diferencia puede ser del lugar y no de la fecha. */
    otra?: (comuna: number, a: Periodo, b: Periodo) => boolean;
}
/** Las comunas que se pueden comparar: en las demás cambió la estación. */
const comparables = (d: Diaria, a: Periodo, b: Periodo) => (d.otra ? d.comunas.filter((c) => !d.otra!(c, a, b)) : d.comunas);
/** El umbral que vale para estos dos tramos, o null si no se puede decir «más» ni «menos». */
const umbralDe = (d: Diaria, a: Periodo, b: Periodo | null) => (b && d.umbral && Math.min(largoDe(a), largoDe(b)) >= d.umbral.dias ? d.umbral : null);
export interface ZonaDePeriodo extends Zona { /** Null cuando no se compara. */ juicio: Juicio | null }
export interface ZonasDePeriodo extends Zonas { lista: ZonaDePeriodo[] }

const entero = (v: number) => num(Math.round(v)), corto = (v: number) => (Math.abs(v) >= 10 || Number.isInteger(v) ? entero(v) : uno(v));
interface Habla { /** Cosas que se cuentan: en todo Chile se suman. El resto se compara comuna por comuna. */ cuenta?: true; una: string; varias: string; /** «con menos …». */ de: string; escribe: (v: number) => string; /** Lo mide una estación: si la comuna no tiene, hasta cuántos kilómetros sirve la de al lado. */ hasta?: number }
const HABLA: Partial<Record<Indicador, Habla>> = {
    lluvia: { una: "mm", varias: "mm", de: "lluvia", escribe: corto, hasta: 25 },
    temperatura: { una: "de máxima, en promedio", varias: "de máxima, en promedio", de: "calor", escribe: (v) => `${uno(v)}°`, hasta: 25 },
    viento: { una: "km/h de máxima, en promedio", varias: "km/h de máxima, en promedio", de: "viento", escribe: entero, hasta: 15 },
    aire: { una: "µg/m³ en promedio", varias: "µg/m³ en promedio", de: "polvo fino", escribe: entero, hasta: 8 },
    luz: { una: "cliente sin luz en la peor hora", varias: "clientes sin luz en la peor hora", de: "clientes sin luz", escribe: entero },
    fuego: { cuenta: true, una: "foco de calor", varias: "focos de calor", de: "focos", escribe: entero },
    // El mismo sismo está en todas las comunas a menos de 100 km: entre comunas no se suman.
    sismos: { una: "sismo de 4,2 o más a menos de 100 km", varias: "sismos de 4,2 o más a menos de 100 km", de: "sismos", escribe: entero },
};
/** Con qué color se pinta más y menos. Con la lluvia, menos es sequedad; en lo demás, más es lo que preocupa. */
export const CAMBIO = (id: Indicador): Record<"mas" | "menos", "agua" | "aire" | "fuego"> => (id === "lluvia" ? { mas: "agua", menos: "aire" } : { mas: "fuego", menos: "agua" });
export const deQue = (id: Indicador) => HABLA[id]?.de ?? "";
const unidad = (h: Habla, v: number) => (h.escribe(v) === "1" ? h.una : h.varias);
/** La cifra con lo mínimo para entenderla, donde la fila ya dijo de qué se habla: «43 km/h», «28,4°», «3 sismos». */
const breve = (h: Habla, v: number) => (h.escribe(v).endsWith("°") ? h.escribe(v) : `${h.escribe(v)} ${unidad(h, v).split(/ (?:de|en|sin) /)[0]!}`);

const MES = new Intl.DateTimeFormat("es-CL", { month: "long", timeZone: "UTC" });
/** «en abril de 2025», «en 2025», «el 3 de abril de 2025», «entre el 3 y el 9 de abril de 2025». */
export function enPeriodo(p: Periodo): string {
    const f = (d: number) => { const x = new Date(d * 86_400_000); return { d: x.getUTCDate(), m: MES.format(x), n: x.getUTCMonth(), y: x.getUTCFullYear() }; };
    const a = f(p.de), b = f(p.a), enteros = a.d === 1 && f(p.a + 1).d === 1, mismo = a.y === b.y;
    if (enteros && mismo && a.n === 0 && b.n === 11) return `en ${a.y}`;
    if (enteros && mismo && a.n === b.n) return `en ${a.m} de ${a.y}`;
    if (enteros) return `entre ${a.m}${mismo ? "" : ` de ${a.y}`} y ${b.m} de ${b.y}`;
    if (p.de === p.a) return `el ${a.d} de ${a.m} de ${a.y}`;
    return `entre el ${a.d}${mismo && a.n === b.n ? "" : ` de ${a.m}`}${mismo ? "" : ` de ${a.y}`} y el ${b.d} de ${b.m} de ${b.y}`;
}
const parecidoA = (p: Periodo) => { const t = enPeriodo(p); return t.startsWith("en ") ? `a ${t.slice(3)}` : t.startsWith("el ") ? `al ${t.slice(3)}` : `a lo de ${t}`; };

const SIN = "Sin datos para esas fechas";
const suma = (d: Diaria, p: Periodo) => { let s = 0, n = 0; for (const c of d.comunas) { const v = d.en(c, p); if (v !== null) { s += v; n++; } } return n ? s : null; };

/** Todo Chile. Lo que se cuenta se suma; de lo demás se dice en cuántas comunas hubo más o menos. */
export function filaDeChile(d: Diaria, a: Periodo, b: Periodo | null, centros: Centros): Fila {
    const h = HABLA[d.id]!, base = { id: d.id, tira: tiraDoble(d, a, b, centros) }, nada: Fila = { ...base, tira: null, cifra: null, unidad: SIN, nota: "" };
    if (h.cuenta) {
        const x = suma(d, a), y = b && suma(d, b);
        if (x === null) return nada;
        return { ...base, cifra: h.escribe(x), unidad: unidad(h, x), nota: !b ? "" : y === null ? `Sin datos ${enPeriodo(b)}` : `${y ? h.escribe(y!) : "Ninguno"} ${enPeriodo(b)}` };
    }
    const u = umbralDe(d, a, b);
    if (!b || !u) {
        const l = d.comunas.flatMap((c) => { const v = d.en(c, a); return v === null ? [] : [{ c, v }]; });
        if (!l.length) return nada;
        const m = l.reduce((x, y) => (y.v > x.v ? y : x));
        return { ...base, cifra: h.escribe(m.v), unidad: unidad(h, m.v), nota: `${m.v > 0 || d.id === "temperatura" ? `Lo más alto, en ${centros.get(m.c)?.n ?? ""}` : "En ninguna comuna"}${b && d.umbral ? `. Para comparar hacen falta ${d.umbral.dias} días` : ""}` };
    }
    const l = comparables(d, a, b), r = compara(d.en, d.faltan, l, a, b, u), hay = r.cuadros.length, otras = l.length < d.comunas.length ? d.comunas.filter((c) => !l.includes(c) && d.en(c, a) !== null && d.en(c, b) !== null).length : 0;
    if (!hay) return nada;
    const mas = r.mas > r.menos, [gana, pierde] = mas ? [r.mas, r.menos] : [r.menos, r.mas];
    const resto = [`Con ${mas ? "menos" : "más"}, ${num(pierde)}`, `Parecido, ${num(r.parecido)}`, otras ? `Con otra estación, ${num(otras)}` : "", r.sin ? `Sin datos completos, ${num(r.sin)}` : ""].filter(Boolean);
    return { ...base, cifra: num(gana), unidad: `de ${num(hay)} comunas con ${mas ? "más" : "menos"} ${h.de}`, nota: resto.join(". ") };
}

/** La comuna más cercana con medición en los dos períodos o, si no hay, en el primero. Es lo que se midió allá, no una estimación de acá. */
function alLado(d: Diaria, comuna: number, a: Periodo, b: Periodo | null, centros: Centros): { c: number; dice: string } | null {
    const hasta = HABLA[d.id]!.hasta, yo = centros.get(comuna);
    if (!hasta || !yo) return null;
    const l = d.comunas.flatMap((c) => { const s = c === comuna ? undefined : centros.get(c), k = s ? km(yo.la, yo.lo, s.la, s.lo) : Infinity; return k <= hasta && d.en(c, a) !== null ? [{ c, k, n: s!.n, ambos: !b || d.en(c, b) !== null }] : []; })
        .sort((x, y) => Number(y.ambos) - Number(x.ambos) || x.k - y.k)[0];
    return l ? { c: l.c, dice: `Medido en ${l.n}, a unos ${Math.max(1, Math.round(l.k))} km` } : null;
}

/** Una comuna. La tira sigue siendo la de todo Chile. */
export function filaDeLugar(d: Diaria, comuna: number, a: Periodo, b: Periodo | null, tira: Tira | null, centros: Centros): Fila {
    if (d.en(comuna, a) === null) {
        const otra = alLado(d, comuna, a, b, centros);
        if (otra) { const f = filaDeLugar(d, otra.c, a, b, tira, centros); return { ...f, nota: [otra.dice, f.nota].filter(Boolean).join(". ") }; }
    }
    const h = HABLA[d.id]!, x = d.en(comuna, a), y = b && d.en(comuna, b), otra = !!b && !!d.otra?.(comuna, a, b), u = otra ? null : umbralDe(d, a, b);
    if (x === null) return { id: d.id, cifra: null, unidad: d.sinCobertura.has(comuna) ? "Esta fuente no cubre la comuna" : SIN, nota: "", tira };
    let nota = "";
    const f = d.faltan(comuna, a), g = b ? d.faltan(comuna, b) : 0;
    if (b && y === null) nota = `Sin datos ${enPeriodo(b)}`;
    else if (b) {
        const j = u && juicioCon(x, y!, u, { a: f, b: g, largo: largoDe(a) }), antes = `${breve(h, y!)}${g ? ` con ${g} ${g === 1 ? "día" : "días"} sin dato` : ""}`;
        nota = !j ? `${enPeriodo(b).replace(/^e/, "E")}, ${antes}` : `${j === "parecido" ? `Parecido ${parecidoA(b)}` : `${j === "mas" ? "Más" : "Menos"} que ${enPeriodo(b)}`}: ${antes}`;
    }
    nota = [nota, otra && y !== null ? "Midió otra estación: no se puede comparar" : "", f ? `${f === 1 ? "Falta" : "Faltan"} ${f} de ${largoDe(a)} días` : "", d.estimadas.has(comuna) ? "Estimado con las estaciones vecinas" : ""].filter(Boolean).join(". ");
    return { id: d.id, cifra: h.escribe(x), unidad: h.escribe(x).endsWith("°") ? h.varias : unidad(h, x), nota, tira };
}

/** Qué comunas encender: las que cambiaron, de la que más a la que menos; sin comparar, las que tuvieron algo. Null si no hay dato. */
export function zonasDePeriodo(d: Diaria, a: Periodo, b: Periodo | null, centros: Centros): ZonasDePeriodo | null {
    const h = HABLA[d.id]!, l: { c: number; v: number; dice: string; juicio: Juicio | null }[] = [];
    const u = umbralDe(d, a, b);
    let hay = 0;
    if (b && u) for (const q of compara(d.en, d.faltan, comparables(d, a, b), a, b, u).cuadros) { hay++; if (q.juicio !== "parecido") l.push({ c: q.comuna, v: Math.abs(q.a - q.b), dice: `${breve(h, q.a)}, antes ${h.escribe(q.b)}`, juicio: q.juicio }); }
    else for (const c of d.comunas) { const v = d.en(c, a); if (v === null) continue; hay++; if (v > 0) l.push({ c, v, dice: breve(h, v), juicio: null }); }
    if (!hay) return null;
    const lista = l.flatMap(({ c, ...x }) => { const s = centros.get(c); return s ? [{ comuna: c, n: s.n, la: s.la, lo: s.lo, ...x }] : []; }).sort((x, y) => y.v - x.v || (x.n < y.n ? -1 : 1)), tope = lista[0]?.v || 1;
    return { regla: u ? `Con ${breve(h, u.absoluto)}${u.relativo ? ` y ${entero(u.relativo * 100)} %` : ""} o más de diferencia` : `Con ${h.de}`, lista: lista.map(({ v, ...x }) => ({ ...x, peso: Math.sqrt(v / tope) })) };
}

/** Chile de norte a sur en los dos períodos, con la misma escala. En cada tramo, el promedio de sus comunas; lo que se cuenta, la suma. */
export function tiraDoble(d: Diaria, a: Periodo, b: Periodo | null, centros: Centros, tramos = 78): Extract<Tira, { forma: "doble" }> {
    const cuenta = HABLA[d.id]!.cuenta, junta = (p: Periodo) => {
        const s = Array<number>(tramos).fill(0), n = Array<number>(tramos).fill(0);
        for (const c of d.comunas) { const x = centros.get(c), v = x && d.en(c, p); if (!x || v === null || v === undefined) continue; const i = Math.min(tramos - 1, Math.floor(enTira(x.la) * tramos)); s[i]! += v; n[i]!++; }
        return s.map((v, i) => (n[i] ? (cuenta ? v : v / n[i]!) : null));
    };
    const x = junta(a), y = b && junta(b), todo = [...x, ...(y ?? [])].filter((v) => v !== null);
    return { forma: "doble", a: x, b: y, min: Math.min(...todo), max: Math.max(...todo) };
}

/** Las fechas de la dirección y de los campos. */
export type Contra = "anio" | "antes" | "nada";
export interface Fechas { de: string; a: string; contra: Contra }
/** Los atajos del panel, hasta el último día con dato. */
export function atajos(hasta: number): { id: string; n: string; de: string; a: string }[] {
    const f = new Date(hasta * 86_400_000), y = f.getUTCFullYear(), m = f.getUTCMonth(), dia = (yy: number, mm: number, dd: number) => new Date(Date.UTC(yy, mm, dd)).toISOString().slice(0, 10), a = aTexto(hasta);
    return [{ id: "semana", n: "7 días", de: aTexto(hasta - 6), a }, { id: "mes", n: "Este mes", de: dia(y, m, 1), a }, { id: "anio", n: "Este año", de: dia(y, 0, 1), a }];
}
