/** Lector mínimo de XML para datos ajenos: sin DTD ni entidades propias (nada de «mil millones de risas» ni archivos locales), con tope de nodos y de profundidad. */
import { entidades } from "./limpia";
export interface Nodo { n: string; a: Record<string, string>; h: Nodo[]; t: string }
const local = (s: string) => s.slice(s.indexOf(":") + 1);

export function xml(s: string, { nodos = 400_000, hondo = 60 } = {}): Nodo {
    if (/<!(?:DOCTYPE|ENTITY)/i.test(s)) throw new Error("XML con definiciones propias");
    const raiz: Nodo = { n: "", a: {}, h: [], t: "" }, pila: { q: string; o: Nodo }[] = [{ q: "", o: raiz }];
    let i = 0, van = 0;
    while (i < s.length) {
        const a = s.indexOf("<", i), dentro = pila.at(-1)!.o; if (a < 0) { if (s.slice(i).trim()) throw new Error("XML cortado"); break; }
        if (a > i) dentro.t += entidades(s.slice(i, a));
        if (s.startsWith("<!--", a)) { const f = s.indexOf("-->", a + 4); if (f < 0) throw new Error("XML cortado"); i = f + 3; continue; }
        if (s.startsWith("<![CDATA[", a)) { const f = s.indexOf("]]>", a + 9); if (f < 0) throw new Error("XML cortado"); dentro.t += s.slice(a + 9, f); i = f + 3; continue; }
        if (s.startsWith("<?", a)) { const f = s.indexOf("?>", a + 2); if (f < 0) throw new Error("XML cortado"); i = f + 2; continue; }
        // El «>» puede ir dentro de un atributo: se busca fuera de las comillas.
        let f = a + 1, c = ""; for (; f < s.length; f++) { const x = s[f]!; if (c) { if (x === c) c = ""; } else if (x === "\"" || x === "'") c = x; else if (x === ">") break; }
        if (f >= s.length) throw new Error("XML cortado");
        const cuerpo = s.slice(a + 1, f); i = f + 1;
        if (cuerpo[0] === "/") { const q = cuerpo.slice(1).trim(); if (pila.length < 2 || pila.at(-1)!.q !== q) throw new Error("XML mal cerrado"); pila.pop(); continue; }
        const solo = cuerpo.endsWith("/"), m = /^([^\s/>"'=]+)([\s\S]*)$/.exec(solo ? cuerpo.slice(0, -1) : cuerpo); if (!m) throw new Error("XML ilegible");
        if (++van > nodos) throw new Error("XML con demasiados nodos");
        const o: Nodo = { n: local(m[1]!), a: {}, h: [], t: "" };
        for (const x of m[2]!.matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) o.a[local(x[1]!)] = entidades(x[2] ?? x[3] ?? "");
        dentro.h.push(o); if (!solo) { if (pila.length > hondo) throw new Error("XML demasiado hondo"); pila.push({ q: m[1]!, o }); }
    }
    if (pila.length > 1 || raiz.h.length !== 1) throw new Error("XML cortado");
    return raiz.h[0]!;
}
export const hijo = (o: Nodo | undefined, n: string): Nodo | undefined => o?.h.find(x => x.n === n);
/** Baja por nombres: `ve(r, "validity", "validityStatus")`. */
export const ve = (o: Nodo | undefined, ...ns: string[]): Nodo | undefined => { for (const n of ns) o = hijo(o, n); return o; };
export const dice = (o: Nodo | undefined, ...ns: string[]): string => ve(o, ...ns)?.t.trim() ?? "";
/** Todos los descendientes con ese nombre, en orden. */
export function* todos(o: Nodo | undefined, n: string): Generator<Nodo> { if (o) for (const x of o.h) { if (x.n === n) yield x; yield* todos(x, n); } }
