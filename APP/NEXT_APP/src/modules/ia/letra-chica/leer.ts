import { frases, limpio, type Tramo } from "../subraya/pasajes";
import type { Lector, Tipo } from "./modelo";
import { cantidades, fechas, horarios, plano, type Cantidad } from "./numeros";

/**
 * De un contrato a la lista de cláusulas que conviene mirar. Lo que es un número (horas, días, plazos, porcentajes) se lee y se compara con el tope
 * de la ley; lo demás lo reconoce el modelo de palabras. Los lugares son tramos sobre el texto unido, que se devuelven a su página al mostrarlos.
 */
export type Veredicto = "choca" | "ojo" | "compara" | "bien";
export type Punto =
    | "t-jornada" | "t-sin-limite" | "t-extras" | "t-colacion" | "t-descuentos" | "t-vacaciones" | "t-plazo" | "t-cambios" | "t-renuncia" | "t-embarazo" | "t-equipos" | "t-desconexion" | "t-pago" | "t-salida"
    | "a-aviso" | "a-desalojo" | "a-salida" | "a-entrar" | "a-reparaciones" | "a-renuncia" | "a-multa"
    | "c-cambios" | "c-termino" | "c-recargos" | "c-errores" | "c-prueba" | "c-responsabilidad" | "c-tribunal" | "c-arbitro" | "c-renuncia" | "c-cobranza" | "c-silencio";
export interface Hallazgo extends Tramo { punto: Punto; veredicto: Veredicto; /** Lo que dice el contrato, con su número, cuando hay uno. */ nota?: string }
interface Dicho { veredicto: Veredicto; nota?: string }

/** Lo que no choca de frente con un artículo, pero conviene conversarlo antes de firmar. */
const SOLO_OJO: ReadonlySet<Punto> = new Set<Punto>(["t-sin-limite", "t-salida", "a-salida", "a-entrar", "a-reparaciones", "a-multa", "c-arbitro"]);
/** Desde qué puntaje se le cree al modelo que algo va contra la persona, y desde cuál que la cláusula habla del tema. Entre medio se muestra la ley al lado, sin acusar. */
export const UMBRAL = { malo: 0.75, tema: 0 };
/** Puntos donde la regla, si dice que está bien, manda siempre. */
const SIEMPRE_REGLA: ReadonlySet<Punto> = new Set<Punto>(["a-aviso", "t-cambios", "c-cobranza", "c-cambios", "c-termino", "c-tribunal"]);
const MINIMO_PALABRAS = 7;
/** Puntos que se deciden solo con el número: el modelo no opina. */
const SOLO_REGLA: ReadonlySet<Punto> = new Set<Punto>(["t-jornada", "t-colacion", "t-plazo"]);

/** El máximo semanal según la fecha (Ley 21.561, artículo primero transitorio): baja por etapas desde su publicación, el 26 de abril de 2023. */
export const maximoSemanal = (hoy: Date): number => (hoy >= new Date(2028, 3, 26) ? 40 : hoy >= new Date(2026, 3, 26) ? 42 : hoy >= new Date(2024, 3, 26) ? 44 : 45);

const num = (n: number) => n.toLocaleString("es-CL", { maximumFractionDigits: 1 });
const cerca = (p: string, q: Cantidad, palabra: RegExp): number => { let d = Infinity; for (const m of p.matchAll(new RegExp(palabra.source, "g"))) d = Math.min(d, m.index >= q.a ? m.index - q.a : q.de - m.index - m[0].length); return Math.max(0, d); };

