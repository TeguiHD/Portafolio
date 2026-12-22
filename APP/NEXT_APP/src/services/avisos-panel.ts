import "server-only";
import { prisma } from "@/lib/prisma";
import { getRedisClient, isRedisAvailable } from "@/lib/redis";
import { logger } from "@/lib/logger";
import { avisosDe } from "@/lib/estado-servidor";
import { recordatorioDe } from "@/lib/recordatorios";
import { enviar, idDe, pushConfigurado, type Suscripcion } from "@/lib/push";
import type { Carga } from "@/modules/pulse/lib/avisos";
import { estadoServidor } from "@/services/servidor";

/**
 * Los avisos del panel en los equipos del dueño: mensajes, firmas, entradas desde otro equipo, entrevistas y problemas
 * graves del servidor. El contenido viaja cifrado de punta a punta (Web Push) y aun así va lo mínimo: se ve en la pantalla
 * bloqueada. Nunca lanza: un aviso que no sale no puede cortar lo que lo originó.
 */
const LISTA = (usuario: string) => `panel:push:${usuario}`;
const MAX_EQUIPOS = 10;
export interface Equipo { id: string; nombre: string; desde: string }
interface Guardado extends Suscripcion { nombre: string; desde: string }

export async function guardarEquipo(usuario: string, s: Suscripcion, nombre: string): Promise<"ok" | "lleno"> {
    const r = await getRedisClient(), id = idDe(s.endpoint);
    if (!(await r.hExists(LISTA(usuario), id)) && (await r.hLen(LISTA(usuario))) >= MAX_EQUIPOS) return "lleno";
    await r.hSet(LISTA(usuario), id, JSON.stringify({ ...s, nombre: nombre.slice(0, 60), desde: new Date().toISOString() } satisfies Guardado));
    return "ok";
}
export async function quitarEquipo(usuario: string, id: string): Promise<void> { await (await getRedisClient()).hDel(LISTA(usuario), id); }
async function guardados(usuario: string): Promise<[string, Guardado][]> {
    if (!(await isRedisAvailable())) return [];
    return Object.entries(await (await getRedisClient()).hGetAll(LISTA(usuario))).flatMap(([id, t]) => { try { return [[id, JSON.parse(t) as Guardado] as [string, Guardado]]; } catch { return []; } });
}
export const equiposDe = async (usuario: string): Promise<Equipo[]> => (await guardados(usuario)).map(([id, g]) => ({ id, nombre: g.nombre, desde: g.desde })).sort((a, b) => b.desde.localeCompare(a.desde));

export async function avisarUsuario(usuario: string, carga: Carga, urgente = false): Promise<number> {
    if (!pushConfigurado()) return 0;
    try {
        const como = await Promise.all((await guardados(usuario)).map(async ([id, g]) => { const x = await enviar(g, { ...carga, globo: true }, { horas: 24, urgente }); if (x === "ida") await quitarEquipo(usuario, id); return x; }));
        return como.filter((x) => x === "ok").length;
    } catch (e) { logger.warn("[avisos-panel] No salió", { motivo: e instanceof Error ? e.name : "desconocido" }); return 0; }
}
/** A quienes administran el sitio. */
export async function avisarDuenos(carga: Carga, urgente = false): Promise<void> {
    if (!pushConfigurado()) return;
    try { for (const u of await prisma.user.findMany({ where: { role: "SUPERADMIN", isActive: true }, select: { id: true } })) await avisarUsuario(u.id, carga, urgente); } catch (e) { logger.warn("[avisos-panel] No salió", { motivo: e instanceof Error ? e.name : "desconocido" }); }
}

const unaVez = async (clave: string, segundos: number) => (await (await getRedisClient()).set(`panel:push:hecho:${clave}`, "1", { NX: true, EX: segundos })) === "OK";

/** Lo que depende del reloj: entrevistas que se acercan y problemas graves de la máquina (uno por día cada uno). */
export async function rondaPanel(ahora = new Date()): Promise<void> {
    if (!pushConfigurado() || !(await isRedisAvailable())) return;
    const citas = await prisma.jobApplication.findMany({
        where: { nextStepAt: { gt: ahora, lt: new Date(ahora.getTime() + 26 * 3_600_000) }, status: { notIn: ["REJECTED", "CLOSED"] } },
        select: { id: true, userId: true, nextStep: true, nextStepAt: true, company: true, vacancy: { select: { company: true } } },
    });
    for (const c of citas) {
        const x = recordatorioDe({ paso: c.nextStep, cuando: c.nextStepAt!, empresa: c.company ?? c.vacancy.company }, ahora);
        if (x && await unaVez(`cita:${c.id}:${c.nextStepAt!.getTime()}:${x.clase}`, 3 * 86_400)) await avisarUsuario(c.userId, { titulo: x.titulo, cuerpo: x.cuerpo, url: "/admin/jobs/pipeline", etiqueta: `cita-${c.id}` }, x.clase === "pronto");
    }
    for (const a of avisosDe(await estadoServidor(), ahora).filter((x) => x.grave)) if (await unaVez(`servidor:${a.id}`, 86_400)) await avisarDuenos({ titulo: a.titulo, cuerpo: a.detalle, url: "/admin/servidor", etiqueta: `servidor-${a.id}` }, true);
}
