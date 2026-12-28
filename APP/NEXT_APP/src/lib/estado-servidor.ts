/** Lo que se muestra en «Servidor»: medidas ya leídas y qué conviene revisar. Sin acceso a nada: se prueba solo. */
export interface EstadoServidor {
    memoria: { usada: number; total: number } | null;
    disco: { usado: number; total: number } | null;
    /** Carga del último minuto y núcleos: 1 por núcleo es ocupado del todo. */
    carga: { minuto: number; nucleos: number };
    /** Memoria del contenedor del sitio, con su tope. */
    sitio: { usada: number; tope: number | null; arribaDesde: Date; version: string | null; node: string };
    maquinaDesde: Date;
    base: { bytes: number; conexiones: number; ms: number; tablas: { nombre: string; bytes: number; filas: number }[] } | null;
    redis: { bytes: number; ms: number } | null;
    respaldo: { fecha: Date; bytes: number } | null;
    /** La copia cifrada que sale del servidor por correo: si la última salió y cuándo fue la última que sí. Null si no se sabe. */
    copiaFuera?: { bien: boolean; ultima: Date | null } | null;
    /** Lo que autosanar.sh hizo solo en el servidor, lo más nuevo al final. */
    reinicios?: Reinicio[];
    /** Las caídas sin causa anotada (src/lib/caidas.ts), ya dichas en palabras. */
    caidas?: { titulo: string; vuelta: string }[];
    /** Servicios de afuera: true si están configurados. */
    servicios: { correo: boolean; ia: boolean; push: boolean };
    /** Las fuentes del blog: cuántas se leen y cuáles no responden (`desde`: cuándo empezó). */
    fuentes: { total: number; caidas: { nombre: string; motivo?: string; desde: Date }[] };
}
/** `mal`: segundos que llevaba fallando antes de actuar. `vuelve`: segundos en quedar sano; null si no se sabe. */
export interface Reinicio { fecha: Date; pieza: string; que: "reinicio" | "se cerró y volvió" | "espera a la base" | "volvió a la versión anterior" | "no vuelve"; mal: number | null; vuelve: number | null }
/** `ir`: dónde se resuelve, si es en esta misma página. */
export interface Aviso { id: string; grave: boolean; titulo: string; detalle: string; ir?: string }

export const porciento = (a: number, b: number) => (b > 0 ? Math.min(100, Math.round((a / b) * 100)) : 0);

/** «6,8 MB». Base 1024, con un decimal solo bajo 10. */
export function peso(bytes: number): string {
    const u = ["B", "KB", "MB", "GB", "TB"];
    let n = Math.max(0, bytes), i = 0;
    while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
    return `${n.toLocaleString("es-CL", { maximumFractionDigits: i > 0 && n < 10 ? 1 : 0 })} ${u[i]}`;
}

/** «3 días», «5 horas», «12 minutos». */
export function duracion(ms: number): string {
    const min = Math.max(0, Math.floor(ms / 60_000)), horas = Math.floor(min / 60), dias = Math.floor(horas / 24);
    const di = (n: number, uno: string) => `${n.toLocaleString("es-CL")} ${uno}${n === 1 ? "" : "s"}`;
    return dias ? di(dias, "día") : horas ? di(horas, "hora") : min ? di(min, "minuto") : "menos de un minuto";
}

