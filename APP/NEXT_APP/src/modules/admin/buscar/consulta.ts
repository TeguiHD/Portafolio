/** Lo que se le pide al buscador del panel, leído como se dice: «pagos de noviembre sobre 100 mil». Puro: se prueba sin base. */
export const TIPOS = {
    apunte: "Apuntes", cliente: "Clientes", propuesta: "Propuestas", contrato: "Contratos", oportunidad: "Oportunidades", pago: "Pagos", gasto: "Gastos",
    mensaje: "Mensajes", postulacion: "Postulaciones", oferta: "Ofertas de trabajo", movimiento: "Movimientos",
} as const;
export type Tipo = keyof typeof TIPOS;
export const esTipo = (v: string): v is Tipo => Object.hasOwn(TIPOS, v);

export interface Consulta {
    /** Lo que tiene que aparecer, sin tildes y en minúsculas. Lo que iba entre comillas queda junto. */
    palabras: string[];
    tipos: Tipo[]; etiquetas: string[];
    /** Días de Chile, ambos incluidos (AAAA-MM-DD). */
    desde?: string; hasta?: string;
    min?: number; max?: number;
    /** Los filtros que se entendieron, para mostrarlos. */
    dicho: string[];
}

export const sinTildes = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const TOPE_TEXTO = 160, TOPE_PALABRAS = 8;
/** Singular y plural de cada tipo. En plural filtra donde esté; en singular, solo si va primero («pago naceti»). */
const NOMBRES: Record<Tipo, [singular: string[], plural: string[]]> = {
    apunte: [["apunte", "nota"], ["apuntes", "notas"]], cliente: [["cliente"], ["clientes"]], propuesta: [["propuesta", "cotizacion"], ["propuestas", "cotizaciones"]],
    contrato: [["contrato"], ["contratos"]], oportunidad: [["oportunidad", "negocio"], ["oportunidades", "negocios"]], pago: [["pago", "cobro"], ["pagos", "cobros"]],
    gasto: [["gasto"], ["gastos"]], mensaje: [["mensaje", "correo"], ["mensajes", "correos"]], postulacion: [["postulacion"], ["postulaciones"]],
    oferta: [["oferta", "vacante"], ["ofertas", "vacantes"]], movimiento: [["movimiento", "transaccion"], ["movimientos", "transacciones"]],
};
/** El tipo que nombra una palabra, en singular o plural («contrato»), o null. */
export const tipoDicho = (p: string): Tipo | null => (Object.keys(NOMBRES) as Tipo[]).find((k) => NOMBRES[k].some((l) => l.includes(p))) ?? null;
const CONECTORES = new Set("a al con de del desde el en entre hasta la las lo los mi mis o para por que un una y".split(" "));
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const MES = `(?:${MESES.join("|")}|setiembre)`;
const nMes = (m: string) => (m === "setiembre" ? 9 : MESES.indexOf(m) + 1);

const dos = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => d.toISOString().slice(0, 10);
const dia = (a: number, m: number, d: number) => { const f = new Date(Date.UTC(a, m - 1, d)); return f.getUTCMonth() === m - 1 && f.getUTCDate() === d ? iso(f) : null; };
const mas = (fecha: string, dias: number) => iso(new Date(Date.parse(`${fecha}T00:00:00Z`) + dias * 86_400_000));
const mesEntero = (a: number, m: number): [string, string] => [`${a}-${dos(m)}-01`, iso(new Date(Date.UTC(a, m, 0)))];

