/**
 * El sueldo de una oferta, llevado a lo único que se puede comparar: pesos líquidos al mes viviendo en Chile.
 * - Contrato en Chile: descuentos legales y el impuesto único (calculadora propia, src/lib/chile/sueldo.ts).
 * - Pago desde afuera o a honorarios: menos la retención de honorarios del año, que ya cubre las cotizaciones.
 */
import { calcularSueldo, type ParametrosSueldo } from "@/lib/chile/sueldo";
import { RETENCION_HONORARIOS } from "@/lib/chile/parametros";
import { plano } from "./habilidades";

export type Moneda = "CLP" | "USD" | "EUR" | "UF";
export type Periodo = "MES" | "ANIO" | "HORA";
export interface SueldoOferta { min: number; max: number; moneda: Moneda; periodo: Periodo; liquido: boolean }
export interface Cambio { dolar: number; euro: number; uf: number }

/** Horas al mes de una jornada de 42 h semanales (42 × 52 ÷ 12). */
const HORAS_MES = 182;

function numero(t: string, mil: boolean): number {
    let s = t.trim();
    // «1.800.000» y «120,000» son miles; «3.5» y «35,3» son decimales.
    s = /^\d{1,3}(?:[.,]\d{3})+$/.test(s) ? s.replace(/[.,]/g, "") : s.replace(",", ".");
    const n = Number(s);
    return Number.isFinite(n) ? n * (mil ? 1000 : 1) : NaN;
}

const N = "(\\d{1,3}(?:[.,]\\d{3})+|\\d+(?:[.,]\\d{1,2})?)\\s*(k|mil\\b|m\\b|millon(?:es)?)?";
const RANGO = new RegExp(`(uf|clp|usd|us\\$|eur|\\$|€)?\\s*${N}\\s*(uf\\b|clp\\b|usd\\b|eur\\b|€)?(?:\\s*(?:-|–|—|a|to|hasta|y)\\s*(?:uf|clp|usd|us\\$|eur|\\$|€)?\\s*${N})?\\s*(uf\\b|clp\\b|usd\\b|eur\\b|€|dolares|euros|pesos)?`, "g");
const MONEDA: Record<string, Moneda> = { uf: "UF", clp: "CLP", pesos: "CLP", usd: "USD", us$: "USD", dolares: "USD", eur: "EUR", "€": "EUR", euros: "EUR" };

/**
 * Busca un sueldo en un texto. Solo si algo cerca dice que es plata por trabajar: no toma «$5.000.000 en ventas».
 * `true`: el texto es el campo de sueldo de un portal. `"mano"`: lo escribió la persona; una cifra grande sin signo son pesos.
 */
export function leerSueldo(texto: string | null | undefined, suelto: boolean | "mano" = false): SueldoOferta | null {
    if (!texto) return null;
    const p = plano(texto.slice(0, 30_000));
    for (const m of p.matchAll(RANGO)) {
        const i = m.index, cerca = p.slice(Math.max(0, i - 70), i + m[0].length + 40), justo = p.slice(i, i + m[0].length + 22);
        const signo = m[1] ?? m[4] ?? m[7];
        if (!signo && suelto !== "mano") continue;
        if (!suelto && !/\b(?:sueldo|renta|salario|remuneracion|liquid[oa]s?|brut[oa]s?|salary|compensation|pay|pago|ofrecemos|imponible|wage|rate)\b/.test(cerca)) continue;
        if (/\b(?:bono|aguinaldo|colacion|movilizacion|bonus|seguro|ventas|facturacion|revenue|raised|funding|ronda)\b/.test(p.slice(Math.max(0, i - 25), i))) continue;
        const suf = (s?: string) => (s === "k" || s === "mil" ? 1000 : s ? 1_000_000 : 1);
        // «800 a 900 mil» y «1,5 a 2 millones»: el primer número hereda la unidad del segundo.
        const crudo = numero(m[2]!, false), a = crudo * suf(m[3] ?? (crudo < 1000 ? m[6] : undefined)), b = m[5] ? numero(m[5], false) * suf(m[6]) : a;
        if (!(a > 0) || !(b > 0)) continue;
        const min = Math.min(a, b), max = Math.max(a, b);
        if (!signo && max < 150_000) continue;
        const moneda = MONEDA[m[1] === "$" ? (m[4] ?? m[7] ?? "") : signo ?? ""] ?? (max >= 150_000 && !/\/ ?year|per year|annual|anual/.test(cerca) && !/k\b/.test(m[0]) ? "CLP" : "USD");
        const periodo: Periodo = /(?:\/|por |per |an? )\s*(?:hora|hour|hr)\b/.test(justo) ? "HORA"
            : /(?:\/|por |per |al |a )\s*(?:ano|year|yr)\b|anual|annual|yearly/.test(justo) ? "ANIO"
            : /(?:\/|por |per |al |a )\s*(?:mes|month|mo)\b|mensual|monthly/.test(justo) ? "MES"
            : (moneda === "USD" || moneda === "EUR") && max >= 18_000 ? "ANIO" : (moneda === "USD" || moneda === "EUR") && max <= 250 ? "HORA" : "MES";
        const s = { min, max, moneda, periodo, liquido: /\bliquid[oa]s?\b|\bnet\b/.test(cerca) };
        const mes = enPesosAlMes(s.max, s, { dolar: 950, euro: 1050, uf: 41_000 });
        if (mes < 150_000 || mes > 60_000_000) continue;
        return s;
    }
    return null;
}

