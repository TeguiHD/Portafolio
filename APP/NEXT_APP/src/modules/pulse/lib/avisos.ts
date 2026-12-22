import { resumen, titular } from "@/modules/pulse/lib/titular";
import type { PulseCategory, PulseNewsItem } from "@/modules/pulse/types";

/** Qué avisos recibe cada navegador y cuándo. Sin red ni base: lo usan la página, el servidor y las pruebas. */
export const TEMAS_AVISO = [
    { id: "security", nombre: "Seguridad", que: "Fallas que ya se usan en ataques y parches urgentes" },
    { id: "ai", nombre: "IA", que: "Modelos y herramientas nuevas" },
    { id: "dev", nombre: "Desarrollo", que: "Versiones de lenguajes, navegadores y bibliotecas" },
    { id: "chile", nombre: "Chile", que: "Anuncios de organismos y centros de investigación" },
] as const satisfies readonly { id: PulseCategory; nombre: string; que: string }[];
export type TemaAviso = (typeof TEMAS_AVISO)[number]["id"];
export type RitmoAviso = "importante" | "diario";
export interface PreferenciasAviso { temas: TemaAviso[]; ritmo: RitmoAviso; zona: string }

export const ZONA = "America/Santiago";
export const POR_DEFECTO: PreferenciasAviso = { temas: TEMAS_AVISO.map((t) => t.id), ritmo: "importante", zona: ZONA };
/** El resumen sale a esta hora de quien lo recibe; de noche no se avisa nada. */
export const HORA_RESUMEN = 9, NOCHE = { desde: 22, hasta: 8 }, MAX_POR_DIA = 4;
const DIA = 86_400_000;

const zonaValida = (z: unknown): z is string => { if (typeof z !== "string" || z.length > 60) return false; try { new Intl.DateTimeFormat("es", { timeZone: z }); return true; } catch { return false; } };

/** Lo que manda el navegador no se cree: cada dato se compara con lo que existe, y lo que no calza queda por defecto. */
export function leerPreferencias(x: unknown): PreferenciasAviso {
    const d = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
    const temas = Array.isArray(d.temas) ? TEMAS_AVISO.map((t) => t.id).filter((id) => (d.temas as unknown[]).includes(id)) : [];
    return { temas: temas.length ? temas : POR_DEFECTO.temas, ritmo: d.ritmo === "diario" ? "diario" : "importante", zona: zonaValida(d.zona) ? d.zona : ZONA };
}

export function horaLocal(zona: string, ahora: Date): { hora: number; fecha: string } {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: zona, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(ahora).map((x) => [x.type, x.value]));
    return { hora: Number(p.hour), fecha: `${p.year}-${p.month}-${p.day}` };
}
export const esDeNoche = (hora: number) => hora >= NOCHE.desde || hora < NOCHE.hasta;

/** Qué recibe el service worker (public/sw.js). */
export interface Carga { titulo: string; cuerpo: string; url: string; etiqueta: string; imagen?: string; ajustar?: boolean; globo?: boolean }

const reciente = (n: PulseNewsItem, ahora: Date, ms = DIA) => { const t = Date.parse(n.publishedAt); return t <= ahora.getTime() + 3_600_000 && ahora.getTime() - t < ms; };
const interesa = (n: PulseNewsItem, p: PreferenciasAviso) => (p.temas as string[]).includes(n.category);
/** Interrumpir a alguien pide más que salir en la lista: una falla en uso, o una versión de un equipo de primera línea. */
export const esImportante = (n: PulseNewsItem) => (n.score ?? 0) >= (n.category === "security" ? 7 : 6);

/** La nota que vale un aviso ahora, si hay: la de más peso que todavía no se mandó a este navegador. */
export function elegir(notas: PulseNewsItem[], p: PreferenciasAviso, enviadas: ReadonlySet<string>, ahora: Date): PulseNewsItem | null {
    return notas.filter((n) => interesa(n, p) && esImportante(n) && reciente(n, ahora, 2 * DIA) && !enviadas.has(n.id))
        .sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || Date.parse(b.publishedAt) - Date.parse(a.publishedAt))[0] ?? null;
}

const corto = (t: string, max: number) => (t.length <= max ? t : `${t.slice(0, max - 1).replace(/\s+\S*$/, "")}…`);
export function armarAviso(n: PulseNewsItem): Carga {
    const cuerpo = resumen(n)?.texto;
    return { titulo: corto(titular(n).texto, 90), cuerpo: cuerpo ? `${corto(cuerpo, 150)}\n${n.source}` : n.source, url: n.url, etiqueta: `nota-${n.category}`, ajustar: true, ...(n.imageUrl?.startsWith("https://") ? { imagen: n.imageUrl } : {}) };
}

/** El resumen del día: tres titulares de los temas elegidos, sin repetir fuente. Nada si no hubo novedades. */
export function armarResumen(notas: PulseNewsItem[], p: PreferenciasAviso, ahora: Date): Carga | null {
    const fuentes = new Set<string>(), tres: PulseNewsItem[] = [];
    for (const n of notas.filter((x) => interesa(x, p) && reciente(x, ahora)).sort((a, b) => (b.score ?? 0) - (a.score ?? 0))) {
        if (fuentes.has(n.source)) continue;
        fuentes.add(n.source); tres.push(n);
        if (tres.length === 3) break;
    }
    if (!tres.length) return null;
    return { titulo: corto(titular(tres[0]!).texto, 90), cuerpo: tres.length > 1 ? tres.slice(1).map((n) => `• ${corto(titular(n).texto, 80)}`).join("\n") : tres[0]!.source, url: "/blog#indice", etiqueta: "resumen", ajustar: true };
}
