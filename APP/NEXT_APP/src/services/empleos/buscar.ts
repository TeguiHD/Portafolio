import "server-only";
import { getCached, setCached } from "@/lib/redis";
import { direccion, leerPortal, PORTALES, relevancia, type OfertaWeb, type Portal } from "@/lib/empleos/portales";
import { plano } from "@/lib/empleos/habilidades";
import { logger } from "@/lib/logger";

/** Busca en los portales con API pública. Solo direcciones fijas de la lista, sin seguir redirecciones a otro sitio. */
const ESPERA_MS = 8_000, MAX_BYTES = 4_000_000, FRESCO_S = 15 * 60;

async function pedirJson(url: string): Promise<unknown> {
    const r = await fetch(url, { headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0 (compatible; panel-empleos/1.0)" }, signal: AbortSignal.timeout(ESPERA_MS), redirect: "error", cache: "no-store" });
    if (!r.ok || !r.body) { await r.body?.cancel(); throw new Error(`HTTP ${r.status}`); }
    const partes: Uint8Array[] = [], lector = r.body.getReader();
    for (let total = 0; ;) {
        const { done, value } = await lector.read();
        if (done) break;
        total += value.length;
        if (total > MAX_BYTES) { await lector.cancel(); throw new Error("muy grande"); }
        partes.push(value);
    }
    return JSON.parse(Buffer.concat(partes).toString("utf8")) as unknown;
}

export interface Busqueda { ofertas: OfertaWeb[]; fallaron: string[] }

async function enPortal(portal: Portal, q: string): Promise<OfertaWeb[]> {
    const clave = `empleos:v1:${portal}:${plano(q)}`;
    const guardado = await getCached<OfertaWeb[]>(clave).catch(() => null);
    if (guardado) return guardado;
    const ofertas = leerPortal(portal, await pedirJson(direccion(portal, q)));
    await setCached(clave, ofertas, FRESCO_S).catch(() => undefined);
    return ofertas;
}

export async function buscarOfertas(q: string, alcance: "todo" | "chile" | "mundo" = "todo"): Promise<Busqueda> {
    const portales = (Object.keys(PORTALES) as Portal[]).filter((p) => alcance === "todo" || PORTALES[p].alcance === alcance);
    const fallaron: string[] = [];
    const listas = await Promise.all(portales.map((p) => enPortal(p, q).catch((e: unknown) => {
        fallaron.push(PORTALES[p].nombre);
        logger.warn("[empleos] Un portal no respondió", { portal: p, motivo: e instanceof Error ? e.message.slice(0, 80) : "error" });
        return [] as OfertaWeb[];
    })));
    // La misma oferta puede estar en dos portales: queda la que trae más datos.
    const vistas = new Map<string, OfertaWeb>();
    for (const o of listas.flat()) {
        const k = plano(`${o.empresa}|${o.titulo}`).replace(/[^a-z0-9|]/g, ""), antes = vistas.get(k);
        const datos = (x: OfertaWeb) => Number(!!x.sueldo) + Number(x.postulantes !== null);
        if (!antes || datos(o) > datos(antes)) vistas.set(k, o);
    }
    // Los portales del mundo buscan por palabras sueltas y mezclan de todo; Get on Board ya entiende sinónimos y se respeta su lista.
    return { ofertas: [...vistas.values()].filter((o) => o.portal === "GETONBOARD" || relevancia(q, o) > 0), fallaron };
}

/** Las ofertas abiertas de una empresa en Get on Board (sirve para seguirla y para refrescar los postulantes). */
export async function ofertasDeEmpresa(empresaPortal: string): Promise<OfertaWeb[]> {
    if (!/^[a-z0-9-]{1,120}$/i.test(empresaPortal)) return [];
    const clave = `empleos:v1:empresa:${empresaPortal.toLowerCase()}`;
    const guardado = await getCached<OfertaWeb[]>(clave).catch(() => null);
    if (guardado) return guardado;
    const ofertas = leerPortal("GETONBOARD", await pedirJson(`https://www.getonbrd.com/api/v0/companies/${empresaPortal}/jobs?per_page=50&expand=%5B%22company%22%5D`));
    await setCached(clave, ofertas, FRESCO_S).catch(() => undefined);
    return ofertas;
}
