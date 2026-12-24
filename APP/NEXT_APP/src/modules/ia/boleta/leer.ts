/** De renglones sueltos a una boleta: qué es cada línea, qué monto le toca y si las cuentas cuadran. Pensado para documentos chilenos: pesos sin decimales, RUT e IVA de 19 %. */
import { formatRut, validateRut } from "@/lib/rut";

export interface Renglon { x: number; y: number; largo: number; alto: number; giro: number; texto: string; seguro: number }
/** Una línea del papel: los renglones que van a la misma altura, de izquierda a derecha. `de` dice cuáles son, para marcarlos en la foto. */
export interface Linea { texto: string; celdas: string[]; de: number[]; seguro: number }
export interface Detalle { nombre: string; monto: number; de: number[]; dudoso: boolean }
export interface Boleta { comercio: string; rut: string; tipo: string; folio: string; fecha: string; hora: string; detalle: Detalle[]; neto: number | null; iva: number | null; total: number | null }

/** Lo que el lector confunde seguido: los signos anchos del chino («：») y el cero en medio de una palabra («ARR0Z»). */
const limpio = (s: string) => s.replace(/[\uff01-\uff5e]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/\S+/g, (w) => (/^\D*0\D*$/.test(w) && (w.match(/\p{L}/gu)?.length ?? 0) >= 3 ? w.replace("0", /\p{Ll}/u.test(w.slice(1)) ? "o" : "O") : w));

/** Junta los renglones que van a la misma altura. Compara siguiendo la inclinación de cada uno: en una foto chueca el monto de la derecha queda más arriba o más abajo que su nombre. */
export function lineas(r: readonly Renglon[]): Linea[] {
    const utiles = r.map((c, i) => ({ ...c, texto: limpio(c.texto), i })).filter((c) => c.texto && c.seguro > 0.4); if (!utiles.length) return [];
    const g = [...utiles].sort((a, b) => b.largo - a.largo)[0]!.giro, co = Math.cos(g), se = Math.sin(g), p = utiles.map((c) => ({ ...c, u: c.x * co + c.y * se, v: c.y * co - c.x * se })).sort((a, b) => a.v - b.v), filas: (typeof p)[] = [];
    // Los textos cortos salen con la inclinación movida: la de los largos vale para todos sus vecinos.
    const chueco = (a: (typeof p)[0], b: (typeof p)[0]) => { const m = a.largo / a.alto > b.largo / b.alto ? a : b, d = Math.atan2(Math.sin(m.giro - g), Math.cos(m.giro - g)); return Math.abs(d) < 0.12 && m.largo / m.alto > 4 ? Math.tan(d) : 0; };
    for (const c of p) {
        let mejor: (typeof p) | null = null, dist = Infinity;
        for (const f of filas) { const k = f.reduce((m, q) => (Math.abs(q.u - c.u) < Math.abs(m.u - c.u) ? q : m)), d = Math.abs(c.v - k.v - chueco(k, c) * (c.u - k.u)), encima = f.some((q) => Math.abs(q.u - c.u) < (q.largo + c.largo) * 0.4); if (!encima && d < Math.min(k.alto, c.alto) * 0.5 && d < dist) { mejor = f; dist = d; } }
        if (mejor) mejor.push(c); else filas.push([c]);
    }
    return filas.map((f) => { f.sort((a, b) => a.u - b.u); return { texto: f.map((c) => c.texto).join(" "), celdas: f.map((c) => c.texto), de: f.map((c) => c.i), seguro: Math.min(...f.map((c) => c.seguro)) }; });
}

const plano = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
/** El monto con que termina una línea, y lo que queda antes. Un número suelto solo cuenta si viene en su propia celda, con $ o con puntos de miles: «Prat 1234» es una dirección. */
export function montoFinal(l: Pick<Linea, "celdas">): { monto: number; resto: string } | null {
    const ultima = l.celdas.at(-1)!.trim(), m = ultima.match(/^(.*?)(?:^|\s|(?=[$-]))(-?)\s*([$S]?)\s*(-?)\s*(\d{1,3}(?:\s?[.,]\s?\d{3})+|\d{2,7})\s*(-?)$/); if (!m) return null;
    const [, antes = "", a, peso, b, n = "", c] = m, solo = l.celdas.length > 1 && !antes.trim(), miles = /[.,]/.test(n); if (!solo && !peso && !miles) return null;
    if (/^0\d/.test(n) || /[\d][.,/:-]$/.test(antes.trim())) return null;
    return { monto: Number(n.replace(/\D/g, "")) * (a || b || c ? -1 : 1), resto: [...l.celdas.slice(0, -1), antes].join(" ").trim() };
}

