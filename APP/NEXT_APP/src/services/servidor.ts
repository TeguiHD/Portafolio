import { saludFuentes } from "@/modules/pulse/lib/news-service";
import "server-only";
import os from "node:os";
import { readFile, statfs } from "node:fs/promises";
import { prisma } from "@/lib/prisma";
import { getRedisClient } from "@/lib/redis";
import { logger } from "@/lib/logger";
import { tituloCaida, vueltaCaida } from "@/lib/caidas";
import { leerReinicios, type EstadoServidor } from "@/lib/estado-servidor";
import { caidasAbiertas } from "@/services/caidas";

/**
 * El estado de la máquina, leído desde adentro del contenedor con lo que cualquier proceso puede leer.
 * Reemplaza al panel que entraba por SSH: el sitio ya no guarda ninguna llave de la máquina ni ejecuta comandos.
 */
const ESPERA_MS = 3_000;
async function intentar<T>(que: string, f: () => Promise<T>): Promise<T | null> {
    let reloj: NodeJS.Timeout | undefined;
    try {
        return await Promise.race([f(), new Promise<never>((_, no) => { reloj = setTimeout(() => no(new Error("sin respuesta")), ESPERA_MS); })]);
    } catch (e) {
        logger.warn("[servidor] No se pudo leer una medida", { que, motivo: e instanceof Error ? e.message.slice(0, 80) : "error" });
        return null;
    } finally { clearTimeout(reloj); }
}
const leer = (ruta: string) => readFile(ruta, "utf8").catch(() => null);

async function memoria() {
    const t = await leer("/proc/meminfo"), kb = (k: string) => Number(new RegExp(`^${k}:\\s+(\\d+)`, "m").exec(t ?? "")?.[1] ?? NaN) * 1024;
    const total = kb("MemTotal"), libre = kb("MemAvailable");
    return Number.isFinite(total) && Number.isFinite(libre) ? { usada: total - libre, total } : null;
}
/** /app/uploads es una carpeta del servidor: su disco es el del servidor. Fuera de Docker vale la carpeta actual. */
async function disco() {
    const s = await statfs("/app/uploads").catch(() => statfs("."));
    return { usado: (s.blocks - s.bfree) * s.bsize, total: (s.blocks - s.bfree + s.bavail) * s.bsize };
}
async function sitio(): Promise<EstadoServidor["sitio"]> {
    const [actual, tope, version] = await Promise.all([leer("/sys/fs/cgroup/memory.current"), leer("/sys/fs/cgroup/memory.max"), leer(".next/BUILD_ID")]);
    const max = Number(tope), usada = Number(actual);
    return {
        usada: max > 0 && usada > 0 ? usada : process.memoryUsage().rss, tope: max > 0 ? max : null,
        arribaDesde: new Date(Date.now() - process.uptime() * 1000), version: version?.trim() || null, node: process.versions.node,
    };
}
async function base() {
    const antes = performance.now();
    await prisma.$queryRaw`SELECT 1`;
    const ms = performance.now() - antes;
    const [[uso], tablas] = await Promise.all([
        prisma.$queryRaw<{ bytes: number; conexiones: number }[]>`SELECT pg_database_size(current_database())::float8 AS bytes, (SELECT count(*) FROM pg_stat_activity WHERE datname = current_database())::int AS conexiones`,
        prisma.$queryRaw<{ nombre: string; bytes: number; filas: number }[]>`SELECT relname AS nombre, pg_total_relation_size(relid)::float8 AS bytes, n_live_tup::float8 AS filas FROM pg_stat_user_tables ORDER BY 2 DESC LIMIT 6`,
    ]);
    return { bytes: uso?.bytes ?? 0, conexiones: uso?.conexiones ?? 0, ms, tablas };
}
async function redis() {
    const c = await getRedisClient(), antes = performance.now();
    await c.ping();
    const ms = performance.now() - antes;
    return { bytes: Number(/^used_memory:(\d+)/m.exec(await c.info("memory"))?.[1] ?? 0), ms };
}
/** Lo escribe respaldo.sh del servidor al terminar bien; la carpeta entra al contenedor en solo lectura. */
async function respaldo() {
    const t = await leer(process.env.ESTADO_RESPALDO || "/estado/respaldo.json");
    if (!t) return null;
    const d = JSON.parse(t) as { fecha?: unknown; bytes?: unknown }, fecha = new Date(String(d.fecha));
    return Number.isNaN(fecha.getTime()) ? null : { fecha, bytes: Number(d.bytes) || 0 };
}
/** También de respaldo.sh: cómo le fue a la copia que se manda por correo. */
async function copiaFuera() {
    const t = await leer(process.env.ESTADO_COPIA || "/estado/respaldo-correo.json");
    if (!t) return null;
    const d = JSON.parse(t) as { bien?: unknown; ultima?: unknown }, ultima = typeof d.ultima === "string" && d.ultima ? new Date(d.ultima) : null;
    return { bien: d.bien === true, ultima: ultima && !Number.isNaN(ultima.getTime()) ? ultima : null };
}

/** De autosanar.sh: lo que levantó solo. Sin archivo, nunca tuvo que actuar. */
const reinicios = async () => leerReinicios(await leer(process.env.ESTADO_REINICIOS || "/estado/reinicios.json"));

export async function estadoServidor(): Promise<EstadoServidor> {
    const [m, d, s, b, r, copia, afuera, solo, caidas] = await Promise.all([intentar("memoria", memoria), intentar("disco", disco), sitio(), intentar("base", base), intentar("redis", redis), intentar("respaldo", respaldo), intentar("copia fuera", copiaFuera), intentar("reinicios", reinicios), intentar("caídas", caidasAbiertas)]);
    return {
        memoria: m, disco: d, sitio: s, base: b, redis: r, respaldo: copia, copiaFuera: afuera, reinicios: solo ?? [], caidas: (caidas ?? []).map((c) => ({ titulo: tituloCaida(c), vuelta: vueltaCaida(c) })), carga: { minuto: os.loadavg()[0]!, nucleos: os.availableParallelism() }, maquinaDesde: new Date(Date.now() - os.uptime() * 1000),
        servicios: { correo: !!(process.env.AVISO_CONTACTO_URL && process.env.AVISO_CONTACTO_TOKEN), ia: !!(process.env.IA_PANEL_URL && process.env.IA_PANEL_TOKEN), push: !!(process.env.WEB_PUSH_VAPID_PUBLIC_KEY && process.env.WEB_PUSH_VAPID_PRIVATE_KEY) },
        fuentes: { total: saludFuentes().length, caidas: saludFuentes().filter((f) => !f.bien) },
    };
}
