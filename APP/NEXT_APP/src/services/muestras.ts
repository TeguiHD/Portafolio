import "server-only";
import { readFile, statfs } from "node:fs/promises";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import { leerContenedores, presion, resumir, tiemposCpu, usoCpu, veredicto, type Contenedor, type Muestra, type Veredicto } from "@/lib/maquina";

/**
 * La historia de la máquina. Una medida por minuto queda en memoria (la última hora, para ver «ahora») y cada cinco minutos se
 * guarda una fila. Cuesta leer unos archivos de /proc y una consulta vacía a la base: no se nota.
 */
const leer = (ruta: string) => readFile(ruta, "utf8").catch(() => null);
const MINUTO = 60_000, CADA = 5, HORA = 60;

interface Estado { reloj: NodeJS.Timeout | null; minutos: Muestra[]; juntas: Muestra[]; cpu: { ocupado: number; total: number } | null; saturada: number }
// En globalThis: Next puede cargar este módulo dos veces (instrumentation y una página) y la historia es una sola.
const g = globalThis as { __muestras?: Estado };
const e = (g.__muestras ??= { reloj: null, minutos: [], juntas: [], cpu: null, saturada: 0 });

async function medirAhora(desde: { ocupado: number; total: number } | null): Promise<{ m: Muestra; cpu: { ocupado: number; total: number } | null }> {
    const [stat, mem, pCpu, pMem, pDisco, usada, tope, s] = await Promise.all([
        leer("/proc/stat"), leer("/proc/meminfo"), leer("/proc/pressure/cpu"), leer("/proc/pressure/memory"), leer("/proc/pressure/io"),
        leer("/sys/fs/cgroup/memory.stat"), leer("/sys/fs/cgroup/memory.max"), statfs("/app/uploads").catch(() => statfs(".")),
    ]);
    const kb = (k: string) => Number(new RegExp(`^${k}:\\s+(\\d+)`, "m").exec(mem ?? "")?.[1] ?? 0), total = kb("MemTotal");
    // Del sitio cuenta lo que no se puede soltar: la caché de archivos que el sistema guarda por él se libera sola.
    const propia = Number(/^anon (\d+)/m.exec(usada ?? "")?.[1] ?? 0), max = Number(tope), cpu = tiemposCpu(stat), uso = desde && cpu ? usoCpu(desde, cpu) : 0;
    const antes = performance.now();
    const baseMs = await Promise.race([prisma.$queryRaw`SELECT 1`.then(() => performance.now() - antes), new Promise<null>((r) => setTimeout(() => r(null), 3000))]).catch(() => null);
    return {
        cpu,
        m: {
            momento: new Date(), cpu: uso, cpuMax: uso, memoria: total ? ((total - kb("MemAvailable")) / total) * 100 : 0, disco: (s.blocks - s.bfree) / Math.max(1, s.blocks - s.bfree + s.bavail) * 100,
            esperaCpu: presion(pCpu), esperaMem: presion(pMem), esperaDisco: presion(pDisco), sitio: max > 0 ? (propia / max) * 100 : 0, baseMs,
        },
    };
}

async function minuto() {
    const { m, cpu } = await medirAhora(e.cpu), habia = e.cpu !== null;
    e.cpu = cpu;
    if (!habia) return; // la primera solo sirve para comparar
    e.minutos.push(m); if (e.minutos.length > HORA) e.minutos.shift();
    e.saturada = veredicto(m).nivel === "saturada" ? e.saturada + 1 : 0;
    e.juntas.push(m);
    if (e.juntas.length < CADA) return;
    const fila = resumir(e.juntas.splice(0))!;
    await prisma.muestraServidor.create({ data: fila });
}

/** Parte con el servidor (src/instrumentation.ts). Llamarla dos veces no hace nada. */
export function empezarMuestras() {
    if (e.reloj) return;
    const vuelta = () => { minuto().catch((x) => logger.warn("[muestras] No se pudo medir", { motivo: x instanceof Error ? x.name : "error" })); };
    vuelta();
    e.reloj = setInterval(vuelta, MINUTO); e.reloj.unref();
}

/** Cuántos minutos seguidos lleva saturada (para avisar solo si no fue un momento). */
export const minutosSaturada = () => e.saturada;

export interface AhoraMaquina { muestra: Muestra; veredicto: Veredicto; minutos: Muestra[]; contenedores: Contenedor[] }
/** La máquina en este momento. Se mide en el acto, con el procesador contado desde la última medida (o durante 200 ms). */
export async function maquinaAhora(): Promise<AhoraMaquina> {
    let desde = e.cpu;
    if (!desde) { desde = tiemposCpu(await leer("/proc/stat")); await new Promise((r) => setTimeout(r, 200)); }
    const [{ m }, t] = await Promise.all([medirAhora(desde), leer(process.env.ESTADO_MAQUINA || "/estado/maquina.json")]);
    return { muestra: m, veredicto: veredicto(m), minutos: [...e.minutos], contenedores: leerContenedores(t, Date.now()) };
}

export interface Tramo { momento: string; cpu: number; cpuMax: number; memoria: number; disco: number; espera: number; baseMs: number | null }
/** Historia en a lo más unos 170 puntos: cada fila en un día, por hora en una semana y cada cuatro horas en un mes o más. */
export async function historiaMaquina(dias: number): Promise<Tramo[]> {
    const paso = dias <= 1 ? 600 : dias <= 7 ? 3600 : dias <= 30 ? 14_400 : 43_200;
    const filas = await prisma.$queryRaw<{ t: number; cpu: number; max: number; memoria: number; disco: number; espera: number; ms: number | null }[]>`
        SELECT (floor(extract(epoch FROM momento) / ${paso}::int) * ${paso}::int)::float8 AS t, avg(cpu)::float8 AS cpu, max("cpuMax")::float8 AS max, avg(memoria)::float8 AS memoria, max(disco)::float8 AS disco,
               max(greatest("esperaCpu", "esperaMem", "esperaDisco"))::float8 AS espera, avg("baseMs")::float8 AS ms
        FROM "MuestraServidor" WHERE momento >= (now() AT TIME ZONE 'UTC') - make_interval(days => ${dias}::int) GROUP BY 1 ORDER BY 1`;
    return filas.map((f) => ({ momento: new Date(f.t * 1000).toISOString(), cpu: f.cpu, cpuMax: f.max, memoria: f.memoria, disco: f.disco, espera: f.espera, baseMs: f.ms }));
}
