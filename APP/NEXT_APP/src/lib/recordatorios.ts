/** Cuándo recordar una entrevista y con qué palabras: la víspera (entre las 9 y las 22) y una hora antes. */
const ZONA = "America/Santiago", HORA = 3_600_000;
const partes = (d: Date) => Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: ZONA, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(d).map((x) => [x.type, x.value]));
const dia = (d: Date) => { const p = partes(d); return `${p.year}-${p.month}-${p.day}`; };

export interface Recordatorio { clase: "vispera" | "pronto"; titulo: string; cuerpo: string }
export function recordatorioDe(c: { paso: string | null; cuando: Date; empresa: string | null }, ahora: Date): Recordatorio | null {
    const falta = c.cuando.getTime() - ahora.getTime();
    if (falta <= 0) return null;
    const hora = c.cuando.toLocaleTimeString("es-CL", { timeZone: ZONA, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    const paso = c.paso?.trim() || "Tienes un paso de tu postulación", cuerpo = c.empresa ? `Con ${c.empresa}` : "Está en Seguimiento";
    if (falta <= 75 * 60_000) return { clase: "pronto", titulo: `${paso}, a las ${hora}`, cuerpo: `${cuerpo}. Empieza en ${Math.max(1, Math.round(falta / 60_000))} minutos.` };
    const h = Number(partes(ahora).hour);
    if (dia(c.cuando) === dia(new Date(ahora.getTime() + 24 * HORA)) && h >= 9 && h < 22) return { clase: "vispera", titulo: `Mañana a las ${hora}: ${paso}`, cuerpo: `${cuerpo}. Repasa la ficha del cargo y lo que conviene aprender.` };
    return null;
}
