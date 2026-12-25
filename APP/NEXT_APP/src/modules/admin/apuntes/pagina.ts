import { TOPES } from "./texto";

const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", hellip: "…", laquo: "«", raquo: "»", middot: "\u00b7", ntilde: "ñ", Ntilde: "Ñ" };
const TILDES: Record<string, string> = { acute: "\u0301", uml: "\u0308", grave: "\u0300", tilde: "\u0303" };
const signo = (n: number) => (n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "");
const decodificar = (t: string) => t.replace(/&(?:#x([\da-f]{1,6})|#(\d{1,7})|([a-z]+));/gi, (todo, x?: string, d?: string, n?: string) => {
    if (x) return signo(parseInt(x, 16)); if (d) return signo(Number(d));
    const h = /^([a-zA-Z])(acute|uml|grave|tilde)$/.exec(n!);
    return ENTIDADES[n!] ?? (h ? `${h[1]}${TILDES[h[2]!]}`.normalize("NFC") : todo);
});
const limpio = (t: string | null | undefined, tope: number) => { const v = decodificar(t ?? "").replaceAll("\0", "").replace(/\s+/g, " ").trim(); return v.length > tope ? `${v.slice(0, tope - 1).replace(/\s+\S*$/, "")}…` : v; };

/** El nombre y la descripción que una página da de sí misma. Es texto de un tercero: se guarda y se muestra como texto. */
export function deLaPagina(html: string): { titulo: string; descripcion: string } {
    const cabeza = html.slice(0, 200_000), metas = new Map<string, string>();
    for (const [m] of cabeza.matchAll(/<meta\b[^>]{0,2000}>/gi)) {
        const leer = (k: string) => { const h = new RegExp(`\\s${k}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i").exec(m); return h ? h[1] ?? h[2] ?? "" : null; };
        const clave = (leer("property") ?? leer("name") ?? "").toLowerCase(), valor = leer("content"); if (clave && valor && !metas.has(clave)) metas.set(clave, valor);
    }
    return { titulo: limpio(metas.get("og:title") ?? /<title\b[^>]{0,500}>([^<]{1,1000})/i.exec(cabeza)?.[1], TOPES.titulo), descripcion: limpio(metas.get("og:description") ?? metas.get("description"), 500) };
}
