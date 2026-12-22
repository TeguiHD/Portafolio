/**
 * Finiquito de un trabajador dependiente en Chile. Cada pago tiene su propia base, y ahí se equivocan casi todas las
 * calculadoras (Código del Trabajo, edición de la Dirección del Trabajo de diciembre de 2026):
 * - Años de servicio (art. 163): solo por necesidades de la empresa o desahucio (art. 161) y con un año o más. Treinta
 *   días por año y fracción superior a seis meses, hasta 330 días.
 * - Aviso previo (arts. 161 y 162): un mes, si no avisaron con treinta días.
 * - Obra o faena (art. 163 inc. 3): 2,5 días por mes y fracción superior a quince días, desde el primer mes.
 *   Estas tres usan la última remuneración mensual del art. 172: todo lo mensual, con la gratificación mensual, la colación
 *   y la movilización (Ord. 2461/40 de 2011), y con un tope de 90 UF.
 * - Vacaciones (arts. 67 y 73): 1,25 días hábiles por mes, llevados a días corridos desde el día siguiente al término.
 *   Usan solo el sueldo y el promedio de lo variable (art. 71): sin gratificación (Ord. 836/46 de 2004), colación ni
 *   movilización (Ord. 3402/196 de 1999), y sin tope.
 * No cubre trabajadores de casa particular, contratos anteriores al 14-08-1981 ni indemnizaciones pactadas.
 */
import { diasEntre, esHabil, masDias } from "./feriados";

export type Causal = "empresa" | "renuncia" | "acuerdo" | "plazo" | "obra" | "falta";
export interface Tiempo { anios: number; meses: number; dias: number }
export interface DatosFiniquito {
    inicio: string;
    /** Último día trabajado. */
    termino: string;
    causal: Causal;
    sueldo: number;
    /** Lo que se paga cada mes como gratificación (no la que se paga una vez al año). */
    gratificacion: number;
    /** Colación y movilización mensuales. */
    noImponible: number;
    /** Promedio de comisiones y otros pagos variables de los últimos tres meses. */
    variable: number;
    /** ¿Avisaron por escrito con treinta días o más? */
    avisoPrevio: boolean;
    /** Días hábiles de años ya cumplidos que no se tomaron. */
    vacacionesPendientes: number;
    /** Sumar los días trabajados del último mes que aún no se pagan. */
    pagarMes: boolean;
    /** Aporte del empleador al seguro de cesantía: puede descontarlo de los años de servicio (Ley 19.728, art. 13). */
    seguroCesantia: number;
    /** UF del último día del mes anterior al pago. */
    uf: number;
}
export interface Feriado { habiles: number; inhabiles: number; corridos: number; hasta: string }
export interface Finiquito {
    tiempo: Tiempo;
    baseIndemnizacion: number; topada: boolean; baseFeriado: number;
    anios: number; porAnios: number; porAviso: number;
    diasObra: number; porObra: number;
    feriado: Feriado; porFeriado: number;
    diasMes: number; porMes: number;
    descuentoCesantia: number; total: number;
    /** Lo que un juez ordenaría por años, aviso y recargo si el despido no se justificó (art. 168). Null si no hubo despido. */
    siInjustificado: { recargo: number; monto: number; total: number } | null;
}
/** Recargo sobre los años de servicio, en porcentaje. Con las causales 1, 5 y 6 del art. 160 sin motivo plausible sube a 100. */
const RECARGO: Partial<Record<Causal, number>> = { empresa: 30, plazo: 50, falta: 80 };

export const TOPE_UF = 90;
export const TOPE_ANIOS = 11;
export const DIAS_POR_MES = 15 / 12;

/** Años, meses y días de servicio, contando el primer y el último día: del 1 de marzo al 28 de febrero es un año. */
export function tiempoEntre(inicio: string, termino: string): Tiempo {
    const fin = masDias(termino, 1);
    const [a1, m1, d1] = inicio.split("-").map(Number) as [number, number, number], [a2, m2, d2] = fin.split("-").map(Number) as [number, number, number];
    let meses = (a2 - a1) * 12 + (m2 - m1);
    if (d2 < d1) meses--;
    // El aniversario del mes; si ese mes es más corto (31 de enero → febrero), su último día.
    const mesBase = m1 - 1 + meses, ultimo = new Date(Date.UTC(a1, mesBase + 1, 0)).getUTCDate();
    const corte = new Date(Date.UTC(a1, mesBase, Math.min(d1, ultimo))).toISOString().slice(0, 10);
    return { anios: Math.floor(meses / 12), meses: meses % 12, dias: diasEntre(corte, fin) };
}