/** El monto tal cual, en pesos al mes (sin descuentos). */
export function enPesosAlMes(monto: number, s: Pick<SueldoOferta, "moneda" | "periodo">, c: Cambio): number {
    const enClp = monto * (s.moneda === "USD" ? c.dolar : s.moneda === "EUR" ? c.euro : s.moneda === "UF" ? c.uf : 1);
    return Math.round(s.periodo === "ANIO" ? enClp / 12 : s.periodo === "HORA" ? enClp * HORAS_MES : enClp);
}

export type Vinculo = "contrato" | "honorarios";
export interface Liquido { min: number; max: number; vinculo: Vinculo }

/** AFP cercana al promedio (1,15 %): el líquido exacto depende de la tuya. */
const COMISION_AFP = 0.0115;

export function aLiquido(s: SueldoOferta, vinculo: Vinculo, c: Cambio, p: ParametrosSueldo, anio = new Date().getFullYear()): Liquido {
    const uno = (monto: number) => {
        const mes = enPesosAlMes(monto, s, c);
        if (s.liquido) return mes;
        if (vinculo === "honorarios") return Math.round(mes * (1 - (RETENCION_HONORARIOS[anio] ?? RETENCION_HONORARIOS[2028]!)));
        return calcularSueldo({ bruto: mes, comisionAfp: COMISION_AFP, salud: { tipo: "fonasa" }, contrato: "indefinido", noImponible: 0 }, p).liquido;
    };
    return { min: uno(s.min), max: uno(s.max), vinculo };
}

/** Cuánto cambia tu sueldo: con la parte baja y la parte alta del rango. */
export function mejora(actual: number, l: Liquido): { min: number; max: number; pctMin: number; pctMax: number } | null {
    if (!(actual > 0)) return null;
    const pct = (x: number) => Math.round(((x - actual) / actual) * 100);
    return { min: l.min - actual, max: l.max - actual, pctMin: pct(l.min), pctMax: pct(l.max) };
}

/** Percentil simple (interpolado) para mostrar el mercado sin que un sueldo suelto lo mueva. */
export function percentil(valores: number[], q: number): number | null {
    if (!valores.length) return null;
    const v = [...valores].sort((a, b) => a - b), k = (v.length - 1) * q, i = Math.floor(k);
    return Math.round(v[i]! + (v[Math.min(i + 1, v.length - 1)]! - v[i]!) * (k - i));
}

const FMT: Record<Moneda, (n: number) => string> = {
    CLP: (n) => `$${Math.round(n).toLocaleString("es-CL")}`, USD: (n) => `US$${Math.round(n).toLocaleString("es-CL")}`,
    EUR: (n) => `€${Math.round(n).toLocaleString("es-CL")}`, UF: (n) => `UF ${n.toLocaleString("es-CL")}`,
};
const PERIODO: Record<Periodo, string> = { MES: "al mes", ANIO: "al año", HORA: "la hora" };
export function escribirSueldo(s: SueldoOferta): string {
    return `${FMT[s.moneda](s.min)}${s.max !== s.min ? ` a ${FMT[s.moneda](s.max)}` : ""} ${PERIODO[s.periodo]}${s.liquido ? " líquidos" : ""}`;
}
