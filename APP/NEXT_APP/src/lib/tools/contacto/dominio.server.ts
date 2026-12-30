import "server-only";
import { Resolver } from "node:dns/promises";

/** Lo que se le puede preguntar al registro de un dominio. `null`: no se pudo saber. */
export interface FichaDominio { existe: boolean | null; /** AAAA-MM-DD en que se inscribió. */ desde: string | null; /** Si tiene dónde recibir correo. */ recibe: boolean | null }

const PLAZO = 5000, BASES = new Map<string, string>([["com", "https://rdap.verisign.com/com/v1/"], ["net", "https://rdap.verisign.com/net/v1/"]]);
let bases: { mapa: Map<string, string>; at: number } | null = null;
/** La lista oficial (IANA) de quién lleva cada terminación, guardada un día. */
async function basesRdap(): Promise<Map<string, string>> {
    if (bases && Date.now() - bases.at < 86_400_000) return bases.mapa;
    try {
        const r = await fetch("https://data.iana.org/rdap/dns.json", { signal: AbortSignal.timeout(PLAZO), redirect: "error", cache: "no-store" }), j = (await r.json()) as { services?: [string[], string[]][] }, m = new Map(BASES);
        for (const [t, u] of j.services ?? []) { const s = u.find((x) => x.startsWith("https://")); if (s) for (const x of t) m.set(x, s.endsWith("/") ? s : `${s}/`); }
        bases = { mapa: m, at: Date.now() }; return m;
    } catch { return BASES; }
}
const fecha = (t: unknown) => (typeof t === "string" ? (/^\d{4}-\d\d-\d\d/.exec(t)?.[0] ?? null) : null);
async function rdap(dominio: string): Promise<{ existe: boolean | null; desde: string | null }> {
    const base = (await basesRdap()).get(dominio.slice(dominio.lastIndexOf(".") + 1)); if (!base) return { existe: null, desde: null };
    const r = await fetch(`${base}domain/${encodeURIComponent(dominio)}`, { headers: { accept: "application/rdap+json" }, signal: AbortSignal.timeout(PLAZO), redirect: "error", cache: "no-store" });
    if (r.status === 404) return { existe: false, desde: null }; if (!r.ok) return { existe: null, desde: null };
    const t = await r.text(); if (t.length > 400_000) return { existe: null, desde: null };
    const j = JSON.parse(t) as { events?: { eventAction?: string; eventDate?: string }[] }; return { existe: true, desde: fecha(j.events?.find((e) => e.eventAction === "registration")?.eventDate) };
}
async function recibe(dns: Resolver, host: string): Promise<boolean | null> {
    const falta = (e: unknown) => ["ENODATA", "ENOTFOUND"].includes((e as NodeJS.ErrnoException).code ?? "");
    try { const m = await dns.resolveMx(host); if (m.length) return m.some((x) => x.exchange !== "" && x.exchange !== "."); } catch (e) { if (!falta(e)) return null; }
    // Sin servidor de correo anotado, la norma manda entregar en la dirección del propio dominio.
    try { return (await dns.resolve4(host)).length > 0; } catch (e) { return falta(e) ? false : null; }
}
/** `dominio`: el que se inscribe (ejemplo.cl). `host`: lo que va después de la arroba, que puede ser otro (correo.ejemplo.cl). */
export async function fichaDominio(dominio: string, host: string): Promise<FichaDominio> {
    const dns = new Resolver({ timeout: 1500, tries: 2 }); dns.setServers(["1.1.1.1", "8.8.8.8"]);
    const nada = { existe: null, desde: null }, existe = dns.resolveNs(dominio).then((n) => n.length > 0, (e: NodeJS.ErrnoException) => (e.code === "ENOTFOUND" ? false : null));
    // De los .cl no se pregunta la fecha: NIC Chile reserva su consulta para gestionar dominios. La página enlaza a la suya.
    const [r, m, n] = await Promise.all([dominio.endsWith(".cl") ? nada : rdap(dominio).catch(() => nada), recibe(dns, host), existe]), hay = r.existe ?? n;
    return { existe: hay, desde: r.desde, recibe: hay === false ? false : m };
}
