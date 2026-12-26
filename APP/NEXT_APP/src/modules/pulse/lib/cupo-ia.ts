import { getRedisClient, isRedisAvailable } from "@/lib/redis";

/**
 * La parte del radar en la IA gratis, que es una sola para todo el sitio. Sin este tope, un día con muchas noticias (o
 * alguien abriendo una nota tras otra) dejaba sin IA al editor de CV y a Postulaciones hasta la medianoche.
 */
export type UsoRadar = "traducir" | "resumir";
export const TOPES: Record<UsoRadar, number> = { traducir: 25, resumir: 40 };
interface Contador { incr(k: string): Promise<number>; expire(k: string, s: number): Promise<unknown>; set(k: string, v: string): Promise<unknown> }

/** En hora UTC, que es cuando se renueva la cuota. */
export const claveDelDia = (uso: UsoRadar, hoy = new Date()) => `pulse:ia:${uso}:${hoy.toISOString().slice(0, 10)}`;
const contador = async (): Promise<Contador | null> => ((await isRedisAvailable().catch(() => false)) ? ((await getRedisClient()) as unknown as Contador) : null);
const DOS_DIAS = 172_800;

/** Anota una consulta y dice si todavía cabe en el día. */
export async function tomarCupo(uso: UsoRadar, con?: Contador | null, hoy = new Date()): Promise<boolean> {
    try {
        const r = con === undefined ? await contador() : con; if (!r) return false;
        const k = claveDelDia(uso, hoy), n = await r.incr(k);
        if (n === 1) await r.expire(k, DOS_DIAS);
        return n <= TOPES[uso];
    } catch { return false; }
}

/** La IA dijo que se acabó la cuota: no se le vuelve a preguntar hasta que se renueve. */
export async function cupoAgotado(con?: Contador | null, hoy = new Date()): Promise<void> {
    try {
        const r = con === undefined ? await contador() : con; if (!r) return;
        for (const uso of Object.keys(TOPES) as UsoRadar[]) { const k = claveDelDia(uso, hoy); await r.set(k, String(TOPES[uso])); await r.expire(k, DOS_DIAS); }
    } catch { /* se vuelve a notar en la próxima consulta */ }
}