const RUT = /R\s?\.?\s?U\s?\.?\s?[TI1]\s?\.?\s?[:.]?\s*((?:\d[\d., ]{5,10}\d)\s?[-–]?\s?[\dK])(?!\d)/, TIPO = /(BOLETA(?: DE VENTAS)?(?: EXENTA)?(?: ELECTRONICA)?(?: EXENTA)?|FACTURA(?: ELECTRONICA)?|NOTA DE CREDITO(?: ELECTRONICA)?|COMPROBANTE DE VENTA|VOUCHER)/, FECHA = /(?<!\d)(\d{1,2})\s?[/.-]\s?(\d{1,2})\s?[/.-]\s?(20\d{2}|\d{2})(?!\d)/, HORA = /(?<!\d)([01]?\d|2[0-3])\s?:\s?([0-5]\d)(?!\d)/;
const CABEZA = /R\.?U\.?T|BOLETA|FACTURA|\bGIRO\b|CASA MATRIZ|SUCURSAL|\bFONO|TELEFONO|S\.?I\.?I\b|DIRECCION|FOLIO/, PAGO = /EFECTIVO|VUELTO|DEBITO|\bCREDITO|TARJETA|REDCOMPRA|TRANSBANK|WEBPAY|TRANSFERENCIA|\bCAMBIO\b|\bPAGO|PROPINA|REDONDEO|CUOTA|AUTORIZACION|OPERACION|PUNTOS|\bCAJA\b|CAJER|VENDEDOR|\bMESA\b|CLIENTE/, REBAJA = /\bDES[CE]|DCTO|DSCTO|REBAJA|OFERTA|PROMO|AHORRO/;
const TOTAL = /\bT[O0]TAL\b(?! (?:DE )?(?:ART|ITEM|PROD|AHORR|PUNT|DESC|UNID|NETO|IVA))/, SUB = /SUB\s?-?\s?T[O0]TAL/, NETO = /\bNETO\b|\bAFECTO\b/, IVA = /\bI\.?\s?V\.?\s?A\b/;

/** El código de barras que algunas cajas imprimen antes del nombre. */
const sinCodigo = (s: string) => s.replace(/^\d{6,14}\s+/, "");

export function entender(ls: readonly Linea[]): Boleta {
    const b: Boleta = { comercio: "", rut: "", tipo: "", folio: "", fecha: "", hora: "", detalle: [], neto: null, iva: null, total: null }, p = ls.map((l) => plano(l.texto)), montos = ls.map((l) => montoFinal(l));
    const cierre = p.findIndex((t, i) => (TOTAL.test(t) || SUB.test(t) || NETO.test(t)) && (montos[i] || (montos[i + 1] && !/[A-Z]{3}/.test(p[i + 1]!)))), fin = cierre < 0 ? ls.length : cierre;
    // El monto va en la misma línea o, cuando la foto lo separó, solo en la siguiente.
    const suyo = (i: number) => montos[i]?.monto ?? (montos[i + 1] && !/[A-Z]{3}/.test(p[i + 1]!) ? montos[i + 1]!.monto : null);
    p.forEach((t, i) => {
        const rut = t.match(RUT), tipo = t.match(TIPO), f = t.match(FECHA), h = t.match(HORA);
        if (!b.rut && rut) b.rut = formatRut(rut[1]!); if (!b.tipo && tipo) b.tipo = tipo[1]!.charAt(0) + tipo[1]!.slice(1).toLowerCase().replace("electronica", "electrónica").replace("credito", "crédito");
        if (!b.fecha && f && Number(f[1]) >= 1 && Number(f[1]) <= 31 && Number(f[2]) >= 1 && Number(f[2]) <= 12) b.fecha = `${f[3]!.length === 2 ? `20${f[3]}` : f[3]}-${f[2]!.padStart(2, "0")}-${f[1]!.padStart(2, "0")}`; if (!b.hora && h) b.hora = `${h[1]!.padStart(2, "0")}:${h[2]}`;
        const folio = t.match(/(?:\bN\s?[°ºO*.:]{1,3}|FOLIO|\bNRO\.?|NUMERO|\bNUM\.?)\s?:?\s*(\d[\d.]{1,11})(?![\d-])/); if (!b.folio && folio && !rut && (TIPO.test(t) || TIPO.test(p[i - 1] ?? "") || TIPO.test(p[i - 2] ?? "") || /FOLIO/.test(t))) b.folio = folio[1]!.replace(/\./g, "").replace(/^0+(?=\d)/, "");
        const m = suyo(i); if (m === null || m <= 0) return;
        if (IVA.test(t) && !TOTAL.test(t)) b.iva ??= m; else if (NETO.test(t)) b.neto ??= m; else if (TOTAL.test(t) && !SUB.test(t) && !PAGO.test(t)) b.total = Math.max(b.total ?? 0, m);
    });
    b.comercio = ls.slice(0, 8).find((l, i) => (p[i]!.match(/[A-Z]/g)?.length ?? 0) >= 4 && !CABEZA.test(p[i]!) && !FECHA.test(p[i]!) && !montos[i])?.texto ?? "";
    const desde = p.slice(0, fin).reduce((k, t, i) => (CABEZA.test(t) && !montos[i] ? i + 1 : k), 0); let espera: { texto: string; de: number[] } | null = null;
    for (let i = desde; i < fin; i++) {
        const t = p[i]!, m = montos[i], l = ls[i]!; if (FECHA.test(t) || (PAGO.test(t) && !REBAJA.test(t))) { espera = null; continue; }
        if (!m) { espera = /[A-Z]{3}/.test(t) ? { texto: sinCodigo(l.texto), de: l.de } : null; continue; }
        // «2 x 1.190» no es un nombre: es la cantidad de lo que venía en la línea de arriba.
        const resto = sinCodigo(m.resto), soloCantidad = !/[A-Z]{3}/.test(plano(resto).replace(/\b(UNID|UNI|UND|UN|KGS?|C\/U|X)\b/g, "")); if (soloCantidad && !espera) continue;
        const nombre = soloCantidad ? [espera!.texto, resto].filter(Boolean).join(", ") : resto; b.detalle.push({ nombre: nombre.replace(/[\s.:$_-]+$/, ""), monto: REBAJA.test(t) ? -Math.abs(m.monto) : m.monto, de: soloCantidad ? [...espera!.de, ...l.de] : l.de, dudoso: l.seguro < 0.8 }); espera = null;
    }
    return b;
}

