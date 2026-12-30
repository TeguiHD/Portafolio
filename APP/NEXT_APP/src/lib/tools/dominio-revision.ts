/** Revisa un dominio propio: quién puede mandar correos en su nombre y qué dominios parecidos existen. Las preguntas al DNS llegan de afuera. */
import { esRegistroSpf } from "./dns-correo";
import { resumirCorreo, type ResumenCorreo } from "./dominio-correo";
import { MAX_PARECIDOS, parecidos, partirDominio, type Parecido } from "./dominio-parecidos";

/** Cada una entrega los registros, `[]` si no hay ninguno y `null` si no se pudo leer. */
export interface Preguntas { txt: Lector; mx: Lector; ns: Lector; ds: Lector }
type Lector = (nombre: string) => Promise<string[] | null>;
export interface ParecidoHallado extends Parecido { mismosServidores: boolean }
export interface RevisionDominio {
    dominio: string;
    /** null: el DNS no contestó. */
    existe: boolean | null;
    correo: ResumenCorreo | null;
    parecidos: ParecidoHallado[];
    /** Cuántos parecidos se preguntaron y cuántos quedaron sin contestar. */
    preguntados: number; sinRespuesta: number;
}

/** Los nombres de llave que ponen por omisión los servicios de correo más usados. */
const LLAVES = ["google", "selector1", "selector2", "default", "k1", "k2", "s1", "s2", "mail", "dkim", "zoho", "hostingermail1"];
export const MAX_CONSULTAS = MAX_PARECIDOS + LLAVES.length + 6;

const servidores = (l: string[]) => l.map((x) => x.toLowerCase().replace(/\.$/, "")).sort().join(" ");
const cierreDe = (spf: string) => /(?:^|\s)([-~?+]?all)(?=\s|$)/i.exec(spf)?.[1]?.toLowerCase() ?? null;

async function leerSpf(dominio: string, txt: Lector) {
    const todos = await txt(dominio);
    if (!todos) return null;
    const l = todos.filter(esRegistroSpf);
    let cierre = l[0] ? cierreDe(l[0]) : null;
    const sigue = l[0] && !cierre ? /(?:^|\s)redirect=([a-z0-9._-]+)(?=\s|$)/i.exec(l[0])?.[1] : undefined;
    if (sigue) { const otro = await txt(sigue); if (!otro) return null; const r = otro.find(esRegistroSpf); cierre = r ? cierreDe(r) : null; }
    return { hay: l.length > 0, cierre, multiple: l.length > 1 };
}

async function leerLlaves(dominio: string, txt: Lector) {
    const l = await Promise.all(LLAVES.map(async (k) => [k, await txt(`${k}._domainkey.${dominio}`)] as const));
    const halladas = l.flatMap(([k, r]) => (r?.some((x) => /(^|;)\s*p\s*=\s*[A-Za-z0-9+/]/.test(x)) ? [k] : []));
    return !halladas.length && l.some(([, r]) => !r) ? null : halladas;
}

export async function revisarDominio(host: string, p: Preguntas, legible?: string): Promise<RevisionDominio> {
    const dominio = partirDominio(host)?.dominio;
    if (!dominio) throw new Error("dominio");
    const propios = await p.ns(dominio), vacio = { dominio, correo: null, parecidos: [], preguntados: 0, sinRespuesta: 0 };
    if (!propios) return { ...vacio, existe: null };
    if (!propios.length) return { ...vacio, existe: false };

    const lista = parecidos(dominio, legible), mios = servidores(propios);
    const [mx, spf, txtDmarc, dkim, ds, ns] = await Promise.all([p.mx(dominio), leerSpf(dominio, p.txt), p.txt(`_dmarc.${dominio}`), leerLlaves(dominio, p.txt), p.ds(dominio), Promise.all(lista.map((x) => p.ns(x.dominio)))]);
    const dm = txtDmarc?.filter((t) => /^v\s*=\s*DMARC1\s*(;|$)/i.test(t.trim()));
    const correo = resumirCorreo({
        dominio, spf, dkim,
        recibeCorreo: mx ? mx.some((m) => m.replace(/\.$/, "") !== "") : null,
        dmarc: dm ? { hay: dm.length > 0, multiple: dm.length > 1, politica: dm[0] ? (/;\s*p\s*=\s*([a-z]+)/i.exec(dm[0])?.[1] ?? null) : null } : null,
        dnssec: ds ? ds.length > 0 : null,
    });
    return {
        dominio, existe: true, correo, preguntados: lista.length, sinRespuesta: ns.filter((x) => !x).length,
        parecidos: lista.flatMap((x, i) => (ns[i]?.length ? [{ ...x, mismosServidores: servidores(ns[i]) === mios }] : [])),
    };
}
