import "server-only";
import { Resolver } from "node:dns/promises";
import type { Preguntas } from "./dominio-revision";

const SERVIDORES = ["1.1.1.1", "8.8.8.8"], A_LA_VEZ = 24;

/** «Sin registros» y «no existe» son respuestas; todo lo demás es no haber podido leer. */
const vacio = (e: unknown) => { const c = (e as NodeJS.ErrnoException).code; return c === "ENODATA" || c === "ENOTFOUND"; };

/** Preguntas al DNS público con un plazo común: al vencer, lo que falte queda en `null`. Llamar a `cierra` al terminar. */
export function preguntasDns(plazoMs: number): { preguntas: Preguntas; cierra: () => void; cuantas: () => number } {
    const dns = new Resolver({ timeout: 1500, tries: 2 }), corte = new AbortController(), fila: (() => void)[] = [];
    dns.setServers(SERVIDORES);
    let activas = 0, total = 0;
    const reloj = setTimeout(() => { corte.abort(); dns.cancel(); for (const sigue of fila.splice(0)) sigue(); }, plazoMs);
    const pide = async (f: () => Promise<string[]>): Promise<string[] | null> => {
        if (activas >= A_LA_VEZ) await new Promise<void>((r) => { fila.push(r); }); else activas++;
        try {
            if (corte.signal.aborted) return null;
            total++;
            return await f();
        } catch (e) {
            return vacio(e) ? [] : null;
        } finally {
            const sigue = fila.shift(); if (sigue) sigue(); else activas--;
        }
    };
    return {
        cuantas: () => total,
        cierra: () => clearTimeout(reloj),
        preguntas: {
            txt: (n) => pide(async () => (await dns.resolveTxt(n)).map((p) => p.join(""))),
            mx: (n) => pide(async () => (await dns.resolveMx(n)).map((m) => m.exchange)),
            ns: (n) => pide(() => dns.resolveNs(n)),
            // Node no sabe pedir DS: se pregunta por HTTPS al mismo resolvedor.
            ds: (n) => pide(async () => {
                const r = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(n)}&type=DS`, { headers: { accept: "application/dns-json" }, signal: corte.signal, cache: "no-store", redirect: "error" });
                const j = (await r.json()) as { Status?: number; Answer?: { type: number; data: string }[] };
                if (!r.ok || (j.Status !== 0 && j.Status !== 3)) throw new Error("DS");
                return (j.Answer ?? []).filter((a) => a.type === 43).map((a) => a.data);
            }),
        },
    };
}