export interface Revision { id: "rut" | "iva" | "suma"; bien: boolean; dice: string }
export const pesos = (n: number) => `${n < 0 ? "-" : ""}$${Math.abs(n).toLocaleString("es-CL")}`;
/** Las cuentas que una boleta tiene que cumplir. Sirven para saber si se leyó bien: si un número se leyó mal, casi siempre alguna deja de cuadrar. */
export function revisar(b: Boleta): Revision[] {
    const r: Revision[] = [], suma = b.detalle.reduce((s, d) => s + d.monto, 0);
    if (b.rut) { const v = validateRut(b.rut); r.push({ id: "rut", bien: v, dice: v ? "El dígito verificador del RUT calza." : "El dígito verificador del RUT no calza: revisa sus números." }); }
    if (b.total !== null && b.iva !== null) {
        const neto = b.neto ?? b.total - b.iva, d = b.total - neto - b.iva, justo = Math.abs(b.iva - (b.total - b.iva) * 0.19) <= 2;
        r.push({ id: "iva", bien: Math.abs(d) <= 1 && justo, dice: Math.abs(d) > 1 ? `Neto más IVA da ${pesos(neto + b.iva)} y el total dice ${pesos(b.total)}.` : justo ? "El neto más el 19 % de IVA da el total." : `El IVA no es el 19 % del neto: serían ${pesos(Math.round((b.total - b.iva) * 0.19))}. Puede haber productos exentos.` });
    }
    if (b.total !== null && b.detalle.length) { const d = b.total - suma; r.push({ id: "suma", bien: d === 0, dice: d === 0 ? "El detalle suma lo mismo que el total." : `El detalle suma ${pesos(suma)}: ${d > 0 ? "faltan" : "sobran"} ${pesos(Math.abs(d))} para llegar al total.${Math.abs(d) < 10 ? " Puede ser el redondeo del pago en efectivo." : ""}` }); }
    return r;
}

/** Una celda de CSV. Un texto leído de una foto puede partir con «=» y una planilla lo tomaría por fórmula: se le antepone un apóstrofo. */
const celda = (v: string | number | null) => { const s = typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v ?? ""); return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
/** Todas las boletas en una tabla, una fila por cada línea del detalle. Con punto y coma, que es como la abre Excel en español. */
export function csv(bs: readonly Boleta[]): string {
    return "\ufeff" + [["Fecha", "Comercio", "RUT", "Documento", "Folio", "Detalle", "Monto", "Total de la boleta"], ...bs.flatMap((b) => (b.detalle.length ? b.detalle : [{ nombre: "", monto: b.total }]).map((d) => [b.fecha, b.comercio, b.rut, b.tipo, b.folio, d.nombre, d.monto, b.total]))].map((f) => f.map(celda).join(";")).join("\r\n") + "\r\n";
}
