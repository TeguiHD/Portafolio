/** Lo que lee la persona. Una frase por estado, sin porcentajes, sin «ruta segura» y sin decir por dónde ir. */
import type { Suceso } from "./une";
import type { Causa, Corte, Estado } from "./tipos";

export const ESTADO: Record<Estado, string> = { cortado: "No se pasa", sentido: "No se pasa en un sentido", parcial: "Se pasa a medias", restringido: "Se pasa con condiciones", abierto: "Se abrió" };
export const CAUSA: Record<Causa, string> = { aluvion: "aluvión", crecida: "agua en la vía", derrumbe: "derrumbe", socavon: "camino hundido", nieve: "nieve", hielo: "hielo", viento: "viento", tiempo: "mal tiempo", arbol: "árbol, poste o cable caído", incendio: "incendio o humo", choque: "choque", manifestacion: "manifestación", obra: "obras", evento: "evento", puente: "puente dañado", temporada: "cierre de temporada", otra: "otra causa" };
const plural = (n: number, u: string, us = `${u}s`) => `${n} ${n === 1 ? u : us}`;
/** «hace 20 min», «hace 3 h», «hace 2 días». Después de una semana, la fecha. */
export function hace(t: number, ahora: number, zona = "America/Santiago"): string {
    const e = Math.max(0, ahora - t); if (e < 2) return "recién"; if (e < 60) return `hace ${e} min`; if (e < 36 * 60) return `hace ${Math.round(e / 60)} h`; if (e < 7 * 1440) return `hace ${plural(Math.round(e / 1440), "día")}`;
    const f = { timeZone: zona, day: "numeric", month: "long" } as const, año = (m: number) => new Intl.DateTimeFormat("es-CL", { timeZone: zona, year: "numeric" }).format(m * 60_000);
    return `el ${new Intl.DateTimeFormat("es-CL", año(t) === año(ahora) ? f : { ...f, year: "numeric" }).format(t * 60_000)}`;
}
const km = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");
/** El lugar, sin decir más de lo que se sabe. */
export function donde(c: Corte): string {
    const k = c.km && (c.precision === "punto" || c.precision === "tramo" || c.precision === "via") ? c.km[0] === c.km[1] ? `km ${km(c.km[0])}` : `km ${km(c.km[0])} al ${km(c.km[1])}` : "", zona = c.comuna ?? c.region;
    const que = c.parte === "ramal" ? "Entrada o salida" : "Vía lateral", solo = !c.parte || /ramp|slip ?road/i.test(c.via ?? "") ? c.via : c.via ? `${que} de ${c.via}` : `${que}, sin vía informada`;
    const v = [solo, k].filter(Boolean).join(", "); return v ? zona && !v.includes(zona) ? `${v}, ${zona}` : v : zona ? `${zona}, sin calle informada` : "Lugar sin precisar";
}
/** Quién lo dice. `nombre` da el nombre que se muestra de cada fuente. */
export function quien(s: Suceso, nombre: (fuente: string) => string): string {
    const n = s.voces.map(v => nombre(v.fuente)), p = n[0]!;
    if (s.respaldo === "camino" || s.respaldo === "autoridad") return `Lo informa ${p}`;
    if (s.respaldo === "varios") return n.length === 2 ? `Lo publican ${p} y ${n[1]}, por separado` : `Lo publican ${n.length} medios por separado`;
    return s.respaldo === "cita" ? `Lo publica ${p}, que cita a la autoridad` : `Lo dice ${p}`;
}
export interface Frase { titulo: string; lugar: string; quien: string; nota: string | null }
export function frase(s: Suceso, ahora: number, nombre: (fuente: string) => string, zona?: string): Frase {
    // Argentina firma a las 7:00 un parte que ya está publicado a las 2:00. El corte es cierto; esa hora todavía no llega y no se muestra.
    const { c } = s, h = [c.avisado, c.desde].find(x => x !== null && x <= ahora + 5) ?? null, t = h === null ? "sin hora" : hace(h, ahora, zona), viejo = s.vigencia !== "ahora", notas: string[] = [];
    if (s.vigencia === "callado") notas.push("La fuente lleva más de un día sin mover su lista: no sabemos si sigue.");
    if (s.vigencia === "noticia") notas.push("Es una noticia: no sabemos si sigue.");
    if (s.dudan) notas.push(`${nombre(s.dudan.fuente)} dice que ya se abrió${s.dudan.avisado !== null ? `, ${hace(s.dudan.avisado, ahora, zona)}` : ""}.`);
    if (c.programado) notas.push("Es un corte programado: nadie avisó si empezó.");
    if (c.porHoras) notas.push("Solo a ciertas horas.");
    // Lo viejo se dice en pasado también en el título: quien solo lee la primera línea no puede quedarse con un «no se pasa».
    return { titulo: `${viejo ? `Se informó que ${ESTADO[c.estado].toLowerCase()}` : ESTADO[c.estado]}: ${c.causa ? CAUSA[c.causa] : "sin causa informada"}`, lugar: donde(c), quien: `${quien(s, nombre)}, ${t}${s.respaldo === "medio" ? "; sin confirmar" : ""}`, nota: notas.join(" ") || null };
}
/** La cuenta de una zona. Sin avisos no se dice «sin cortes»: se dice quién no avisó nada. */
export function resumen(ss: readonly Suceso[], miradas: number): string {
    const todo = ss.filter(s => s.vigencia === "ahora"), vivo = todo.filter(s => !s.c.parte), r = todo.length - vivo.length, n = vivo.filter(s => (s.c.estado === "cortado" || s.c.estado === "sentido")).length, m = vivo.length - n, v = ss.length - todo.length;
    if (!miradas) return "No hay ninguna fuente respondiendo. No sabemos si hay cortes."; if (!ss.length) return `Sin cortes informados por ${miradas === 1 ? "la fuente que miramos" : `las ${miradas} fuentes que miramos`}.`;
    return [n && plural(n, "corte informado", "cortes informados"), m && `${m} con paso a medias`, r && `${r} en entradas, salidas o vías laterales`, v && `${v} sin confirmar que ${v === 1 ? "siga" : "sigan"}`].filter(Boolean).join(", ");
}
/** Para un país donde ninguna fuente se puede usar todavía. No es lo mismo que «sin cortes». */
export const sinFuente = (pais: string) => `Todavía no tenemos una fuente de cortes para ${pais}. No sabemos si hay.`;