/** Cuántas horas a la semana suma un horario del tipo «de lunes a viernes de 9:00 a 19:00». Null si no se entiende sin adivinar. */
export function horasDelHorario(p: string): { horas: number; supuesta: boolean } | null {
    const NOMBRES = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"], D = NOMBRES.join("|"), dias: { n: number; lugar: number }[] = [];
    for (const m of p.matchAll(new RegExp(String.raw`(${D})s?\s+a\s+(${D})s?|(?:dias?|los|y)\s+(${D})s?`, "g"))) dias.push({ n: m[3] ? 1 : NOMBRES.indexOf(m[2]!) - NOMBRES.indexOf(m[1]!) + 1, lugar: m.index });
    const h = horarios(p); if (!dias.length || !h.length || dias.some((d) => d.n < 1 || d.n > 6)) return null;
    const col = cantidades(p).filter((q) => (q.unidad === "minuto" || q.unidad === "hora") && cerca(p, q, /colacion|almuerzo/) < 45).map((q) => (q.unidad === "hora" ? q.valor * 60 : q.valor))[0];
    let minutos = 0, supuesta = false;
    const suma = (n: number, tramos: { de: number; a: number }[]) => { const total = tramos.reduce((s, x) => s + x.a - x.de, 0), parte = tramos.length > 1; if (!parte && total > 300) { if (col === undefined) supuesta = true; minutos += n * (total - (col ?? 60)); } else minutos += n * total; };
    if (dias.length === 1) { if (h.length > 2 || (h.length === 2 && h[1]!.de < h[0]!.a)) return null; suma(dias[0]!.n, h); }
    else if (dias.length === h.length) dias.forEach((d, i) => suma(d.n, [h[i]!])); else return null;
    return { horas: Math.round(minutos / 6) / 10, supuesta };
}

