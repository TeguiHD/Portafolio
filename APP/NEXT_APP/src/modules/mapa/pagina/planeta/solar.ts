/** La línea de la tormenta solar: qué nivel hay, qué puede fallar y dónde podría verse una aurora. */
import type { SolarAhora } from "../../planeta/solar";
import type { Minuto } from "../../tipos";
import { BAJANDO, conEdad, cuandoSera } from "../filas";
import { lee, type Campo } from "../malla";
import type { Rampa } from "../pinturas";
import { SIN_RESPUESTA, type FilaMundo } from "./filas";

/** Los nombres de la escala de la NOAA. */
const NIVEL = ["", "Leve", "Moderada", "Fuerte", "Severa", "Extrema"] as const;
/** Lo que esa escala dice que puede pasar, para quien no opera un satélite. */
const PUEDE = ["", "Casi no se nota", "La radio de onda corta puede fallar cerca de los polos", "El GPS y la radio de onda corta pueden fallar a ratos", "El GPS puede fallar por horas y puede haber problemas en las redes eléctricas", "El GPS y la radio pueden fallar por días, y algunas redes eléctricas podrían caerse"] as const;
/** Bajo esto no se pinta: con menos de 10 % casi nunca se ve. */
export const RAMPA_AURORA: Rampa = [[9, 40, 190, 120, 0], [10, 40, 190, 120, 0.3], [40, 60, 210, 130, 0.65], [90, 150, 230, 120, 0.9]];
const DESDE_CHILE = [["Punta Arenas", -53.16, -70.91], ["Puerto Williams", -54.93, -67.61]] as const;
const por = (c: Campo, la: number, lo: number) => { const v = lee(c, la, lo); return v === null ? null : `${Math.round(v)}\u00a0%`; };

/** `campo`: la probabilidad de aurora, si ya se abrió la línea. Null si no se pudo bajar. */
export function filaSolar(x: SolarAhora | null | undefined, ahora: Minuto, campo?: Campo | null, para?: Minuto | null): FilaMundo {
    const base = { id: "solar" as const, origen: { n: "NOAA, clima espacial", url: "https://www.spaceweather.gov/" }, items: [], regla: "", cuantos: "" };
    if (!x || x.estado === "sin-dato") return { ...base, cifra: null, unidad: x === undefined ? BAJANDO : "Sin datos por ahora", nota: "", corta: "", aviso: x?.dice || (x === null ? SIN_RESPUESTA : ""), hasta: null };
    const nota = [
        PUEDE[x.g], x.r ? `Una llamarada corta la radio de onda corta donde es de día, nivel ${x.r} de 5` : "", x.s ? `Hay partículas que afectan a satélites y a vuelos por los polos, nivel ${x.s} de 5` : "",
        x.manana === null ? "" : x.manana ? `Mañana se espera una ${NIVEL[x.manana]!.toLowerCase()}` : x.g ? "Mañana no se espera" : "Mañana tampoco se espera",
    ].filter(Boolean).join(". ");
    const lugares = campo ? DESDE_CHILE.map(([n, la, lo]) => `${por(campo, la, lo)} en ${n}`) : [];
    return {
        ...base, cifra: x.g ? NIVEL[x.g]! : "Sin tormenta", unidad: x.g ? `, nivel ${x.g} de 5` : "", corta: conEdad(x.g ? `, nivel ${x.g}` : "", x.hasta, ahora), nota, aviso: x.dice, hasta: x.hasta,
        ...(campo && { deChile: [`Desde Chile, probabilidad de ver una aurora: ${lugares.join(" y ")}.`] }),
        fuera: campo === null ? "El mapa de auroras no se pudo bajar. Se vuelve a pedir solo." : campo && para ? `En verde, donde hay 10\u00a0% o más ${cuandoSera(para, ahora)}. Solo se ve de noche y con el cielo despejado.` : "",
    };
}
export function diceAurora(c: Campo, p: { la: number; lo: number }, para: Minuto | null, ahora: Minuto): string {
    const v = por(c, p.la, p.lo);
    return v === null ? "" : `${v} de probabilidad de aurora${para === null ? "" : ` ${cuandoSera(para, ahora)}`}.`;
}
