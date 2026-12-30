/**
 * De dónde salió una imagen, sin mandarla: a Wikimedia Commons solo se le pregunta por su huella (SHA-1), que no permite rehacer la foto.
 * Calza nada más que el archivo original; una copia recortada o vuelta a guardar tiene otra huella.
 */
export interface Uso { titulo: string; url: string; /** «es», «en»… o el nombre del proyecto. */ de: string }
export interface Hallazgo { titulo: string; url: string; autor: string; licencia: string; licenciaUrl: string; lugar: { lat: number; lon: number } | null; usos: Uso[]; hayMas: boolean }

export const COMMONS = "https://commons.wikimedia.org";
export async function huella(b: Blob): Promise<string> {
    const h = new Uint8Array(await crypto.subtle.digest("SHA-1", await b.arrayBuffer()));
    return Array.from(h, (x) => x.toString(16).padStart(2, "0")).join("");
}
export const pregunta = (sha1: string): string => `${COMMONS}/w/api.php?${new URLSearchParams({
    action: "query", format: "json", formatversion: "2", origin: "*", generator: "allimages", gaisha1: sha1, gailimit: "3", prop: "imageinfo|coordinates|globalusage",
    iiprop: "url|user|extmetadata", iiextmetadatafilter: "Artist|LicenseShortName|LicenseUrl", iiextmetadatalanguage: "es", guprop: "url|namespace", gulimit: "200",
})}`;

const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', nbsp: " " };
/** Lo que viene de Commons lo escribió cualquiera: se queda en texto, sin etiquetas. */
export const texto = (h: unknown): string => (typeof h === "string" ? h : "").replace(/<[^>]*>/g, " ").replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z]+));/gi, (t, d?: string, x?: string, n?: string) => { const c = d ? +d : x ? parseInt(x, 16) : 0; return c && c <= 0x10ffff ? String.fromCodePoint(c) : ENTIDADES[n?.toLowerCase() ?? ""] ?? t; }).replace(/\s+/g, " ").trim().slice(0, 160);
/** Solo enlaces de Wikimedia o de una licencia conocida: una dirección ajena no llega a la página. */
const enlace = (u: unknown, de: RegExp): string => { try { const x = new URL(String(u).replace(/^\/\//, "https://")); if (x.protocol === "http:") x.protocol = "https:"; return x.protocol === "https:" && de.test(x.hostname) ? x.href : ""; } catch { return ""; } };
const WIKI = /(^|\.)(wikipedia|wikimedia|wikivoyage|wikibooks|wikinews|wikiquote|wikisource|wikiversity|wiktionary|wikidata)\.org$/, LICENCIA = /(^|\.)(creativecommons|gnu|opendatacommons|artlibre)\.org$|(^|\.)wikimedia\.org$/;

/** Primero en español, después en inglés y luego el resto; un artículo antes que otra página. */
const orden = (u: Uso) => (u.de === "es" ? 0 : u.de === "en" ? 1 : 2);
export function lee(r: unknown): Hallazgo[] {
    const ps = (r as { query?: { pages?: unknown } } | null)?.query?.pages;
    return (Array.isArray(ps) ? ps : []).flatMap((p: { title?: string; imageinfo?: { user?: string; descriptionurl?: string; extmetadata?: Record<string, { value?: unknown }> }[]; coordinates?: { lat: number; lon: number }[]; globalusage?: { title?: string; wiki?: string; url?: string; ns?: string | number }[] }): Hallazgo[] => {
        const i = p.imageinfo?.[0], url = enlace(i?.descriptionurl, WIKI); if (!url || typeof p.title !== "string") return [];
        const m = i!.extmetadata ?? {}, c = p.coordinates?.[0], vistos = new Set<string>();
        const usos = (p.globalusage ?? []).flatMap((u): Uso[] => {
            const donde = enlace(u.url, WIKI); if (String(u.ns ?? 0) !== "0" || !donde || vistos.has(donde)) return []; vistos.add(donde);
            return [{ titulo: texto(u.title).replace(/_/g, " "), url: donde, de: /^([a-z-]+)\.wikipedia\.org$/.exec(u.wiki ?? "")?.[1] ?? texto(u.wiki).replace(/\.org$/, "") }];
        }).sort((a, b) => orden(a) - orden(b));
        return [{ titulo: p.title.replace(/^[^:]+:/, "").replace(/\.[a-z0-9]{2,5}$/i, ""), url, autor: texto(m.Artist?.value) || texto(i!.user), licencia: texto(m.LicenseShortName?.value), licenciaUrl: enlace(m.LicenseUrl?.value, LICENCIA), lugar: c && Math.abs(c.lat) <= 90 && Math.abs(c.lon) <= 180 ? { lat: c.lat, lon: c.lon } : null, usos: usos.slice(0, 8), hayMas: usos.length > 8 }];
    });
}
export async function enCommons(sha1: string, trae: typeof fetch = fetch): Promise<Hallazgo[]> {
    if (!/^[0-9a-f]{40}$/.test(sha1)) throw new Error("huella inválida");
    const r = await trae(pregunta(sha1), { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(12_000) });
    if (!r.ok) { await r.body?.cancel(); throw new Error(`Commons respondió ${r.status}`); }
    const d = await r.json() as { error?: unknown }; if (d.error) throw new Error("Commons no pudo contestar"); return lee(d);
}
/** Buscadores por imagen de toda la web. Los abre quien visita y ahí sube la foto: esta página no se la manda a nadie. */
export const BUSCADORES = [{ n: "Google", url: "https://images.google.com/" }, { n: "TinEye", url: "https://tineye.com/" }, { n: "Yandex", url: "https://yandex.com/images/" }] as const;
