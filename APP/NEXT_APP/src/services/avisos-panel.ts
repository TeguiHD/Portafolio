import "server-only";
import { prisma } from "@/lib/prisma";
import { getRedisClient, isRedisAvailable } from "@/lib/redis";
import { logger } from "@/lib/logger";
import { avisosDe } from "@/lib/estado-servidor";
import { tituloCaida, vueltaCaida } from "@/lib/caidas";
import { caidasAbiertas } from "@/services/caidas";
import { PUBLICAS } from "@/modules/admin/hoy/datos";
import { nombreRuta } from "@/modules/admin/visitas/nombres";
import { recordatorioDe } from "@/lib/recordatorios";
import { enviar, idDe, pushConfigurado, type Suscripcion } from "@/lib/push";
import type { Carga } from "@/modules/pulse/lib/avisos";
import { maquinaAhora, minutosSaturada } from "@/services/muestras";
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
    // Cada caída avisa una vez y vuelve a avisar cada semana mientras nadie anote la causa.
    for (const c of await caidasAbiertas()) if (await unaVez(`caida:${c.id}`, 7 * 86_400)) await avisarDuenos({ titulo: tituloCaida(c), cuerpo: `${vueltaCaida(c)}. Falta anotar la causa.`, url: "/admin/servidor#caidas", etiqueta: `caida-${c.id}` });
    // Un pico no es noticia; diez minutos seguidos sin dar abasto, sí.
    if (minutosSaturada() >= 10) { const { veredicto: v } = await maquinaAhora(); if (v.nivel === "saturada" && await unaVez("maquina-saturada", 6 * 3600)) await avisarDuenos({ titulo: "La máquina está saturada", cuerpo: v.motivo, url: "/admin/servidor", etiqueta: "maquina-saturada" }, true); }
    await resumenSemanal(ahora);
}

/** Los lunes a las 9 de Chile: cómo le fue al sitio en la semana, comparado con la anterior. */
async function resumenSemanal(ahora: Date): Promise<void> {
    const [dia, hora] = new Intl.DateTimeFormat("en-US", { weekday: "short", hour: "numeric", hourCycle: "h23", timeZone: "America/Santiago" }).formatToParts(ahora).filter((p) => p.type !== "literal").map((p) => p.value);
    if (dia !== "Mon" || Number(hora) < 9 || Number(hora) > 12 || !(await unaVez(`semana:${ahora.toISOString().slice(0, 10)}`, 6 * 86_400))) return;
    const [x] = await prisma.$queryRawUnsafe<{ esta: number; antes: number; pagina: string | null }[]>(`SELECT count(*) FILTER (WHERE "createdAt" >= $1)::int AS esta, count(*) FILTER (WHERE "createdAt" < $1)::int AS antes,
        (SELECT split_part(path, '?', 1) FROM "PageView" WHERE "createdAt" >= $1 AND ${PUBLICAS} AND path <> '/' GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1) AS pagina FROM "PageView" WHERE "createdAt" >= $2 AND ${PUBLICAS}`, new Date(ahora.getTime() - 7 * 86_400_000), new Date(ahora.getTime() - 14 * 86_400_000));
    if (!x?.esta) return;
    const cambio = x.antes ? Math.round(((x.esta - x.antes) / x.antes) * 100) : null;
    await avisarDuenos({ titulo: `Tu semana: ${x.esta.toLocaleString("es-CL")} visitas`, cuerpo: `${cambio === null ? "Es la primera semana medida" : cambio === 0 ? "Igual que la anterior" : `${Math.abs(cambio)} % ${cambio > 0 ? "más" : "menos"} que la anterior`}.${x.pagina ? ` Lo más visto: ${nombreRuta(x.pagina)}.` : ""}`, url: "/admin/analytics", etiqueta: "semana" });
}
