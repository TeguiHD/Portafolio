/**
 * Horas extraordinarias según el Código del Trabajo (edición de diciembre de 2026 de la Dirección del Trabajo, artículos
 * 22, 30, 31, 32, 38 y 44) y la fórmula que publica la DT para el sueldo mensual, revisada el 23-12-2026:
 * sueldo ÷ 30 × 28 ÷ (4 × jornada semanal) es la hora ordinaria; la extra lleva un recargo de 50 % o más.
 */

/** Jornada máxima semanal desde cada fecha (Ley 21.561, artículo primero transitorio). */
export const JORNADAS = [
    { desde: "2005-01-01", horas: 45 },
    { desde: "2024-04-26", horas: 44 },
    { desde: "2026-04-26", horas: 42 },
    { desde: "2028-04-26", horas: 40 },
] as const;

/** Entre 18 y 65 años. Ley 21.830. En enero de 2027 se reajusta por IPC: actualizar aquí cuando se publique. */
export const INGRESO_MINIMO = { monto: 553_553, desde: "2026-05-01", ley: "Ley 21.830" };

export const RECARGO_MINIMO = 0.5;
/** Hora ordinaria de un domingo en el comercio (artículo 38): 30 % más, y sobre eso va el recargo de la extra. */
export const RECARGO_DOMINGO = 0.3;
export const DIAS_DESCANSO_MAX = 5;
const JORNADA_PARCIAL = 30;

export const jornadaMaxima = (fecha: string): number => JORNADAS.findLast((j) => fecha >= j.desde)?.horas ?? JORNADAS[0].horas;

export interface DatosHoras {
    /** Sueldo base mensual, en pesos. */
    sueldo: number;
    /** Horas semanales del contrato. */
    jornada: number;
    horas: number;
    /** Horas extra hechas en domingo por quien trabaja en el comercio. */
    horasDomingo?: number;
    recargo?: number;
    /** Un día del período en que se trabajaron (AAAA-MM-DD). */
    fecha: string;
}

export interface ResultadoHoras {
    base: number; baseMinima: boolean;
    jornada: number; jornadaAjustada: boolean;
    recargo: number;
    hora: number; extra: number; extraDomingo: number;
    total: number;
    horasDescanso: number; diasDescanso: number; descansoTopado: boolean;
}

/** El ingreso mínimo que corresponde a esa jornada: entero sobre 30 horas, en proporción si el contrato es parcial. */
function minimoPara(jornada: number, maxima: number, fecha: string): number {
    if (fecha < INGRESO_MINIMO.desde) return 0;
    return jornada > JORNADA_PARCIAL ? INGRESO_MINIMO.monto : Math.round((INGRESO_MINIMO.monto * jornada) / maxima);
}

export function calcularHoras(d: DatosHoras): ResultadoHoras {
    const maxima = jornadaMaxima(d.fecha), jornada = Math.min(d.jornada, maxima), minimo = minimoPara(jornada, maxima, d.fecha);
    const base = Math.max(d.sueldo, minimo), recargo = Math.max(d.recargo ?? RECARGO_MINIMO, RECARGO_MINIMO), domingo = d.horasDomingo ?? 0;
    const hora = ((base / 30) * 28) / (4 * jornada), extra = hora * (1 + recargo), extraDomingo = hora * (1 + RECARGO_DOMINGO) * (1 + recargo);
    // En descanso rige el mismo recargo que en el pago (artículo 32, inciso cuarto).
    const horasDescanso = (d.horas + domingo) * (1 + recargo), dias = horasDescanso / (jornada / 5);
    return {
        base, baseMinima: d.sueldo < minimo, jornada, jornadaAjustada: d.jornada > maxima, recargo, hora, extra, extraDomingo,
        total: Math.round(Number((d.horas * extra + domingo * extraDomingo).toPrecision(13))),
        horasDescanso, diasDescanso: Math.min(dias, DIAS_DESCANSO_MAX), descansoTopado: dias > DIAS_DESCANSO_MAX,
    };
}

export interface Dia { entrada: string; salida: string }

const enMinutos = (hora: string): number | null => { const m = /^(\d{2}):(\d{2})$/.exec(hora); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };

/** Minutos trabajados en un día, sin la colación. Si la salida es antes que la entrada, terminó al otro día. */
export function minutosDelDia(dia: Dia, colacion: number): number | null {
    const a = enMinutos(dia.entrada), b = enMinutos(dia.salida);
    if (a === null || b === null) return null;
    return Math.max(0, (b <= a ? b + 1440 : b) - a - colacion);
}

/** Lo trabajado en la semana y lo que pasa de la jornada, en minutos. `pasaDelDia`: más de dos horas extra por día trabajado. */
export function horasDeLaSemana(dias: (Dia | null)[], colacion: number, jornada: number) {
    const m = dias.map((d) => (d ? minutosDelDia(d, colacion) : null)).filter((x): x is number => x !== null && x > 0);
    const trabajados = m.reduce((s, x) => s + x, 0), extra = Math.max(0, trabajados - jornada * 60);
    return { trabajados, extra, dias: m.length, pasaDelDia: extra > m.length * 120 };
}