function jornada(p: string, max: number): Dicho | null {
    let sale: Dicho | null = null; const peor = (d: Dicho) => { if (!sale || (sale.veredicto === "bien" && d.veredicto !== "bien")) sale = d; };
    const excepcional = /excepcional|\b(?:7|14|10|4)\s?x\s?(?:7|14|10|3|4)\b/.test(p), promedio = /promedi|22 bis|ciclo/.test(p);
    for (const q of cantidades(p)) {
        const antes = p.slice(Math.max(0, q.de - 60), q.de), sigue = p.slice(q.a, q.a + 50);
        if (/extraordinari|sobretiempo|extras?\b|desconex|descanso|anticipaci|aviso/.test(sigue.slice(0, 28)) || /(?:extraordinari\w*|extras?|desconexion|descanso|sobretiempo|recargo)[^.;]{0,30}$/.test(antes)) continue;
        if (q.unidad === "hora") {
            const semanal = /^[\s,]*(?:(?:cronologicas|ordinarias|efectivas|de trabajo|como maximo|en total)[\s,]*)*(?:semanal|a la semana|por semana|cada semana|en la semana)/.test(sigue) || (q.valor > 15 && q.valor < 80 && /(?:jornada|semanal)[^.;]{0,55}$/.test(antes) && !/mensual|al mes|por mes/.test(sigue));
            const diaria = /^[\s,]*(?:(?:cronologicas|ordinarias|efectivas|de trabajo)[\s,]*)*(?:diari|al dia|por dia|cada dia|por jornada|cada un)/.test(sigue) || (q.valor >= 6 && q.valor <= 24 && /(?:turnos?|jornadas?)(?:\s+\w+){0,3}\s+de(?:\s+hasta)?\s+$/.test(antes));
            if (semanal) peor(q.valor <= max ? { veredicto: "bien" } : promedio && q.valor <= 52 ? { veredicto: "ojo", nota: `Habla de ${num(q.valor)} horas. Solo se puede si se promedia en un ciclo de hasta cuatro semanas, pactado por escrito, y el promedio no pasa de ${max}.` } : { veredicto: "choca", nota: `Dice ${num(q.valor)} horas a la semana. El máximo hoy es ${max}.` });
            else if (diaria) peor(q.valor <= 10 ? { veredicto: "bien" } : excepcional ? { veredicto: "ojo", nota: `Son turnos de ${num(q.valor)} horas. Pasar de 10 diarias solo se puede en un sistema excepcional autorizado por la Dirección del Trabajo: pide ver la resolución.` } : { veredicto: "choca", nota: `Dice ${num(q.valor)} horas en un día. El máximo es 10.` });
        } else if (q.unidad === "dia" && q.valor === 7 && /^[\s,]*(?:a la|por|de la|en la)?\s*seman/.test(sigue)) peor({ veredicto: "choca", nota: "Dice siete días a la semana. La jornada se reparte en no más de seis." });
    }
    // El reloj solo, sin los días: si entre la entrada y la salida hay más de 10 horas de trabajo, ya se pasa del máximo diario.
    const reloj = horarios(p); if (reloj.length === 1 && !excepcional && (reloj[0]!.a - reloj[0]!.de) / 60 - 1 > 10) peor({ veredicto: "choca", nota: `Entre la entrada y la salida quedan más de 10 horas de trabajo, aun descontando una de colación. El máximo es 10 al día.` });
    const h = sale && (sale as Dicho).veredicto !== "bien" ? null : horasDelHorario(p);
    if (h && !promedio && !excepcional) peor(h.horas > max ? { veredicto: "choca", nota: `Ese horario suma unas ${num(h.horas)} horas a la semana${h.supuesta ? ", ya descontada una hora diaria de colación" : ""}. El máximo hoy es ${max}.` } : { veredicto: "bien" });
    return sale;
}
function colacion(p: string): Dicho | null {
    const COL = /colacion|almuerzo|almorzar|merienda|\bcome[nr]?\b|servirse/; if (!COL.test(p)) return null;
    const q = cantidades(p).filter((x) => (x.unidad === "minuto" || (x.unidad === "hora" && x.valor <= 2)) && cerca(p, x, COL) < 60).sort((a, b) => cerca(p, a, COL) - cerca(p, b, COL))[0]; if (!q) return null;
    const m = q.unidad === "hora" ? q.valor * 60 : q.valor;
    return m < 30 ? { veredicto: "choca", nota: `Dice ${num(m)} minutos. El mínimo es media hora.` } : { veredicto: "bien" };
}
function plazo(p: string): Dicho | null {
    if (/indefinid/.test(p) || !/plazo|duracion|vigencia|vigente|regir|durar|contratad|extender|termin|vencer|expirar/.test(p) || /confidencial|reserva|competencia|capacitacion|garantia|licencia|vacacion|feriado|anticip|a\.?f\.?p\b|indemnizaci|cotizaci|imponible/.test(p)) return null;
    const q = cantidades(p).find((x) => (x.unidad === "mes" || x.unidad === "ano") && /(?:plazo|duracion|vigencia|vigente|regir|durar|extender|contratad|periodo)[^.;]{0,60}$/.test(p.slice(0, x.de)) && !/^\s*(?:de servicio|de antiguedad|trabajad)/.test(p.slice(x.a)));
    let meses = q ? (q.unidad === "ano" ? q.valor * 12 : q.valor) : 0;
    if (!q) { const f = fechas(p); if (f.length < 2 || !/hasta|\bal\b|termin|venc|expir/.test(p)) return null; meses = (f.at(-1)!.getTime() - f[0]!.getTime()) / 86_400_000 / 30.44; if (meses <= 0) return null; meses = meses <= 12.1 ? Math.min(12, meses) : meses; }
    return meses > 12 ? { veredicto: "choca", nota: `Son unos ${num(Math.round(meses))} meses. El plazo fijo dura a lo más un año; solo con gerentes y con quien tenga título profesional o técnico puede llegar a dos.` } : { veredicto: "bien" };
}
function vacaciones(p: string): Dicho | null {
    if (!/feriado|vacacion|descanso anual/.test(p)) return null;
    const q = cantidades(p).find((x) => x.unidad === "dia" && cerca(p, x, /feriado|vacacion|descanso anual/) < 60 && !/^\s*(?:de anticipacion|antes|despues|de aviso|continuos|previos)/.test(p.slice(x.a))); if (!q || /fraccion|progresiv|adicional/.test(p)) return null;
    return q.valor < 15 ? { veredicto: "choca", nota: `Dice ${num(q.valor)} días. Desde el primer año son 15 días hábiles.` } : { veredicto: "bien" };
}
function salida(p: string): Dicho | null {
    if (!/renunci|retir|poner(?:le)? (?:termino|fin)|dejar|desvincul/.test(p) || !/avis|anticip|comunic|preavis/.test(p) || !/trabajador|dependient|emplead[oa]\b|renunci/.test(p)) return null;
    const q = cantidades(p).find((x) => x.unidad === "dia" || x.unidad === "mes" || x.unidad === "semana"); if (!q) return null; const d = q.valor * (q.unidad === "mes" ? 30 : q.unidad === "semana" ? 7 : 1);
    return d > 31 ? { veredicto: "ojo", nota: `Pide ${num(d)} días de aviso.` } : /multa|pagar[ae]?|indemniz|descont|descuent|pena\b/.test(p) ? null : { veredicto: "bien" };
}
function pago(p: string): Dicho | null {
    if (!/remuneraci|sueldo|comision|pago/.test(p)) return null; const m = /cada\s+$/, q = cantidades(p).find((x) => (x.unidad === "dia" || x.unidad === "mes" || x.unidad === "semana") && m.test(p.slice(0, x.de))); if (!q) return null;
    const d = q.valor * (q.unidad === "mes" ? 30 : q.unidad === "semana" ? 7 : 1); return d > 31 ? { veredicto: "choca", nota: `Paga cada ${num(q.valor)} ${q.unidad === "mes" ? "meses" : q.unidad === "semana" ? "semanas" : "días"}. No puede pasar más de un mes.` } : null;
}
function extras(p: string): Dicho | null {
    if (/considerad\w* (?:como )?(?:jornada|horas?|tiempo) extraordinari\w+ para todo/.test(p)) return { veredicto: "bien" };
    if (!/extraordinari|sobretiempo|horas extras?|en exceso|adicionales/.test(p)) return null; const q = cantidades(p).find((x) => x.unidad === "por ciento"); if (!q) return null;
    return q.valor < 50 ? { veredicto: "choca", nota: `Dice un recargo de ${num(q.valor)} %. El mínimo es 50 %.` } : { veredicto: "bien" };
}
function aviso(p: string): Dicho | null {
    // Quien arrienda puede avisar como quiera, y no renovar un plazo que se cumple no es desahuciar.
    const dueno = /arrendadora?\b|propietari|duen[oa]|corredor|administra|\bmi[oa]?s?\b|necesito|cualquiera de las partes|ambas partes|las partes/.test(p);
    if (!dueno || (/renova|prorrog/.test(p) && !/mes a mes|indefinid/.test(p))) return { veredicto: "bien" };
    if (/judicial|notari|tribunal/.test(p) && !/sin necesidad|\bni\b|renuncia/.test(p)) return { veredicto: "bien" };
    const q = cantidades(p).find((x) => x.unidad === "dia" || x.unidad === "mes"); return q && (q.unidad === "mes" ? q.valor * 30 : q.valor) < 60 ? { veredicto: "choca", nota: `Da ${num(q.valor)} ${q.unidad === "mes" ? (q.valor === 1 ? "mes" : "meses") : "días"}. El mínimo son dos meses, más uno por cada año completo.` } : null;
}
function cobranza(p: string): Dicho | null {
    if (!/cobranza/.test(p)) return null; const c = cantidades(p), pct = c.find((x) => x.unidad === "por ciento"), dia = c.find((x) => x.unidad === "dia" && /atras|mora|venc|impag/.test(p));
    if (pct && pct.valor > 9) return { veredicto: "choca", nota: `Dice ${num(pct.valor)} %. El tope es 9 % de lo atrasado, y menos si la deuda pasa de 10 UF.` };
    if (dia && dia.valor < 20) return { veredicto: "choca", nota: `Los cobra a los ${num(dia.valor)} días de atraso. Solo se puede desde los veinte.` };
    return (pct || dia) && !/desde el (?:primer|dia siguiente)/.test(p) ? { veredicto: "bien" } : null;
}
/** Sin nombrar una deuda atrasada no se habla de cobranza. */
const sinDeuda = (p: string): Dicho | null => (/cobran|mora\b|atras|adeud|deuda/.test(p) ? null : { veredicto: "bien" });
const recargos = (p: string): Dicho | null => (/\bi\.?p\.?c\b|indice de precios|unidad(?:es)? de fomento|\bu\.?f\b/.test(p) && !/arbitrio|criterio|cuando lo|estime|determin|ademas|sin perjuicio/.test(p) ? { veredicto: "bien" } : null);