type Rango = [string, string] | null;
/** Cada forma de decir una fecha: lo que calza se saca del texto. Van de la más larga a la más corta. */
const FECHAS: [RegExp, (g: string[], hoy: string) => Rango][] = [
    [/\b(?:los )?ultim[oa]s (\d{1,3}) dias\b/, ([n], hoy) => (+n! ? [mas(hoy, 1 - +n!), hoy] : null)],
    [/\b(?:la )?semana pasada\b/, (_, hoy) => { const l = lunes(hoy); return [mas(l, -7), mas(l, -1)]; }],
    [/\besta semana\b/, (_, hoy) => [lunes(hoy), hoy]],
    [/\b(?:el )?mes pasado\b/, (_, hoy) => { const [a, m] = hoy.split("-").map(Number) as [number, number]; return m === 1 ? mesEntero(a - 1, 12) : mesEntero(a, m - 1); }],
    [/\beste mes\b/, (_, hoy) => mesEntero(+hoy.slice(0, 4), +hoy.slice(5, 7))],
    [/\b(?:el )?ano pasado\b/, (_, hoy) => { const a = +hoy.slice(0, 4) - 1; return [`${a}-01-01`, `${a}-12-31`]; }],
    [/\beste ano\b/, (_, hoy) => [`${hoy.slice(0, 4)}-01-01`, `${hoy.slice(0, 4)}-12-31`]],
    [/\bayer\b/, (_, hoy) => [mas(hoy, -1), mas(hoy, -1)]],
    [/\bhoy\b/, (_, hoy) => [hoy, hoy]],
    [new RegExp(`\\b(\\d{1,2}) de (${MES})(?: (?:de(?:l)? )?(20\\d\\d))?\\b`), ([d, m, a], hoy) => unDia(a ? +a : null, nMes(m!), +d!, hoy)],
    [/(?<![\d/-])(\d{1,2})[/-](\d{1,2})(?:[/-](20\d\d))?(?![\d/-])/, ([d, m, a], hoy) => (+m! >= 1 && +m! <= 12 ? unDia(a ? +a : null, +m!, +d!, hoy) : null)],
    [new RegExp(`\\b(${MES})(?: (?:de(?:l)? )?(20\\d\\d))?\\b`), ([m, a], hoy) => { const n = nMes(m!); return mesEntero(a ? +a : +hoy.slice(0, 4) - (n > +hoy.slice(5, 7) ? 1 : 0), n); }],
    [/(?<![\d./$-])(20[12]\d)(?![\d./-])/, ([a]) => [`${a}-01-01`, `${a}-12-31`]],
];
function lunes(hoy: string) { const d = new Date(`${hoy}T00:00:00Z`).getUTCDay(); return mas(hoy, -((d + 6) % 7)); }
/** Sin año, el más reciente que ya pasó. */
function unDia(a: number | null, m: number, d: number, hoy: string): Rango {
    const este = +hoy.slice(0, 4), f = a ? dia(a, m, d) : [este, este - 1].map((x) => dia(x, m, d)).find((x) => x && x <= hoy) ?? null;
    return f ? [f, f] : null;
}

const CIFRA = "\\$? ?(\\d[\\d.]*(?:,\\d+)?)(?: (mil|millon(?:es)?|palos?|lucas?)\\b)?";
const MONTOS: [RegExp, (g: (string | undefined)[]) => [number?, number?]][] = [
    // «entre 50 y 80 mil»: la unidad del segundo vale para los dos.
    [new RegExp(`\\bentre ${CIFRA} y ${CIFRA}(?![\\d/-])`), ([a, ua, b, ub]) => { const x = monto(a!, ua ?? ub), y = monto(b!, ub); return [Math.min(x, y), Math.max(x, y)]; }],
    [new RegExp(`(?:\\bmas de|\\bsobre|\\bdesde|\\bmayor(?:es)? a|>=?) ?${CIFRA}(?![\\d/-])`), ([a, u]) => [monto(a!, u), undefined]],
    [new RegExp(`(?:\\bmenos de|\\bbajo|\\bhasta|\\bmenor(?:es)? a|<=?) ?${CIFRA}(?![\\d/-])`), ([a, u]) => [undefined, monto(a!, u)]],
    [/\$ ?(\d[\d.]*(?:,\d+)?)(?: (mil|millon(?:es)?|palos?|lucas?)\b)?/, ([a, u]) => { const n = monto(a!, u); return [n, n]; }],
];
const monto = (n: string, unidad?: string) => Math.round(Number(n.replace(/\./g, "").replace(",", ".")) * (!unidad ? 1 : /^(mil$|luca)/.test(unidad) ? 1e3 : 1e6));

