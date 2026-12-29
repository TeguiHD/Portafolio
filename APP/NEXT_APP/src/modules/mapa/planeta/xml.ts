/**
 * Lector de XML chico, para CAP, RSS y Atom. No resuelve entidades propias ni DOCTYPE: si vienen, el archivo se rechaza (con ellas un texto de
 * un kilobyte puede pedir gigas de memoria). Los nombres salen sin prefijo: «cap:event» es «event». Todo lo que trae es texto, nunca HTML.
 */
export interface Nodo { n: string; a: Record<string, string>; h: Nodo[]; t: string }
const BASICAS: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'" };
const abre = (s: string) => s.includes("&") ? s.replace(/&(#x[\da-f]{1,6}|#\d{1,7}|\w{2,6});/gi, (todo, e: string) => {
    if (e[0] !== "#") return BASICAS[e] ?? todo;
    const c = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1)); return c > 0 && c <= 0x10ffff && !(c >= 0xd800 && c <= 0xdfff) ? String.fromCodePoint(c) : "";
}) : s;
const local = (s: string) => s.slice(s.indexOf(":") + 1);

export function leerXml(s: string, { maxNodos = 400_000, maxHondo = 40 } = {}): Nodo {
    if (s.includes("\r")) s = s.replace(/\r\n?/g, "\n");
    const mal = (m: string): never => { throw new Error(`XML: ${m}`); }, raiz: Nodo = { n: "", a: {}, h: [], t: "" }, pila = [raiz]; let i = 0, nodos = 0;
    while (i < s.length) {
        const m = s.indexOf("<", i), aqui = pila.at(-1)!; if (m < 0) { if (pila.length > 1) mal("cortado"); if (s.slice(i).trim()) mal("texto fuera de la raíz"); break; }
        if (m > i) { const t = s.slice(i, m); if (pila.length > 1) aqui.t += abre(t); else if (t.replace(/^\ufeff/, "").trim()) mal("texto fuera de la raíz"); }
        const hasta = (fin: string, largo: number) => { const f = s.indexOf(fin, m + largo); if (f < 0) mal("cortado"); return f; };
        if (s.startsWith("<!--", m)) { i = hasta("-->", 4) + 3; continue; }
        if (s.startsWith("<![CDATA[", m)) { const f = hasta("]]>", 9); if (pila.length < 2) mal("texto fuera de la raíz"); aqui.t += s.slice(m + 9, f); i = f + 3; continue; }
        if (s.startsWith("<?", m)) { i = hasta("?>", 2) + 2; continue; }
        if (s.startsWith("<!", m)) mal("DOCTYPE no aceptado");
        if (s[m + 1] === "/") { const f = hasta(">", 2); if (pila.length < 2 || local(s.slice(m + 2, f).trim()) !== aqui.n) mal("etiquetas cruzadas"); pila.pop(); i = f + 1; continue; }
        // Un «>» puede venir dentro de un atributo: la etiqueta termina en el primero que queda fuera de comillas.
        let f = m + 1; for (let c = ""; f < s.length; f++) { const x = s[f]!; if (c) { if (x === c) c = ""; } else if (x === "\"" || x === "'") c = x; else if (x === ">") break; else if (x === "<") mal("etiqueta rota"); }
        if (f >= s.length) mal("cortado");
        const sola = s[f - 1] === "/", dentro = s.slice(m + 1, sola ? f - 1 : f), nombre = /^[\p{L}_][\p{L}\p{N}_.:-]*/u.exec(dentro)?.[0] ?? mal("etiqueta rota"), o: Nodo = { n: local(nombre), a: {}, h: [], t: "" };
        for (const x of dentro.slice(nombre.length).matchAll(/([\p{L}_][\p{L}\p{N}_.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/gu)) if (!x[1]!.startsWith("xmlns")) o.a[local(x[1]!)] = abre(x[2] ?? x[3] ?? "");
        if (++nodos > maxNodos) mal("demasiados elementos"); if (pila.length === 1 && raiz.h.length) mal("dos raíces");
        aqui.h.push(o); if (!sola) { pila.push(o); if (pila.length > maxHondo) mal("demasiado hondo"); } i = f + 1;
    }
    return raiz.h[0] ?? mal("vacío");
}
export const hijos = (n: Nodo | undefined, nombre: string) => n ? n.h.filter((x) => x.n === nombre) : [];
export const hijo = (n: Nodo | undefined, nombre: string) => n?.h.find((x) => x.n === nombre);
/** El texto propio de un hijo, tal cual: quien lo use lo pasa por `texto`. */
export const dice = (n: Nodo | undefined, nombre: string) => hijo(n, nombre)?.t.trim() ?? "";
