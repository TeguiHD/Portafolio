import { DESDE, diaSemana, esHabil, feriadosDe, fechaValida, HASTA, masDias, sumarHabiles, type Feriado } from "@/lib/chile/feriados";
import type { Unidad } from "./leer";

/** Qué días cuentan: los del Estado (lunes a viernes), los de los tribunales civiles (lunes a sábado) o todos. */
export type Cuenta = "estado" | "tribunal" | "corridos";
export interface Vence {
    fecha: string;
    /** Feriados en día de semana que la cuenta se saltó, para poder revisarla a mano. */
    saltados: Feriado[];
    /** El último día caía en uno en que no se atiende y pasó al siguiente hábil. */
    corrida: boolean;
}

const dos = (n: number) => String(n).padStart(2, "0");
/** El mismo número de día, meses después; si ese mes no lo tiene, su último día (Código Civil, artículo 48). */
function masMeses(f: string, n: number): string {
    const [a, m, d] = f.split("-").map(Number) as [number, number, number], meses = a * 12 + m - 1 + n, anio = Math.floor(meses / 12), mes = (meses % 12) + 1;
    return `${anio}-${dos(mes)}-${dos(Math.min(d, new Date(Date.UTC(anio, mes, 0)).getUTCDate()))}`;
}
const enRango = (f: string) => { const a = Number(f.slice(0, 4)); return a >= DESDE && a <= HASTA; };

/** El último día para cumplir. El día del aviso no cuenta: se parte por el siguiente. `null` si no se puede saber sin inventar (horas sueltas, años sin feriados conocidos). */
export function vencer({ aviso, cantidad, unidad, cuenta }: { aviso: string; cantidad: number; unidad: Unidad; cuenta: Cuenta }): Vence | null {
    if (!fechaValida(aviso) || !enRango(aviso) || !(cantidad > 0) || cantidad > 3650) return null;
    const regla = { sabado: cuenta === "tribunal" };
    if (unidad === "hora" && cantidad % 24) return null;
    let fecha: string, corrida = false;
    if (unidad === "mes" || unidad === "ano") { if (!Number.isInteger(cantidad)) return null; fecha = masMeses(aviso, unidad === "ano" ? cantidad * 12 : cantidad); }
    else {
        const dias = unidad === "hora" ? cantidad / 24 : unidad === "semana" ? cantidad * 7 : cantidad; if (!Number.isInteger(dias)) return null;
        if (unidad === "dia" && cuenta !== "corridos") {
            fecha = sumarHabiles(aviso, dias, regla); if (!enRango(fecha)) return null;
            const saltados: Feriado[] = []; for (let a = Number(aviso.slice(0, 4)); a <= Number(fecha.slice(0, 4)); a++) saltados.push(...feriadosDe(a).filter((x) => x.fecha > aviso && x.fecha < fecha && diaSemana(x.fecha) !== 0 && (regla.sabado || diaSemana(x.fecha) !== 6)));
            return { fecha, saltados, corrida: false };
        }
        fecha = masDias(aviso, dias);
    }
    if (!enRango(fecha)) return null;
    // Ante el Estado, un plazo que termina en día inhábil pasa al siguiente hábil (Ley 19.880, artículo 25).
    if (cuenta === "estado" && !esHabil(fecha)) { fecha = sumarHabiles(fecha, 1); corrida = true; if (!enRango(fecha)) return null; }
    return { fecha, saltados: [], corrida };
}