/** Lo que el artículo 12 sí deja hacer: labores similares, en la misma ciudad y sin menoscabo. */
const cambios = (p: string): Dicho | null => (/lluvia|climatic/.test(p) || /similar/.test(p) && /mism[oa] (?:ciudad|lugar|comuna)|menoscabo/.test(p) ? { veredicto: "bien" } : null);

/** Lo que puede hacer el cliente, o lo que la empresa promete no hacer, no va contra él. */
const CLIENTE = "(?:suscriptor|cliente|usuario|alumno|socio|consumidor|titular|estudiante|comprador)[ae]?s?";
function aFavor(p: string): Dicho | null {
    const puede = new RegExp(`${CLIENTE}(?:[, ]+en cualquier momento[, ]*)?\\s+(?:podra|puede|tendra derecho)`).test(p), otra = /(?:empresa|compania|proveedor|operadora|institucion|instituto|universidad|emisora|gimnasio|club|banco|tienda)\s+(?:podra|puede|se reserva)/.test(p);
    return (puede && !otra) || /\bno podran? (?:cambiar|modificar|sustituir|eliminar|variar|alterar|suspender|terminar|poner termino)/.test(p) ? { veredicto: "bien" } : null;
}
/** El tribunal del lugar donde vive el cliente, o donde se le presta el servicio, es el que la ley ya le da. */
const tribunal = (p: string): Dicho | null => (/en que se prest|donde se prest|lugar de prestacion|domicilio del? (?:suscriptor|cliente|consumidor|alumno|usuario)/.test(p) ? { veredicto: "bien" } : null);