export function aniosIndemnizables({ anios, meses, dias }: Tiempo): number {
    if (anios < 1) return 0;
    return Math.min(TOPE_ANIOS, anios + (meses > 6 || (meses === 6 && dias > 0) ? 1 : 0));
}

/** Días hábiles de vacaciones ganados desde el último aniversario. Como la DT en su ejemplo, sin contar el día de término. */
export function feriadoProporcional(inicio: string, termino: string): number {
    const { meses, dias } = tiempoEntre(inicio, termino);
    return meses * DIAS_POR_MES + (Math.max(0, dias - 1) * DIAS_POR_MES) / 30;
}

/** Lleva días hábiles de vacaciones a días corridos, desde el día siguiente al término. El sábado es inhábil (art. 69). */
export function corridosDeFeriado(termino: string, habiles: number): Feriado {
    let f = termino, inhabiles = 0;
    // El redondeo quita el polvo de los decimales (12,500000000000002 no es un día más).
    for (let faltan = Math.round(habiles * 1e6) / 1e6; faltan > 0;) { f = masDias(f, 1); if (esHabil(f)) faltan--; else inhabiles++; }
    return { habiles, inhabiles, corridos: habiles + inhabiles, hasta: f };
}

/** Días del último mes que se pagan: el mes completo vale 30, tenga 28 o 31. */
function diasDelMes(inicio: string, termino: string): number {
    const primero = `${termino.slice(0, 7)}-01`, completo = masDias(termino, 1).slice(0, 7) !== termino.slice(0, 7);
    if (inicio > primero) return Math.min(30, diasEntre(inicio, termino) + 1);
    return completo ? 30 : Math.min(30, Number(termino.slice(8)));
}

export function calcularFiniquito(d: DatosFiniquito): Finiquito {
    const peso = (n: number) => Math.round(Number(n.toPrecision(15)));
    const tiempo = tiempoEntre(d.inicio, d.termino), tope = peso(TOPE_UF * d.uf);
    const mensual = d.sueldo + d.gratificacion + d.noImponible + d.variable, baseIndemnizacion = Math.min(mensual, tope), baseFeriado = d.sueldo + d.variable;
    const anios = d.causal === "empresa" ? aniosIndemnizables(tiempo) : 0;
    const porAnios = peso(baseIndemnizacion * anios), porAviso = d.causal === "empresa" && !d.avisoPrevio ? peso(baseIndemnizacion) : 0;
    const mesesObra = tiempo.anios * 12 + tiempo.meses, diasObra = d.causal === "obra" && mesesObra >= 1 ? 2.5 * (mesesObra + (tiempo.dias > 15 ? 1 : 0)) : 0;
    const porObra = peso((baseIndemnizacion / 30) * diasObra);
    const feriado = corridosDeFeriado(d.termino, d.vacacionesPendientes + feriadoProporcional(d.inicio, d.termino));
    const porFeriado = peso((baseFeriado / 30) * feriado.corridos);
    const diasMes = d.pagarMes ? diasDelMes(d.inicio, d.termino) : 0;
    const porMes = peso(((d.sueldo + d.gratificacion + d.noImponible) / 30) * diasMes);
    const descuentoCesantia = Math.min(porAnios, d.seguroCesantia);
    const recargo = RECARGO[d.causal], legal = peso(baseIndemnizacion * aniosIndemnizables(tiempo)), aviso = d.causal === "empresa" && d.avisoPrevio ? 0 : peso(baseIndemnizacion);
    const monto = peso((legal * (recargo ?? 0)) / 100);
    return {
        tiempo, baseIndemnizacion, topada: mensual > tope, baseFeriado, anios, porAnios, porAviso, diasObra, porObra, feriado, porFeriado, diasMes, porMes,
        descuentoCesantia, total: porAnios + porAviso + porObra + porFeriado + porMes - descuentoCesantia,
        siInjustificado: recargo ? { recargo, monto, total: legal + aviso + monto } : null,
    };
}
