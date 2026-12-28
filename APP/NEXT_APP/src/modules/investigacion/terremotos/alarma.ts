import datos from "./datos.json" with { type: "json" };

/** La alarma de /investigacion/terremotos: suena en una zona cuando junta N sismos de 4,8 o más en 30 días. Los tiempos van en centésimas de día desde el 1 de enero de 1985. */
export const MESES = 504, TOPE = 40, DIA = 100, MES = 30 * DIA;
export const FIN = datos.fin, CURVAS: number[][] = datos.curvas;
export const NOMBRES = ["Arica a Tocopilla", "Antofagasta a Copiapó", "Vallenar a La Ligua", "Santiago a Angol", "Temuco a Aysén"];
export interface Grande { zona: number; t: number; mag: number; anio: number }
export const GRANDES: Grande[] = (datos.grandes as [number, number, number, string][]).map(([zona, t, mag, fecha]) => ({ zona, t, mag, anio: Number(fecha.slice(0, 4)) }));
const TIEMPOS = datos.zonas.map((z) => { let t = 0; return z.map((d) => (t += d)); });
export interface Aviso { zona: number; desde: number; hasta: number; que: "falso" | "acierto" | "replicas" }

/** Cada aviso parte cuando la cuenta llega a N y se apaga 30 días después de la última vez que se cumplió. Tras un 7 o más, durante un año, son réplicas y se cuentan aparte. */
export function avisos(n: number): Aviso[] {
    return TIEMPOS.flatMap((t, zona) => {
        const tramos: [number, number][] = [];
        for (let i = n - 1; i < t.length; i++) {
            const primero = t[i - n + 1]!, ahora = t[i]!; if (ahora - primero > MES) continue;
            const hasta = primero + 2 * MES, ultimo = tramos.at(-1);
            if (ultimo && ahora <= ultimo[1]) ultimo[1] = Math.max(ultimo[1], hasta); else tramos.push([ahora, hasta]);
        }
        return tramos.filter(([, b]) => b > 0).map(([desde, hasta]) => {
            const acierta = GRANDES.some((g) => g.zona === zona && desde < g.t && g.t <= hasta);
            return { zona, desde, hasta, que: acierta ? "acierto" as const : datos.sietes[zona]!.some((s) => desde - s >= 0 && desde - s <= 365 * DIA) ? "replicas" as const : "falso" as const };
        });
    });
}
export function cuenta(lista: Aviso[]) {
    const suena = lista.filter((a) => a.que !== "replicas").length, acierta = lista.filter((a) => a.que === "acierto").length;
    const vistos = GRANDES.filter((g) => lista.some((a) => a.que === "acierto" && a.zona === g.zona && a.desde < g.t && g.t <= a.hasta)).length;
    return { suena, acierta, vistos, perdidos: GRANDES.length - vistos };
}
/** La cuenta de cada mes, como un perfil de escalones. */
export const perfil = (m: number[]) => `M0 ${TOPE}${m.map((v, i) => (v === m[i - 1] ? "" : `V${TOPE - Math.min(v, TOPE)}`) + `H${i + 1}`).join("").replace(/(H\d+)(?=H)/g, "")}V${TOPE}Z`;
export const LUNA = datos.luna, REPLICAS = datos.replicas;