const REGLAS: Record<Tipo, (p: string, hoy: Date) => Partial<Record<Punto, Dicho | null>>> = {
    trabajo: (p, hoy) => ({ "t-jornada": jornada(p, maximoSemanal(hoy)), "t-colacion": colacion(p), "t-plazo": plazo(p), "t-vacaciones": vacaciones(p), "t-salida": salida(p), "t-extras": extras(p), "t-pago": pago(p), "t-cambios": cambios(p) }),
    arriendo: (p) => ({ "a-aviso": aviso(p) }),
    servicios: (p) => ({ "c-cobranza": cobranza(p) ?? sinDeuda(p), "c-recargos": recargos(p), "c-cambios": aFavor(p), "c-termino": aFavor(p), "c-tribunal": tribunal(p) }),
};

/** Lo que dice un trozo suelto (una frase o una cláusula corta) sobre cada punto. */
export function leerTrozo(t: string, tipo: Tipo, lector: Lector, hoy: Date, umbral = UMBRAL): Partial<Record<Punto, Dicho & { nota?: string; puntaje: number }>> {
    const p = plano(t), reglas = REGLAS[tipo](p, hoy), sale: ReturnType<typeof leerTrozo> = {};
    for (const [punto, d] of Object.entries(reglas) as [Punto, Dicho | null][]) if (d && (d.veredicto !== "bien" || SOLO_REGLA.has(punto)) && punto !== "a-aviso") sale[punto] = { ...d, puntaje: 9 };
    // Un título, un teléfono o el renglón de una tabla no son una cláusula: con tan pocas palabras el modelo adivina.
    if ((t.match(/\p{L}{3,}/gu) ?? []).length < MINIMO_PALABRAS) return sale;
    for (const { punto: cual, tema, malo } of lector.leer(t)) {
        const punto = cual as Punto, r = reglas[punto]; if (SOLO_REGLA.has(punto) || sale[punto]) continue;
        // Un número en regla le gana al modelo; si el modelo igual ve algo raro (15 días, «pero se pierden»), se muestra la ley al lado.
        if (r?.veredicto === "bien") { if (tema >= umbral.tema || malo >= umbral.malo) sale[punto] = { veredicto: malo >= umbral.malo && !SIEMPRE_REGLA.has(punto) ? "compara" : "bien", puntaje: Math.max(tema, malo) }; continue; }
        if (malo >= umbral.malo && tema >= umbral.tema) sale[punto] = { veredicto: SOLO_OJO.has(punto) ? "ojo" : "choca", nota: r?.nota, puntaje: malo };
        else if (tema >= umbral.tema || malo >= umbral.malo) sale[punto] = { veredicto: "compara", puntaje: Math.max(tema, malo) };
    }
    return sale;
}

