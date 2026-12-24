/** La carga de la máquina, dicha en palabras: ¿está holgada, exigida o saturada, y por qué? Sin acceso a nada: se prueba solo. */
export interface Muestra {
    momento: Date;
    /** De 0 a 100. */
    cpu: number; cpuMax: number; memoria: number; disco: number;
    /** Presión (PSI, https://docs.kernel.org/accounting/psi.html): qué parte del tiempo, de 0 a 100, hubo algo esperando. */
    esperaCpu: number; esperaMem: number; esperaDisco: number;
    /** Memoria del contenedor del sitio, en % de su tope. */
    sitio: number;
    baseMs: number | null;
}
export type Nivel = "holgada" | "exigida" | "saturada";
export interface Veredicto { nivel: Nivel; motivo: string; /** Qué la tiene así. */ que: "cpu" | "memoria" | "disco" | "sitio" | null }

/**
 * El uso alto por sí solo no es un problema: lo es que algo tenga que esperar. Por eso manda la presión, y el uso solo cuenta
 * cuando está al borde. Los cortes de memoria son más bajos que los de procesador porque quedarse sin ella cierra procesos.
 */
export function veredicto(m: Pick<Muestra, "cpu" | "memoria" | "esperaCpu" | "esperaMem" | "esperaDisco" | "sitio">): Veredicto {
    const n = (x: number) => `${Math.round(x)}\u00a0%`;
    const reglas: [boolean, Nivel, Veredicto["que"], string][] = [
        [m.esperaMem >= 15, "saturada", "memoria", `Falta memoria: el ${n(m.esperaMem)} del tiempo algo espera por ella.`],
        [m.memoria >= 95, "saturada", "memoria", `La memoria está al ${n(m.memoria)}; el sistema puede empezar a cerrar procesos.`],
        [m.esperaCpu >= 40, "saturada", "cpu", `El procesador no da abasto: el ${n(m.esperaCpu)} del tiempo hay trabajo en espera.`],
        [m.esperaDisco >= 40, "saturada", "disco", `El disco no alcanza: el ${n(m.esperaDisco)} del tiempo algo lo espera.`],
        [m.sitio >= 95, "saturada", "sitio", `El sitio está al ${n(m.sitio)} de su tope de memoria; si lo pasa, se reinicia.`],
        [m.esperaMem >= 4, "exigida", "memoria", `A ratos falta memoria: el ${n(m.esperaMem)} del tiempo algo espera por ella.`],
        [m.memoria >= 85, "exigida", "memoria", `La memoria está al ${n(m.memoria)}.`],
        [m.esperaCpu >= 15, "exigida", "cpu", `El procesador va justo: el ${n(m.esperaCpu)} del tiempo hay trabajo en espera.`],
        [m.cpu >= 80, "exigida", "cpu", `El procesador está al ${n(m.cpu)}.`],
        [m.esperaDisco >= 15, "exigida", "disco", `El disco va justo: el ${n(m.esperaDisco)} del tiempo algo lo espera.`],
        [m.sitio >= 85, "exigida", "sitio", `El sitio usa el ${n(m.sitio)} de su tope de memoria.`],
    ];
    const r = reglas.find(([si]) => si);
    return r ? { nivel: r[1], que: r[2], motivo: r[3] } : { nivel: "holgada", que: null, motivo: `Nada espera. Procesador al ${n(m.cpu)} y memoria al ${n(m.memoria)}.` };
}

/** «avg60» de un archivo de /proc/pressure: el promedio del último minuto. */
export const presion = (t: string | null): number => Number(/^some .*avg60=([\d.]+)/m.exec(t ?? "")?.[1] ?? 0);

/** Tiempos acumulados de /proc/stat: ocupado y total. La espera de disco no es trabajo del procesador. */
export function tiemposCpu(t: string | null): { ocupado: number; total: number } | null {
    const n = /^cpu\s+(.+)$/m.exec(t ?? "")?.[1]?.trim().split(/\s+/).map(Number);
    if (!n || n.length < 5 || n.some((x) => !Number.isFinite(x))) return null;
    const total = n.slice(0, 8).reduce((a, b) => a + b, 0);
    return { ocupado: total - n[3]! - n[4]!, total };
}
export const usoCpu = (a: { ocupado: number; total: number }, b: { ocupado: number; total: number }): number =>
    (b.total > a.total ? Math.min(100, Math.max(0, ((b.ocupado - a.ocupado) / (b.total - a.total)) * 100)) : 0);

/** Junta las medidas de cada minuto en la fila que se guarda: promedios, y el máximo del procesador. */
export function resumir(ms: Muestra[]): Muestra | null {
    if (!ms.length) return null;
    const p = (f: (m: Muestra) => number) => Math.round((ms.reduce((a, m) => a + f(m), 0) / ms.length) * 10) / 10, con = ms.filter((m) => m.baseMs !== null);
    return {
        momento: ms.at(-1)!.momento, cpu: p((m) => m.cpu), cpuMax: Math.max(...ms.map((m) => m.cpuMax)), memoria: p((m) => m.memoria), disco: p((m) => m.disco),
        esperaCpu: p((m) => m.esperaCpu), esperaMem: p((m) => m.esperaMem), esperaDisco: p((m) => m.esperaDisco), sitio: p((m) => m.sitio),
        baseMs: con.length ? Math.round((con.reduce((a, m) => a + m.baseMs!, 0) / con.length) * 10) / 10 : null,
    };
}

/** Lo que escribe el servidor cada minuto: cada contenedor con su memoria, su tope y el procesador que ha usado en total. */
export interface Contenedor { nombre: string; memoria: number; tope: number | null; cpu: number; estado: string; reinicios: number }
export function leerContenedores(t: string | null, ahora: number): Contenedor[] {
    if (!t) return [];
    try {
        const d = JSON.parse(t) as { fecha?: string; contenedores?: unknown };
        if (!(ahora - new Date(d.fecha ?? 0).getTime() < 10 * 60_000) || !Array.isArray(d.contenedores)) return []; // un dato viejo no es un dato
        return d.contenedores.slice(0, 20).map((x) => {
            const c = x as Record<string, unknown>;
            return { nombre: String(c.nombre).slice(0, 40), memoria: Number(c.memoria) || 0, tope: Number(c.tope) > 0 ? Number(c.tope) : null, cpu: Math.max(0, Number(c.cpu) || 0), estado: String(c.estado ?? "").slice(0, 20), reinicios: Number(c.reinicios) || 0 };
        });
    } catch { return []; }
}
