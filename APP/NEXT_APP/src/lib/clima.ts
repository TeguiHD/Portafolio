/**
 * Del pronóstico cada 3 horas a lo que se lee de un vistazo: qué cielo hay, la máxima y la mínima de cada día del lugar, y a qué hora sale y se
 * pone el sol. Todo es del modelo: ninguna de estas cifras es una medición.
 */
import type { Hora } from "@/modules/mapa/planeta/tiempo";

const HORA = 3_600_000, RAD = Math.PI / 180;

/** El código del cielo de la OMM, el que ya usan los íconos. La lluvia es la de 3 horas: menos de 0,3 mm no moja y se ve como nublado. */
export function codigoDe({ lluvia, nubes, nieve }: Pick<Hora, "lluvia" | "nubes" | "nieve">): number {
    if (lluvia >= 0.3) { const porHora = lluvia / 3, fuerza = porHora < 2.5 ? 0 : porHora < 7.6 ? 1 : 2; return (nieve ? 71 : 61) + 2 * fuerza; }
    return nubes < 12 ? 0 : nubes < 38 ? 1 : nubes < 80 ? 2 : 3;
}

/** La fecha y la hora de un lugar: «2026-12-29» y «07:30». */
export function enLugar(ms: number, zona: string): { fecha: string; hora: string } {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: zona, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(ms).map((x) => [x.type, x.value]));
    return { fecha: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}` };
}

export interface Dia { fecha: string; maxima: number; minima: number; codigo: number }
/** Los días del lugar, de su medianoche a la siguiente. Un día sale solo si el modelo lo cubre entero: con medio día la máxima sería otra. */
export function dias(horas: readonly Hora[], zona: string, desde: number, cuantos: number): Dia[] {
    const porDia = new Map<string, Hora[]>();
    for (const h of horas) { const { fecha } = enLugar(h.hora, zona); porDia.set(fecha, [...(porDia.get(fecha) ?? []), h]); }
    const hoy = enLugar(desde, zona).fecha;
    return [...porDia].filter(([fecha, l]) => fecha >= hoy && l.length >= 7).sort(([a], [b]) => (a < b ? -1 : 1)).slice(0, cuantos).map(([fecha, l]) => {
        const t = l.map((h) => h.temperatura), moja = l.filter((h) => h.lluvia >= 0.3);
        // Con lluvia manda el rato más fuerte; sin lluvia, cómo estuvo el cielo en promedio.
        const peor = moja.reduce<Hora | null>((m, h) => (!m || h.lluvia > m.lluvia ? h : m), null), nubes = l.reduce((s, h) => s + h.nubes, 0) / l.length;
        return { fecha, maxima: Math.max(...t), minima: Math.min(...t), codigo: codigoDe(peor ?? { lluvia: 0, nubes, nieve: false }) };
    });
}

/** La posición del sol en un momento: su declinación y cuánto se adelanta o atrasa el mediodía (fórmulas de la NOAA, un minuto de error). */
function sol(ms: number) {
    const s = (ms / 86_400_000 + 2_440_587.5 - 2_451_545) / 36_525, L = (280.46646 + s * (36_000.76983 + s * 0.0003032)) * RAD, M = (357.52911 + s * (35_999.05029 - 0.0001537 * s)) * RAD, e = 0.016708634 - s * (0.000042037 + 0.0000001267 * s);
    const C = (Math.sin(M) * (1.914602 - s * (0.004817 + 0.000014 * s)) + Math.sin(2 * M) * (0.019993 - 0.000101 * s) + Math.sin(3 * M) * 0.000289) * RAD, om = (125.04 - 1934.136 * s) * RAD, lam = L + C - (0.00569 + 0.00478 * Math.sin(om)) * RAD, ob = (23.439291 - 0.0130042 * s + 0.00256 * Math.cos(om)) * RAD;
    const y = Math.tan(ob / 2) ** 2, atraso = 4 * (y * Math.sin(2 * L) - 2 * e * Math.sin(M) + 4 * e * y * Math.sin(M) * Math.cos(2 * L) - 0.5 * y * y * Math.sin(4 * L) - 1.25 * e * e * Math.sin(2 * M)) / RAD;
    return { declinacion: Math.asin(Math.sin(ob) * Math.sin(lam)), atraso };
}
/** A qué hora sale y se pone el sol ese día del lugar, en milisegundos y al minuto. Null donde no sale o no se pone. */
export function solDelDia(la: number, lo: number, fecha: string, zona: string): { sale: number; pone: number } | null {
    // El mediodía solar que cae en esa fecha del lugar: con zonas de +13 o −11 el de esa fecha en Greenwich es otro día.
    const base = Date.parse(`${fecha}T12:00:00Z`) - lo * 4 * 60_000, medio = [-1, 0, 1].map((d) => base + d * 24 * HORA).find((t) => enLugar(t, zona).fecha === fecha) ?? base;
    const en = (signo: number) => {
        let t = medio;
        for (let i = 0; i < 3; i++) {
            const { declinacion, atraso } = sol(t), c = (Math.sin(-0.833 * RAD) - Math.sin(la * RAD) * Math.sin(declinacion)) / (Math.cos(la * RAD) * Math.cos(declinacion));
            if (!(Math.abs(c) <= 1)) return NaN;
            t = medio - atraso * 60_000 + signo * (Math.acos(c) / RAD) * 4 * 60_000;
        }
        return t;
    };
    const sale = en(-1), pone = en(1); const minuto = (t: number) => Math.round(t / 60_000) * 60_000; return Number.isFinite(sale) && Number.isFinite(pone) ? { sale: minuto(sale), pone: minuto(pone) } : null;
}
