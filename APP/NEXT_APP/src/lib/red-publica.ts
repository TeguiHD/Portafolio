/**
 * Pedir una dirección que escribió otra persona (un enlace de un feed, el sitio de quien usa el revisor) sin que el
 * servidor termine hablando con su propia red. Tres reglas, para todos los que piden afuera:
 *  - la resolución la hace un lookup propio que rechaza si CUALQUIER dirección no es pública, y la conexión usa esa misma
 *    dirección: comprobar primero y pedir después deja resolver dos veces, y el DNS puede cambiar entre medio;
 *  - una IP escrita a mano se mira ya interpretada, así que `::ffff:7f00:1` o `0x7f.1` no se disfrazan de otra cosa;
 *  - las redirecciones no se siguen solas: quien llama decide y vuelve a pasar por aquí.
 */
import http from "node:http";
import https from "node:https";
import { lookup as buscarDns, type LookupAddress } from "node:dns";
import { isIP, type LookupFunction } from "node:net";
import { pipeline, Readable } from "node:stream";
import { domainToASCII } from "node:url";
import zlib from "node:zlib";
import { ipPermitida } from "@/lib/indice/ip-permitida";
import { nombreReservado } from "@/lib/tools/dns-consulta";

export type Resolver = (nombre: string) => Promise<LookupAddress[]>;
type Permitida = (ip: string, familia: number) => boolean;

/**
 * La IP pública propia: se pregunta a Cloudflare cada 10 minutos, porque puede cambiar.
 * Si no se puede saber, se sigue sin ella.
 */
let propia: { ip: string | null; at: number } = { ip: null, at: 0 };
export async function ipPropia(): Promise<string | null> {
    if (Date.now() - propia.at < 10 * 60_000) return propia.ip;
    try {
        const t = await (await fetch("https://cloudflare.com/cdn-cgi/trace", { signal: AbortSignal.timeout(3000), cache: "no-store" })).text();
        propia = { ip: /^ip=(.+)$/m.exec(t)?.[1]?.trim() ?? null, at: Date.now() };
    } catch {
        propia = { ip: propia.ip, at: Date.now() - 9 * 60_000 }; // reintenta en un minuto
    }
    return propia.ip;
}

const esPublica: Permitida = (ip, familia) => ipPermitida(ip, familia, propia.ip);
const porDns: Resolver = (nombre) => new Promise((listo, fallar) => buscarDns(nombre, { all: true, family: 0 }, (e, d) => (e ? fallar(e) : listo(d))));

export const noPublica = () => Object.assign(new Error("IP_NO_PUBLICA"), { code: "IP_NO_PUBLICA" });

/** El `lookup` de http.request: entrega solo direcciones públicas, o un error con código IP_NO_PUBLICA. */
export function crearLookup(resolver: Resolver = porDns, permitida: Permitida = esPublica): LookupFunction {
    return (nombre, opciones, listo) => {
        resolver(nombre).then((d) => {
            if (!d.length || d.some((x) => !permitida(x.address, x.family))) return listo(noPublica(), "", 4);
            if ((opciones as { all?: boolean }).all) return (listo as unknown as (e: null, d: LookupAddress[]) => void)(null, d);
            listo(null, d[0]!.address, d[0]!.family);
        }, (e: NodeJS.ErrnoException) => listo(e, "", 4));
    };
}

const sinCorchetes = (host: string) => host.replace(/^\[|\]$/g, "");

/** ¿Es el nombre de un sitio público (`ejemplo.cl`), y no `localhost`, `redis` o `algo.internal`? */
export function nombrePublico(host: string): boolean {
    const ascii = domainToASCII(sinCorchetes(host));
    return !!ascii && ascii.includes(".") && !nombreReservado(ascii);
}

/** Comprueba sin pedir nada. Sirve para descartar; al conectar se vuelve a comprobar sobre la dirección que se usa. */
export async function destinoPublico(url: URL, resolver: Resolver = porDns): Promise<boolean> {
    if (url.protocol !== "http:" && url.protocol !== "https:") return false;
    const host = sinCorchetes(url.hostname), version = isIP(host);
    if (version) return esPublica(host, version);
    if (!nombrePublico(host)) return false;
    try { const d = await resolver(host); return d.length > 0 && d.every((x) => esPublica(x.address, x.family)); } catch { return false; }
}

/** Como `fetch` con `redirect: "manual"`, pero solo hacia afuera. El cuerpo llega descomprimido y por partes. */
export function crearFetchPublico({ resolver = porDns, permitida = esPublica }: { resolver?: Resolver; permitida?: Permitida } = {}) {
    const lookup = crearLookup(resolver, permitida);
    return async (destino: string | URL, { headers, signal, cuerpo, agente }: { headers?: Record<string, string>; signal: AbortSignal; /** Con cuerpo, el pedido es POST. */ cuerpo?: string; /** Solo para un destino fijo: reutiliza conexiones que ya pasaron por el lookup de arriba. */ agente?: https.Agent }): Promise<Response> => {
        const url = new URL(destino), host = sinCorchetes(url.hostname), version = isIP(host);
        if (url.protocol !== "http:" && url.protocol !== "https:") throw noPublica();
        // Con una IP escrita en la dirección, Node se conecta sin llamar al lookup: se mira aquí.
        if (version ? !permitida(host, version) : !nombrePublico(host)) throw noPublica();
        return new Promise((resolverR, rechazar) => {
            const req = (url.protocol === "https:" ? https : http).request(url, {
                method: cuerpo === undefined ? "GET" : "POST", lookup, signal, agent: agente ?? false, headers: { "accept-encoding": "gzip, deflate, br", ...headers },
            }, (res) => {
                const h = new Headers();
                for (const [k, v] of Object.entries(res.headers)) if (v !== undefined) h.set(k, Array.isArray(v) ? v.join(", ") : v);
                const status = res.statusCode ?? 502;
                if ((status >= 300 && status < 400) || status === 204) { res.destroy(); return resolverR(new Response(null, { status, headers: h })); }
                const cod = (h.get("content-encoding") ?? "").toLowerCase();
                const abrir = cod.includes("br") ? zlib.createBrotliDecompress() : cod.includes("gzip") ? zlib.createGunzip() : cod.includes("deflate") ? zlib.createInflate() : null;
                // pipeline: si quien lee cancela, se cortan la respuesta y el descompresor (una bomba gzip no sigue abriéndose sola).
                const cuerpo = abrir ? pipeline(res, abrir, () => {}) : res;
                if (abrir) { h.delete("content-encoding"); h.delete("content-length"); }
                try { resolverR(new Response(Readable.toWeb(cuerpo) as ReadableStream<Uint8Array>, { status, headers: h })); } catch (e) { res.destroy(); rechazar(e); }
            });
            req.on("error", rechazar);
            req.end(cuerpo);
        });
    };
}
export const fetchPublico = crearFetchPublico();
