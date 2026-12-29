/** El clima de un lugar para la cápsula del blog y el escritorio: del archivo del GFS que deja listo scripts/mundo/tiempo.mts, sin pedir nada afuera. */
import { open } from "node:fs/promises";
import { join } from "node:path";
import { codigoDe, dias, enLugar, solDelDia } from "@/lib/clima";
import { ARCHIVO, CABECERA, enElMomento, esquinas, leeCabecera, POR_PUNTO, PUNTOS, serie, type Hora } from "@/modules/mapa/planeta/tiempo";
import type { PulseContextData } from "@/modules/pulse/types";
import type { Lugar } from "./lugar";
import { getWeatherLabel } from "./server-utils";

/** Con una corrida más vieja que esto no se contesta: el recolector lleva más de un día sin traer nada y el pronóstico ya es otro. */
const VIEJA = 36 * 3_600_000, DIAS = 3;

/** Las horas de un lugar. Se leen un encabezado y cuatro trozos de 210 octetos; el archivo, de 55 MB, nunca entra entero en memoria. */
export async function horasDe(carpeta: string, la: number, lo: number): Promise<{ corrida: number; horas: Hora[] } | null> {
    const f = await open(join(carpeta, ARCHIVO), "r").catch((e: NodeJS.ErrnoException) => { if (e.code === "ENOENT") return null; throw e; });
    if (!f) return null;
    try {
        const lee = async (desde: number, n: number) => { const b = new Uint8Array(n), r = await f.read(b, 0, n, desde); if (r.bytesRead !== n) throw new Error("tiempo.bin: cortado"); return b; };
        const c = leeCabecera(await lee(0, CABECERA)); if (!c || (await f.stat()).size !== CABECERA + PUNTOS * POR_PUNTO) throw new Error("tiempo.bin: no es el archivo esperado");
        const e = esquinas(la, lo), trozos = await Promise.all(e.map(([p]) => lee(CABECERA + p * POR_PUNTO, POR_PUNTO)));
        return { corrida: c.corrida, horas: serie(trozos, e.map(([, w]) => w), c.desde) };
    } finally { await f.close(); }
}

/** «2026-11-20» → «vie». Se lee en UTC: es una fecha del lugar, sin hora, y con otra zona caería en el día anterior. */
const DIA = new Intl.DateTimeFormat("es-CL", { weekday: "short", timeZone: "UTC" });
const local = (ms: number, zona: string) => { const { fecha, hora } = enLugar(ms, zona); return `${fecha}T${hora}`; };

/** Null: no hay pronóstico para este momento. */
export async function climaDe(l: Lugar, carpeta: string, ahora = Date.now()): Promise<PulseContextData | null> {
    const r = await horasDe(carpeta, l.la, l.lo), h = r && ahora - r.corrida < VIEJA ? enElMomento(r.horas, ahora) : null;
    if (!r || !h) return null;
    const { fecha } = enLugar(ahora, l.zona), sol = solDelDia(l.la, l.lo, fecha, l.zona), codigo = codigoDe(h);
    return {
        city: l.nombre, country: l.pais, timezone: l.zona, currentTime: local(ahora, l.zona),
        temperature: h.temperatura, windSpeed: Math.hypot(h.este, h.norte), weatherCode: codigo, weatherLabel: getWeatherLabel(codigo),
        isDay: esDeDia(l, ahora, sol),
        sunrise: sol ? local(sol.sale, l.zona) : undefined, sunset: sol ? local(sol.pone, l.zona) : undefined,
        forecast: dias(r.horas, l.zona, ahora, DIAS).map((d) => ({ dayLabel: DIA.format(new Date(d.fecha)).replace(".", ""), tempMax: d.maxima, tempMin: d.minima, weatherCode: d.codigo, weatherLabel: getWeatherLabel(d.codigo) })),
        coordinates: { latitude: l.la, longitude: l.lo },
    };
}
/** Donde el sol no sale o no se pone en todo el día, es de día en el verano de ese hemisferio. */
function esDeDia(l: Lugar, ahora: number, sol: { sale: number; pone: number } | null): boolean {
    if (sol) return ahora >= sol.sale && ahora < sol.pone;
    const mes = new Date(ahora).getUTCMonth(); return (mes >= 3 && mes < 9) === l.la > 0;
}
