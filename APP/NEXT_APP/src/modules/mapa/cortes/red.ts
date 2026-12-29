/** Pide afuera con lista de servidores, plazo y tope. `fetchPublico` se niega además a hablar con la red interna. Acepta un desvío, letras antiguas y archivos .gz, que es lo que mandan estas fuentes. */
import { gunzipSync } from "node:zlib";
import { fetchPublico } from "@/lib/red-publica";
export interface Pedido { url: string; maxBytes: number; plazo?: number; hosts: readonly string[] }
export type Pedir = (p: Pedido) => Promise<string>;
export class FallaDeFuente extends Error { }

type Busca = (u: URL, o: { signal: AbortSignal; headers: Record<string, string> }) => Promise<Response>;
export const pedirCon = (busca: Busca): Pedir => ({ url, maxBytes, plazo = 15_000, hosts }) => sigue(busca, url, maxBytes, plazo, hosts, 1);
export const pedir = pedirCon(fetchPublico);
/** Un solo desvío, y solo dentro del mismo servidor: hay catálogos que cambian el nombre del archivo en cada carga. */
async function sigue(busca: Busca, url: string, maxBytes: number, plazo: number, hosts: readonly string[], desvios: number): Promise<string> {
    const u = new URL(url), falla = (m: string) => new FallaDeFuente(`${u.hostname}: ${m}`);
    if (u.protocol !== "https:" || u.port || u.username || !hosts.includes(u.hostname)) throw falla("destino no permitido");
    const signal = AbortSignal.timeout(plazo);
    try {
        const r = await busca(u, { signal, headers: { "User-Agent": "indicadores/1.0" } });
        const otra = r.status >= 301 && r.status <= 308 ? r.headers.get("location") : null;
        if (otra && desvios) { await r.body?.cancel(); const v = new URL(otra, u); if (v.hostname !== u.hostname) throw falla("manda a otro servidor"); return await sigue(busca, v.href, maxBytes, plazo, hosts, 0); }
        if (r.status !== 200) { await r.body?.cancel(); throw falla(`respuesta ${r.status}`); }
        // El tope cuenta lo ya descomprimido: un archivo chico que se infla también se corta.
        const partes: Uint8Array[] = []; let total = 0;
        if (r.body) for await (const x of r.body as unknown as AsyncIterable<Uint8Array>) { total += x.byteLength; if (total > maxBytes) throw falla("respuesta demasiado grande"); partes.push(x); }
        let b: Uint8Array = Buffer.concat(partes);
        if (b[0] === 0x1f && b[1] === 0x8b) { try { b = gunzipSync(b, { maxOutputLength: maxBytes }); } catch { throw falla("archivo comprimido ilegible o demasiado grande"); } }
        return letras(b, r.headers.get("content-type") ?? "");
    } catch (e) {
        if (e instanceof FallaDeFuente) throw e;
        throw falla(signal.aborted ? `sin respuesta en ${plazo} ms` : "no se pudo conectar");
    }
}
/** Respeta el juego de letras que declara la fuente; si no declara ninguno, UTF-8. */
export function letras(b: Uint8Array, tipo: string): string {
    const cabeza = new TextDecoder("latin1").decode(b.subarray(0, 200)), j = /charset=["']?([\w-]+)/i.exec(tipo)?.[1] ?? /^\s*<\?xml[^>]*encoding=["']([\w-]+)/i.exec(cabeza)?.[1] ?? "utf-8";
    let d: TextDecoder; try { d = new TextDecoder(j); } catch { d = new TextDecoder("utf-8"); }
    return d.decode(b);
}
/** Una página de error con estado 200 no es una lista vacía. */
export function json(s: string): unknown { try { return JSON.parse(s.replace(/^\uFEFF/, "")); } catch { throw new FallaDeFuente(/^\s*</.test(s) ? "llegó una página en vez de datos" : "JSON ilegible"); } }