const ORDINAL = "(?:décimo\\s?|décima\\s?|vigésimo\\s?|vigésima\\s?|decimo\\s?|decima\\s?)?(?:primer[oa]|segund[oa]|tercer[oa]|cuart[oa]|quint[oa]|sext[oa]|s[ée]ptim[oa]|octav[oa]|noven[oa]|d[ée]cim[oa]|und[ée]cim[oa]|duod[ée]cim[oa]|vig[ée]sim[oa]|trig[ée]sim[oa])";
const CABEZA = new RegExp(`(?:^|\\n)[ \\t]*(?=(?:cl[áa]usula\\s|art[íi]culo\\s+\\d|${ORDINAL}(?:\\s*[.:;°º–—-]|\\s+[A-ZÁÉÍÓÚÑ]{4})|\\d{1,2}(?:\\.\\d{1,2})*\\s?[.)°º-]+\\s|\\d{1,2}(?:\\.\\d{1,2})+\\s+[A-ZÁÉÍÓÚÑ]|[IVX]{1,5}\\s?[.)-]+\\s))`, "gi"), EN_MEDIO = new RegExp(`[.\\s](?=(?:${ORDINAL.replace(/[a-záéíóúñ]+/g, (m) => m.toUpperCase()).replace(/\\S\?/g, "\\s?")})\\s*[:.])`, "g");

