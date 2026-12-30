/**
 * Lo que el mapa pide afuera: solo a estos servidores, sin seguir redirecciones, con plazo y tope de tamaño. La conexión la hace
 * `fetchPublico`, que además se niega a hablar con una dirección de la red interna.
 */
import { Agent } from "node:https";
import { ErrorDeRed } from "@/modules/pulse/lib/red";
import { fetchPublico } from "@/lib/red-publica";

const HOSTS = new Set(["firms.modaps.eosdis.nasa.gov", "nomads.ncep.noaa.gov", "earthquake.usgs.gov", "sinca.mma.gob.cl", "apps.sec.cl", "rest-sit.mop.gob.cl", "tiles.openfreemap.org", "www.seismicportal.eu", "www.gdacs.org", "services.swpc.noaa.gov", "wwwnc.cdc.gov", "eonet.gsfc.nasa.gov", "www.tsunami.gov", "aviationweather.gov"]);
const AGENTE = "revision-portafolio/1.0";

export interface Respuesta { estado: number; cuerpo: Uint8Array }
export interface OpcionesPedir { maxBytes: number; plazo?: number; /** Se manda como JSON y por POST. */ json?: unknown; /** Se van a pedir muchas seguidas: la conexión queda abierta un rato. */ seguido?: boolean; /** Solo estos octetos del archivo, ambos incluidos. */ tramo?: readonly [number, number] }
export type Pedir = (url: string, o: OpcionesPedir) => Promise<Respuesta>;

/** Abrir una conexión cifrada nueva para cada tesela costaba más que bajarla. */
const AGENTE_SEGUIDO = new Agent({ keepAlive: true, maxSockets: 6, maxFreeSockets: 3, timeout: 30_000 });

/** Devuelve la memoria de un búfer que ya no se usa. Sin esto, al bajar fotos se juntan decenas de MB hasta que Node decide limpiar. Uno que comparte su memoria con otros no se toca. */
export function suelta(b: Uint8Array): void { if (b.byteOffset === 0 && b.byteLength === b.buffer.byteLength) (b.buffer as ArrayBuffer).transfer(0); }

/** Un pedido que solo sale a los servidores que se le nombran. Los de la página son los de arriba; un guion que corre aparte declara los suyos. `seguidas`: las conexiones abiertas de quien necesita las suyas. */
export const pedirA = (hosts: ReadonlySet<string>, seguidas = AGENTE_SEGUIDO): Pedir => async (url, { maxBytes, plazo = 12_000, json, seguido, tramo }) => {
    const u = new URL(url), error = (m: string) => new ErrorDeRed(url, `${u.hostname}: ${m}`); if (u.protocol !== "https:" || u.port || !hosts.has(u.hostname)) throw error("destino no permitido");
    const cuerpo = json === undefined ? undefined : JSON.stringify(json), signal = AbortSignal.timeout(plazo);
    try {
        const r = await fetchPublico(u, { signal, cuerpo, agente: seguido ? seguidas : undefined, headers: { "User-Agent": AGENTE, ...(tramo && { Range: `bytes=${tramo[0]}-${tramo[1]}`, "accept-encoding": "identity" }), ...(cuerpo !== undefined && { "Content-Type": "application/json", "Content-Length": String(Buffer.byteLength(cuerpo)) }) } });
        if (Number(r.headers.get("content-length") ?? 0) > maxBytes) { await r.body?.cancel(); throw error("respuesta demasiado grande"); }
        const partes: Uint8Array[] = []; let total = 0; const lector = r.body?.getReader();
        for (let x; lector && !(x = await lector.read()).done;) { total += x.value.byteLength; if (total > maxBytes) { await lector.cancel(); throw error("respuesta demasiado grande"); } partes.push(x.value); }
        const junto = Buffer.concat(partes); partes.forEach(suelta);
        return { estado: r.status, cuerpo: junto };
    } catch (e) {
        if (e instanceof ErrorDeRed) throw e;
        throw error(signal.aborted ? `sin respuesta en ${plazo} ms` : "no se pudo conectar");
    }
};
export const pedir = pedirA(HOSTS);

export async function pedirBytes(p: Pedir, url: string, o: OpcionesPedir): Promise<Uint8Array> {
    const r = await p(url, o); if (r.estado !== (o.tramo ? 206 : 200)) throw new ErrorDeRed(url, `${new URL(url).hostname}: respuesta ${r.estado}`);
    return r.cuerpo;
}

export async function pedirTexto(p: Pedir, url: string, o: OpcionesPedir): Promise<string> {
    return new TextDecoder("utf-8").decode(await pedirBytes(p, url, o));
}
export async function pedirJson(p: Pedir, url: string, o: OpcionesPedir): Promise<unknown> {
    const t = await pedirTexto(p, url, o); try { return JSON.parse(t); } catch { throw new ErrorDeRed(url, `${new URL(url).hostname}: JSON ilegible`); }
}

/** Número de una respuesta ajena: acepta también el texto de un número; lo demás es null. */
export const numero = (x: unknown): number | null => { const n = typeof x === "number" ? x : typeof x === "string" && x.trim() ? Number(x) : NaN; return Number.isFinite(n) ? n : null; };
/** Texto de una respuesta ajena, en una línea y con tope. Se entrega como texto: quien lo muestra no debe tratarlo como HTML. */
export const texto = (x: unknown, tope = 80): string => typeof x === "string" ? x.replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim().slice(0, tope) : "";
export const objeto = (x: unknown): Record<string, unknown> => x && typeof x === "object" && !Array.isArray(x) ? x as Record<string, unknown> : {};