const pesos = (n: number) => `$${n.toLocaleString("es-CL")}`;
function decirFechas(desde: string, hasta: string, hoy: string): string {
    const [a, m, d] = desde.split("-").map(Number) as [number, number, number], corta = (f: string) => `${+f.slice(8)} de ${MESES[+f.slice(5, 7) - 1]}${f.slice(0, 4) === hoy.slice(0, 4) ? "" : ` de ${f.slice(0, 4)}`}`;
    if (desde === hasta) return corta(desde);
    if (d === 1 && hasta === mesEntero(a, m)[1]) return `${MESES[m - 1]} de ${a}`;
    if (desde === `${a}-01-01` && hasta === `${a}-12-31`) return String(a);
    return `${corta(desde)} al ${corta(hasta)}`;
}
export const decirMontos = (min?: number, max?: number) => (min !== undefined && min === max ? pesos(min) : min !== undefined && max !== undefined ? `${pesos(min)} a ${pesos(max)}` : min !== undefined ? `${pesos(min)} o más` : `hasta ${pesos(max!)}`);

/** Lee lo escrito. `hoy` es el día de Chile (AAAA-MM-DD). */
export function leerConsulta(texto: string, hoy: string): Consulta {
    const juntas: string[] = [], etiquetas: string[] = [], tipos: Tipo[] = [];
    let t = sinTildes(texto.slice(0, TOPE_TEXTO)).replace(/"([^"]*)"/g, (_, x: string) => { const v = x.trim().replace(/\s+/g, " "); if (v) juntas.push(v); return " "; }).replace(/["«»]/g, " ").replace(/\s+/g, " ").trim();
    t = t.replace(/(^| )#([\p{L}\d_-]{1,40})/gu, (_, a: string, x: string) => { etiquetas.push(x); return a; });

    let desde: string | undefined, hasta: string | undefined, min: number | undefined, max: number | undefined;
    for (const [forma, leer] of MONTOS) {
        const h = forma.exec(t); if (!h) continue;
        [min, max] = leer(h.slice(1)); t = `${t.slice(0, h.index)} ${t.slice(h.index + h[0].length)}`; break;
    }
    for (const [forma, leer] of FECHAS) {
        const h = forma.exec(t), r = h && leer(h.slice(1) as string[], hoy); if (!h || !r) continue;
        [desde, hasta] = r; t = `${t.slice(0, h.index)} ${t.slice(h.index + h[0].length)}`; break;
    }

    const sueltas = t.split(" ").filter(Boolean), palabras: string[] = [];
    sueltas.forEach((p, i) => {
        const tipo = (Object.keys(NOMBRES) as Tipo[]).find((k) => NOMBRES[k][1].includes(p) || (i === 0 && NOMBRES[k][0].includes(p)));
        if (tipo) { if (!tipos.includes(tipo)) tipos.push(tipo); } else palabras.push(p);
    });
    const utiles = palabras.filter((p) => !CONECTORES.has(p)).map((p) => p.replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, "")).filter(Boolean);
    const hayMas = juntas.length || etiquetas.length || tipos.length || desde || min !== undefined || max !== undefined;
    const dicho = [...tipos.map((k) => TIPOS[k]), ...etiquetas.map((e) => `#${e}`), ...(desde ? [decirFechas(desde, hasta!, hoy)] : []), ...(min !== undefined || max !== undefined ? [decirMontos(min, max)] : [])];
    return { palabras: [...juntas, ...(utiles.length || hayMas ? utiles : palabras)].slice(0, TOPE_PALABRAS), tipos, etiquetas, desde, hasta, min, max, dicho };
}
