import { hoyChile } from "./fechas";

/**
 * Las cuentas de Finanzas que comparten el resumen, los reportes, las tendencias y el análisis con IA. Un movimiento guarda
 * su día como medianoche UTC, así que los límites de un mes son días en UTC; el día de hoy es el de Chile. Con la hora del
 * servidor, los reportes cambiaban de mes a las 21:00 y las tendencias se saltaban febrero al mirarlas un 31 de marzo.
 */
export interface Mes { anio: number; /** 1 a 12. */ mes: number }
export interface Tramo { inicio: Date; fin: Date }
const utc = (anio: number, mes: number, dia: number) => new Date(Date.UTC(anio, mes - 1, dia));

export const mesDeHoy = (ahora: Date = new Date()): Mes => { const [anio = 1970, mes = 1] = hoyChile(ahora).split("-").map(Number); return { anio, mes }; };
export const moverMes = ({ anio, mes }: Mes, n: number): Mes => { const t = anio * 12 + mes - 1 + n; return { anio: Math.floor(t / 12), mes: (((t % 12) + 12) % 12) + 1 }; };
export const claveMes = ({ anio, mes }: Mes): string => `${anio}-${String(mes).padStart(2, "0")}`;
/** El mes de un día guardado. */
export const claveDe = (fecha: Date): string => fecha.toISOString().slice(0, 7);
export const limites = ({ anio, mes }: Mes): Tramo & { dias: number } => ({ inicio: utc(anio, mes, 1), fin: new Date(utc(anio, mes + 1, 1).getTime() - 1), dias: utc(anio, mes + 1, 0).getUTCDate() });
/** Los últimos `n` meses, con el de hoy al final. */
export const ultimosMeses = (n: number, ahora?: Date): Mes[] => { const hoy = mesDeHoy(ahora); return Array.from({ length: n }, (_, i) => moverMes(hoy, i - n + 1)); };

/** El mes que pide la dirección; sin mes, el de hoy; mal escrito, nada. */
export function leerMes(anio: string | null, mes: string | null, ahora?: Date): Mes | null {
    const hoy = mesDeHoy(ahora), a = anio === null ? hoy.anio : Number(anio), m = mes === null ? hoy.mes : Number(mes);
    return Number.isInteger(a) && Number.isInteger(m) && a >= 2000 && a <= 2100 && m >= 1 && m <= 12 ? { anio: a, mes: m } : null;
}

/**
 * Contra qué se compara un mes. El que está en curso, con los mismos días del anterior: medir 23 días de diciembre contra
 * todo noviembre siempre daba «gastaste menos». `hasta` es ese día, o nada si se compara el mes entero.
 */
export function anterior(m: Mes, ahora: Date = new Date()): Tramo & { hasta: number | null } {
    const previo = moverMes(m, -1), l = limites(previo), hoy = mesDeHoy(ahora), dia = Number(hoyChile(ahora).slice(8, 10));
    if (claveMes(m) !== claveMes(hoy) || dia >= limites(m).dias) return { inicio: l.inicio, fin: l.fin, hasta: null };
    return { inicio: l.inicio, fin: dia >= l.dias ? l.fin : new Date(utc(previo.anio, previo.mes, dia + 1).getTime() - 1), hasta: dia };
}

/** Ingresos y gastos. Mover plata entre cuentas propias no es ninguna de las dos cosas. */
export function totales(movimientos: readonly { type: string; amount: number }[]): { ingresos: number; gastos: number } {
    let ingresos = 0, gastos = 0; for (const t of movimientos) { if (t.type === "INCOME") ingresos += t.amount; else if (t.type === "EXPENSE") gastos += t.amount; }
    return { ingresos, gastos };
}

export interface Movimiento { type: string; amount: number; accountId: string; toAccountId: string | null }
/** Lo que unos movimientos les suman o restan a las cuentas (con signo -1, al deshacerlos), sin las que quedan igual. */
export function netos(movimientos: readonly Movimiento[], signo: 1 | -1 = 1): Map<string, number> {
    const saldo = new Map<string, number>(), sumar = (cuenta: string, monto: number) => saldo.set(cuenta, (saldo.get(cuenta) ?? 0) + monto * signo);
    for (const m of movimientos) {
        if (m.type === "INCOME") sumar(m.accountId, m.amount);
        else if (m.type === "EXPENSE") sumar(m.accountId, -m.amount);
        else if (m.toAccountId) { sumar(m.accountId, -m.amount); sumar(m.toAccountId, m.amount); }
    }
    return new Map([...saldo].filter(([, n]) => n !== 0));
}