/** Une las páginas en un solo texto (una frase puede seguir en la otra hoja) y dice dónde parte cada una. */
export function unir(paginas: readonly string[]): { texto: string; parte: number[] } {
    let texto = ""; const parte: number[] = [];
    // El número de página, solo en su renglón al comienzo o al final, se borra sin mover nada.
    const sinNumero = (t: string) => t.replace(/^\s*(?:p[áa]g(?:ina|\.)?\s*)?\d{1,3}(?:\s*(?:de|\/)\s*\d{1,3})?[ \t]*(?=\n)|\n[ \t]*(?:p[áa]g(?:ina|\.)?\s*)?\d{1,3}(?:\s*(?:de|\/)\s*\d{1,3})?\s*$/gi, (m) => m.replace(/[^\n]/g, " "));
    paginas.forEach((p, i) => { if (i) texto += /[.:;»”"]\s*$/.test(texto) ? "\n" : " "; parte.push(texto.length); texto += sinNumero(p); });
    return { texto, parte };
}
/** Un tramo del texto unido, en su página y con sus lugares ahí (si cruza de hoja, donde está la mayor parte). */
export function enPagina(t: Tramo, parte: readonly number[], largo: number): Tramo & { pagina: number } {
    let mejor = { pagina: 0, de: 0, a: 0 };
    parte.forEach((p, i) => { const de = Math.max(t.de, p), a = Math.min(t.a, (parte[i + 1] ?? largo + 1) - 1); if (a - de > mejor.a - mejor.de) mejor = { pagina: i, de: de - p, a: a - p }; });
    return mejor;
}

export function clausulas(texto: string): Tramo[] {
    const c = new Set([0]); for (const r of [CABEZA, EN_MEDIO]) for (const m of texto.matchAll(r)) c.add(m.index + m[0].length);
    const l = [...c].sort((a, b) => a - b); return l.map((de, i) => ({ de, a: l[i + 1] ?? texto.length })).filter((x) => /[\p{L}\p{N}]{2}/u.test(texto.slice(x.de, x.a)));
}

const CLAVES: Record<Tipo, RegExp> = {
    trabajo: /contrato (?:individual )?de trabajo|emplead(?:or|ora)\b|trabajador|remuneraci|sueldo|jornada|cotizacion|inspeccion del trabajo|colacion|\bafp\b|liquidacion/g,
    arriendo: /arrendad|arrendatari|arrendamiento|arriendo|renta\b|inmueble|18\.?101|subarrend|gastos comunes|\barriend[ao]n?\b|\bpiezas?\b|\bduen[oa]s?\b|garantia/g,
    servicios: /suscriptor|\bclientes?\b|consumidor|\busuari[oa]s?\b|\bsocios?\b|\balumn[oa]s?\b|servicio contratado|mensualidad|19\.?496|sernac|membresia|tarjeta|proveedor|\bnovi[oa]s?\b|\btitular\b|\bplan\b|\bpresupuesto\b|\bcuotas?\b/g,
};
/** De qué es el contrato, según las palabras que más repite; null si no parece ninguno de los tres. */
export function tipoDe(texto: string): Tipo | null {
    const p = plano(texto), n = (Object.keys(CLAVES) as Tipo[]).map((t) => [t, (p.match(CLAVES[t]) ?? []).length] as const).sort((a, b) => b[1] - a[1]);
    return n[0]![1] >= 3 ? n[0]![0] : null;
}

/** De cada punto se comparan a lo más dos cláusulas, las que más hablan de él: una lista de treinta no la lee nadie. */
const CUANTAS_COMPARA = 2;
/** Con un plazo de más de un año y sin poder subarrendar, quien arrienda se puede ir antes sin pagar lo que falta (Ley 18.101, artículo 5). */
function salidaLibre(texto: string): boolean {
    const p = plano(texto); if (!/(?:prohib\w*|no podra|no puede|sin (?:autorizacion|permiso))[^.]{0,90}subarr|subarr[^.]{0,70}(?:prohib|no se permite|no esta permitid)/.test(p)) return false;
    return p.split(/[.;]\s|\n/).some((f) => /plazo|vigencia|duracion|regir|durar/.test(f) && (cantidades(f).some((q) => (q.unidad === "mes" && q.valor > 12 && q.valor <= 120) || (q.unidad === "ano" && q.valor > 1 && q.valor <= 10)) || (() => { const d = fechas(f); return d.length > 1 && d.at(-1)!.getTime() - d[0]!.getTime() > 368 * 86_400_000; })()));
}
/** Todo lo que se encontró, en el orden del contrato: una vez cada punto por cláusula, marcado en la frase que lo dice. */
export function leerContrato(texto: string, tipo: Tipo, lector: Lector, hoy = new Date(), umbral = UMBRAL): Hallazgo[] {
    const sale: (Hallazgo & { puntaje: number })[] = [];
    for (const c of clausulas(texto)) {
        const t = texto.slice(c.de, c.a), partes = frases(t).map((f) => ({ de: c.de + f.de, a: c.de + f.a })), aqui = new Map<Punto, Hallazgo & { puntaje: number }>();
        const G: Record<Veredicto, number> = { choca: 3, ojo: 2, compara: 1, bien: 0 };
        const mirar = (x: Tramo) => { for (const [punto, d] of Object.entries(leerTrozo(limpio(texto.slice(x.de, x.a)), tipo, lector, hoy, umbral)) as [Punto, Dicho & { puntaje: number }][]) { const ya = aqui.get(punto); if (!ya || G[d.veredicto] > G[ya.veredicto] || (d.veredicto === ya.veredicto && d.puntaje > ya.puntaje)) aqui.set(punto, { ...x, punto, ...d }); } };
        partes.forEach(mirar);
        // Lo que se dice en dos frases («Se paga una multa. Será de…») se entiende mirándolas juntas; si una sola ya lo dijo, se marca esa.
        const solas = new Set([...aqui].filter(([, h]) => G[h.veredicto] >= 2).map(([p]) => p));
        partes.forEach((x, i) => { const y = partes[i + 1]; if (!y || y.a - x.de > 620) return; const antes = new Map(aqui); mirar({ de: x.de, a: y.a }); for (const p of solas) if (antes.has(p)) aqui.set(p, antes.get(p)!); });
        sale.push(...aqui.values());
    }
    const van = new Map<Punto, number>(), quedan = [...sale].sort((a, b) => b.puntaje - a.puntaje).filter((h) => { if (h.veredicto !== "compara") return true; const n = van.get(h.punto) ?? 0; van.set(h.punto, n + 1); return n < CUANTAS_COMPARA; });
    const libre = tipo === "arriendo" && quedan.some((h) => h.punto === "a-salida" && h.veredicto === "ojo") && salidaLibre(texto);
    return quedan.sort((a, b) => a.de - b.de).map(({ puntaje: _, ...h }) => (libre && h.punto === "a-salida" && h.veredicto === "ojo" ? { ...h, veredicto: "choca", nota: "Este contrato dura más de un año y prohíbe subarrendar: en ese caso la ley te deja irte antes sin pagar los meses que falten." } : h));
}

/** Lo que un contrato de trabajo tiene que decir (artículo 10) y no se encontró. */
export function loQueFalta(texto: string): string[] {
    const p = plano(texto), sale: string[] = [];
    if (!/funcion|labor(?:es)?\b|cargo de|servicios? de|desempen|se compromete a|se obliga a (?:prestar|ejecutar|desarrollar)/.test(p)) sale.push("Qué trabajo vas a hacer");
    if (!/domicili|ubicad|lugar|sucursal|local\b|establecimiento|faena|direccion/.test(p)) sale.push("Dónde vas a trabajar");
    if (!/\$|pesos|\buf\b|ingreso minimo/.test(p)) sale.push("Cuánto te van a pagar");
    if (!/jornada|horario|horas|turno|articulo 22/.test(p)) sale.push("Cuántas horas y en qué horario");
    if (!/indefinid|plazo|vigencia|duracion|hasta el|por obra|faena/.test(p)) sale.push("Hasta cuándo dura, o que es indefinido");
    return sale;
}
/** Los espacios que quedaron sin llenar: rayas, puntos seguidos o corchetes. */
export function espacios(texto: string): Tramo[] {
    return [...texto.matchAll(/_{4,}(?:[\s_]*_{4,})*|(?:\.{6,}|…{2,})[.…\s]*|\[\s{2,}\]|\(\s{3,}\)/g)].map((m) => ({ de: m.index, a: m.index + m[0].trimEnd().length }));
}
/** Los contratos con reglas propias, que esta revisión no cubre. */
export function especial(texto: string): string | null {
    const p = plano(texto);
    if (/casa particular/.test(p)) return "Es de una casa particular, y ese trabajo tiene reglas propias de horario y descanso (artículos 146 y siguientes del Código del Trabajo).";
    if (/part ?time|jornada parcial/.test(p)) return "Es de jornada parcial: a lo más 30 horas a la semana (artículo 40 bis del Código del Trabajo).";
    if (/honorarios/.test(p) && !/remuneraci|sueldo/.test(p)) return "Parece un contrato a honorarios. El Código del Trabajo no lo cubre, salvo que en los hechos haya jefatura y horario.";
    return null;
}
