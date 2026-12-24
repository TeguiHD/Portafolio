import "server-only";
import { statSync } from "node:fs";
import { join } from "node:path";
import { BaseIp } from "@/lib/mmdb";
import { logger } from "@/lib/logger";

/**
 * Desde dónde entra una visita: país, región, ciudad aproximada y de quién es la red. Se busca en las bases gratuitas de DB‑IP
 * (CC BY 4.0, https://db-ip.com), que el servidor baja una vez al mes en /opt/portafolio/estado/geo (geo.sh). La IP no sale de la máquina.
 */
export interface Lugar { pais: string | null; region: string | null; ciudad: string | null; red: string | null }
const DIR = process.env.GEO_DIR || "/estado/geo";
const abiertas = new Map<string, { base: BaseIp | null; hecho: number; mirado: number }>();

/** La base abierta; si geo.sh dejó una más nueva, se cambia sin reiniciar. */
function abrir(nombre: string): BaseIp | null {
    const ruta = join(DIR, nombre), a = abiertas.get(nombre), ahora = Date.now();
    if (a && ahora - a.mirado < 10 * 60_000) return a.base;
    let hecho = 0;
    try { hecho = statSync(ruta).mtimeMs; } catch { /* no está: las visitas quedan solo con el país de Cloudflare */ }
    if (a && a.hecho === hecho) { a.mirado = ahora; return a.base; }
    let base: BaseIp | null = null;
    if (hecho) try { base = new BaseIp(ruta); } catch (e) { logger.warn("[lugar] No se pudo abrir la base", { nombre, motivo: e instanceof Error ? e.message : "error" }); }
    a?.base?.cerrar();
    abiertas.set(nombre, { base, hecho, mirado: ahora });
    return base;
}

type Nodo = { [k: string]: unknown };
const nodo = (x: unknown): Nodo => (x && typeof x === "object" ? (x as Nodo) : {});
const nombre = (x: unknown): string | null => { const n = nodo(nodo(x).names), t = n.es ?? n.en; return typeof t === "string" && t ? t.slice(0, 80) : null; };

/** La base trae las regiones de Chile en inglés y de varias formas; aquí van con su nombre. */
const REGIONES: Record<string, string> = {
    "aricayparinacota": "Arica y Parinacota", "tarapaca": "Tarapacá", "antofagasta": "Antofagasta", "atacama": "Atacama", "coquimbo": "Coquimbo", "valparaiso": "Valparaíso",
    "santiagometropolitan": "Metropolitana", "ohiggins": "O’Higgins", "maule": "Maule", "nuble": "Ñuble", "biobio": "Biobío", "araucania": "La Araucanía", "losrios": "Los Ríos",
    "loslagos": "Los Lagos", "aysen": "Aysén", "magallanes": "Magallanes",
};
export const regionChilena = (n: string): string => REGIONES[n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/region( of)?|[^a-z]/g, "")] ?? n;

export function lugarDe(ip: string, h?: Headers): Lugar {
    const r: Lugar = { pais: null, region: null, ciudad: null, red: null };
    try {
        const c = nodo(abrir("ciudades.mmdb")?.buscar(ip)), iso = nodo(c.country).iso_code;
        r.pais = typeof iso === "string" ? iso : null;
        r.region = Array.isArray(c.subdivisions) ? nombre(c.subdivisions[0]) : null;
        if (r.pais === "CL" && r.region) r.region = regionChilena(r.region);
        r.ciudad = nombre(c.city);
        const org = nodo(abrir("redes.mmdb")?.buscar(ip)).autonomous_system_organization;
        r.red = typeof org === "string" ? org.slice(0, 80) : null;
    } catch (e) { logger.warn("[lugar] Consulta fallida", { motivo: e instanceof Error ? e.message : "error" }); }
    // Cloudflare ve la conexión y rara vez se equivoca de país: manda. Si no coincide, la región y la ciudad de la base no valen.
    const cf = h?.get("cf-ipcountry")?.trim().toUpperCase();
    if (cf && /^[A-Z]{2}$/.test(cf) && cf !== "XX" && cf !== "T1") { if (r.pais && r.pais !== cf) r.region = r.ciudad = null; r.pais = cf; }
    return r;
}
/** De cuándo es la base de ciudades, para mostrarlo en el panel. */
export const fechaDeLugares = (): Date | null => abrir("ciudades.mmdb")?.hecha ?? null;