const SIN_DECIMALES = new Set(["CLP", "JPY", "COP"]);
/** Un monto en otra moneda, con los decimales que esa moneda usa. */
export const convertir = (monto: number, tasa: number, a: string): number => { const f = SIN_DECIMALES.has(a) ? 1 : 100; return Math.round(monto * tasa * f) / f; };

/** Cuánto cambió, en porcentaje con un decimal. Sin nada antes no hay con qué comparar: 0. */
export const cambio = (ahora: number, antes: number): number => (antes > 0 ? Math.round(((ahora - antes) / antes) * 1000) / 10 : 0);
export const parte = (monto: number, total: number): number => (total > 0 ? (monto / total) * 100 : 0);

/**
 * El tope de gasto del mes. Un presupuesto anual vale un doceavo (antes entraba completo), y si hay uno general manda ese:
 * sumarle los de cada categoría contaba lo mismo dos veces. Con varios para lo mismo, vale el más estricto.
 */
export function presupuestoDelMes(presupuestos: readonly { amount: number; period: string; categoryId: string | null }[], dias: number): number {
    const menor = new Map<string, number>();
    for (const b of presupuestos) {
        const v = b.period === "WEEKLY" ? (b.amount / 7) * dias : b.period === "QUARTERLY" ? b.amount / 3 : b.period === "YEARLY" ? b.amount / 12 : b.amount, k = b.categoryId ?? "";
        menor.set(k, Math.min(v, menor.get(k) ?? Infinity));
    }
    return menor.get("") ?? [...menor.values()].reduce((a, b) => a + b, 0);
}

/** Cómo terminaría el mes: lo fijo ya pagado se cuenta una vez, lo variable sigue al ritmo que lleva y se suma lo fijo que falta. */
export function proyectar({ gastos, dia, dias, porVenir }: { gastos: readonly { amount: number; fijo: boolean }[]; dia: number; dias: number; porVenir: number }): number {
    const suma = (fijo: boolean) => gastos.reduce((a, g) => a + (g.fijo === fijo ? g.amount : 0), 0);
    return suma(true) + (suma(false) / Math.max(1, dia)) * dias + porVenir;
}

interface MesSumado { key: string; income: number; expenses: number; balance: number; count: number }
/** Promedios desde el primer mes con movimientos hasta el último cerrado; el que va a medias solo se usa si es el único. */
export function resumenDeMeses<T extends MesSumado>(meses: readonly T[], enCurso: string): { meses: number; ingreso: number; gasto: number; balance: number; ahorro: number; mejor: T | null; peor: T | null } {
    const primero = meses.findIndex((m) => m.count > 0), vivos = primero < 0 ? [] : meses.slice(primero), cerrados = vivos.filter((m) => m.key !== enCurso), de = cerrados.length ? cerrados : vivos;
    const n = de.length, ingresos = de.reduce((a, m) => a + m.income, 0), gastos = de.reduce((a, m) => a + m.expenses, 0), orden = de.filter((m) => m.count > 0).sort((a, b) => b.balance - a.balance);
    const media = (x: number) => (n ? Math.round(x / n) : 0);
    return { meses: n, ingreso: media(ingresos), gasto: media(gastos), balance: media(ingresos - gastos), ahorro: Math.round(parte(ingresos - gastos, ingresos)), mejor: orden.length > 1 ? orden[0]! : null, peor: orden.length > 1 ? orden.at(-1)! : null };
}

const enDias = (n: number) => (n === 1 ? "1 día" : `${n} días`);
/** El aviso de un pago según cuánto falta. Uno vencido sigue avisando: antes desaparecía de la lista justo al atrasarse. */
export function avisoDeVencimiento(nombre: string, dias: number, antelacion: number): { atrasado: boolean; titulo: string; texto: string } | null {
    if (dias > antelacion) return null;
    if (dias < 0) return { atrasado: true, titulo: `Pago «${nombre}» atrasado`, texto: `Venció hace ${enDias(-dias)}. Si ya lo pagaste, regístralo; si este mes no va, sáltalo.` };
    return { atrasado: false, titulo: `Pago «${nombre}» próximo`, texto: dias === 0 ? `Tu pago de ${nombre} vence hoy.` : `Tu pago de ${nombre} vence en ${enDias(dias)}.` };
}