const HORA = 3_600_000;
const PIEZAS: Record<string, string> = { portfolio_web: "el sitio", "portfolio-db": "la base de datos", portfolio_nginx: "Nginx", portfolio_redis: "Redis" };
/** La que queda del sitio sin nombre en la lista es la que habla con Cloudflare. Lo ajeno conserva el suyo. */
export const nombrePieza = (p: string) => PIEZAS[p] ?? (p.startsWith("portfolio") ? "la conexión con Cloudflare" : p);
export const conMayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Lee estado/reinicios.json. Lo que no calza se salta: es un archivo que escribe un guion de shell. */
export function leerReinicios(texto: string | null): Reinicio[] {
    let d: unknown;
    try { d = JSON.parse(texto ?? "[]"); } catch { return []; }
    const n = (x: unknown) => (typeof x === "number" && x >= 0 ? x : null);
    return (Array.isArray(d) ? d : []).flatMap((x: Record<string, unknown> | null) => {
        const fecha = new Date(String(x?.fecha)), que = x?.que as Reinicio["que"];
        if (!x || Number.isNaN(fecha.getTime()) || typeof x.pieza !== "string" || !["reinicio", "se cerró y volvió", "espera a la base", "volvió a la versión anterior", "no vuelve"].includes(que)) return [];
        return [{ fecha, pieza: x.pieza, que, mal: n(x.mal), vuelve: n(x.vuelve) }];
    });
}
/** Una línea por caso: «Se reinició solo: Nginx. Llevaba 60 s sin responder y volvió en 4 s.» */
export function contarReinicio(r: Reinicio): string {
    const p = nombrePieza(r.pieza);
    if (r.que === "no vuelve") return `${conMayuscula(p)} no vuelve después de tres reinicios en una hora`;
    if (r.que === "volvió a la versión anterior") return `${conMayuscula(p)} volvió a la versión anterior: reiniciar no bastó`;
    if (r.que === "espera a la base") return `No reinicié ${p}: la que falla es la base de datos`;
    if (r.que === "se cerró y volvió") return `Se cerró y volvió solo: ${p}`;
    return `Reinicio automático: ${p}${r.mal ? `, tras ${r.mal} s sin responder` : ""}${r.vuelve === null ? ". No se vio volver" : `. Volvió en ${r.vuelve} s`}`;
}
/** Qué revisar, lo grave primero. Vacío si todo está bien. */
export function avisosDe(e: EstadoServidor, ahora = new Date()): Aviso[] {
    const a: Aviso[] = [], pon = (id: string, grave: boolean, titulo: string, detalle: string, ir?: string) => a.push({ id, grave, titulo, detalle, ...(ir ? { ir } : {}) });
    if (!e.base) pon("base", true, "La base de datos no responde", "El sitio público puede seguir abierto por la caché, pero el panel y los formularios no guardan.");
    else if (e.base.ms > 300) pon("base-lenta", false, "La base de datos responde lento", `Tardó ${Math.round(e.base.ms)} ms en contestar una consulta vacía. Lo normal es menos de 10.`);
    if (!e.redis) pon("redis", true, "Redis no responde", "Sin él se cierran las sesiones del panel y no hay límite de intentos.");
    if (!e.respaldo) pon("respaldo", true, "No hay registro de un respaldo", "El servidor lo hace todos los días a las 7:30 UTC y deja aquí la fecha.");
    else {
        const edad = ahora.getTime() - e.respaldo.fecha.getTime();
        if (edad > 30 * HORA) pon("respaldo", true, `El último respaldo es de hace ${duracion(edad)}`, "Debería haber uno por día. Revisa backups/respaldo.log en el servidor.");
    }
    if (e.copiaFuera && !e.copiaFuera.bien) pon("copia-fuera", false, e.copiaFuera.ultima ? `La copia de respaldo no sale por correo desde hace ${duracion(ahora.getTime() - e.copiaFuera.ultima.getTime())}` : "La copia de respaldo por correo nunca ha salido", "El respaldo del día todavía no tiene copia afuera. Revisa backups/respaldo.log en el servidor.");
    const rendida = (e.reinicios ?? []).findLast((r) => r.que === "no vuelve" && ahora.getTime() - r.fecha.getTime() < HORA), caidas = e.caidas ?? [];
    if (rendida) pon("no-vuelve", true, contarReinicio(rendida), "El servidor dejó de insistir para no empeorarlo. Hay que mirar su registro.");
    // No vence sola: antes el aviso se iba a las 24 horas y nadie había buscado la causa (27-12-2026).
    if (caidas.length) pon("caidas", false, caidas.length === 1 ? `${caidas[0]!.titulo} y falta anotar la causa` : `${caidas.length} caídas sin causa anotada`, caidas.length === 1 ? `${caidas[0]!.vuelta}.` : `La última: ${caidas[0]!.titulo.charAt(0).toLowerCase()}${caidas[0]!.titulo.slice(1)}.`, "#caidas");
    if (e.disco) { const p = porciento(e.disco.usado, e.disco.total); if (p >= 85) pon("disco", p >= 93, `Al disco le queda ${peso(e.disco.total - e.disco.usado)}`, "Lo que más crece son las imágenes viejas del sitio y los respaldos."); }
    if (e.memoria) { const p = porciento(e.memoria.usada, e.memoria.total); if (p >= 90) pon("memoria", p >= 96, `La memoria está al ${p} %`, "Si sigue así, el sistema empieza a cerrar procesos."); }
    if (e.sitio.tope && porciento(e.sitio.usada, e.sitio.tope) >= 90) pon("sitio", false, "El sitio está cerca de su tope de memoria", "Si lo pasa, el contenedor se reinicia solo y corta las visitas unos segundos.");
    if (e.carga.minuto > e.carga.nucleos * 1.5) pon("carga", false, "El procesador está sobrecargado", "Hay más trabajo en espera del que alcanza a hacer.");
    if (!e.servicios.correo) pon("correo", false, "Los avisos por correo no están configurados", "Los mensajes del formulario solo se ven aquí, en Mensajes.");
    if (!e.servicios.ia) pon("ia", false, "La IA del panel no está configurada", "Quedan sin funcionar la lectura crítica de ofertas, el asistente del CV y la lectura de boletas.");
    // Una ronda mala no es noticia: se avisa cuando lleva tres horas sin entregar.
    const mudas = e.fuentes.caidas.filter((f) => ahora.getTime() - f.desde.getTime() > 3 * HORA);
    if (mudas.length) pon("fuentes", false, mudas.length === 1 ? `Una fuente del blog no responde: ${mudas[0]!.nombre}` : `${mudas.length} fuentes del blog no responden`, `${mudas.map((f) => `${f.nombre} (${f.motivo ?? "sin respuesta"}, hace ${duracion(ahora.getTime() - f.desde.getTime())})`).join("; ")}. Puede que hayan cambiado la dirección de su canal.`);
    return a.sort((x, y) => Number(y.grave) - Number(x.grave));
}
