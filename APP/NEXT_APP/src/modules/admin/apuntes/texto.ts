/** Lo que se entiende de un apunte escrito de corrido. Puro: sirve igual en el navegador y en el servidor. */
export const TOPES = { titulo: 160, texto: 100_000, etiqueta: 40, etiquetas: 12, url: 2048 } as const;
export type TipoApunte = "NOTA" | "ENLACE" | "CODIGO";

const ENLACE = /https?:\/\/[^\s<>"'«»]+/i;
/** La dirección sin lo que se pega al final de una frase («…/pagina).»). Solo http y https. */
export function primerEnlace(texto: string): string | null {
    const h = ENLACE.exec(texto); if (!h) return null;
    let u = h[0].replace(/[.,;:!?…]+$/, "");
    while (u.endsWith(")") && (u.match(/\(/g)?.length ?? 0) < (u.match(/\)/g)?.length ?? 0)) u = u.slice(0, -1);
    try { const x = new URL(u); return u.length <= TOPES.url && x.hostname.includes(".") ? x.href : null; } catch { return null; }
}

/** «#Trabajo» y «trabajo» son la misma etiqueta: sin tilde, en minúsculas y con guion en vez de espacios. */
export const etiqueta = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/^#+/, "").replace(/\s+/g, "-").replace(/[^\p{L}\d_-]/gu, "").slice(0, TOPES.etiqueta);
export const etiquetasLimpias = (l: readonly string[]) => [...new Set(l.map(etiqueta).filter(Boolean))].slice(0, TOPES.etiquetas);
/** Un # seguido de letras y al comienzo de una palabra. «C#», «#1» y «/pagina#parte» no son etiquetas. */
export const etiquetasDe = (texto: string) => etiquetasLimpias([...texto.matchAll(/(?:^|\s)#(\p{L}[\p{L}\d_-]*)/gu)].map((m) => m[1]!));

const SENALES = [/^\s*(?:const|let|var|import|export|function|class|def|SELECT|INSERT|UPDATE|#include|<\?php|<!DOCTYPE|sudo|npm|pnpm|git|docker|curl)\b/mi, /[{};]\s*$/m, /=>|<\/\w+>|\$\(|&&|\|\|/];
/** ¿Parece código o un comando? Pide dos señales, para no confundir una frase con punto y coma. */
export const pareceCodigo = (t: string) => t.includes("```") || SENALES.filter((s) => s.test(t)).length >= 2;

export interface Capturado { tipo: TipoApunte; titulo: string; texto: string; url: string | null; etiquetas: string[] }
/** De una caja de texto a un apunte: la primera línea es el título, los # son etiquetas y un enlace solo hace de enlace. */
export function capturar(escrito: string): Capturado {
    const texto = escrito.replace(/\r\n?/g, "\n").replaceAll("\0", "").trim().slice(0, TOPES.texto), url = primerEnlace(texto), etiquetas = etiquetasDe(texto);
    // Las etiquetas sueltas al final ya quedaron aparte: no se repiten en el texto.
    const limpio = texto.replace(/(?:\s+#\p{L}[\p{L}\d_-]*)+\s*$/u, "").replace(/^(?:#\p{L}[\p{L}\d_-]*\s+)*#\p{L}[\p{L}\d_-]*$/u, "").trim(), [primera = "", ...resto] = limpio.split("\n");
    const soloEnlace = url !== null && limpio.replace(ENLACE, "").trim().length <= TOPES.titulo && !limpio.includes("\n\n");
    if (soloEnlace) return { tipo: "ENLACE", titulo: limpio.replace(ENLACE, "").replace(/\s+/g, " ").trim(), texto: "", url, etiquetas };
    const corta = primera.length <= TOPES.titulo;
    return { tipo: pareceCodigo(limpio) ? "CODIGO" : "NOTA", titulo: corta ? primera.trim() : `${primera.slice(0, 80).replace(/\s+\S*$/, "")}…`, texto: corta ? resto.join("\n").trim() : limpio, url, etiquetas };
}

/** Con qué se lo nombra en una lista. */
export function nombrar(a: { titulo: string; texto?: string; url?: string | null }): string {
    if (a.titulo.trim()) return a.titulo.trim();
    const l = a.texto?.trim().split("\n")[0]?.trim(); if (l) return l.length > 80 ? `${l.slice(0, 79)}…` : l;
    try { return a.url ? new URL(a.url).hostname.replace(/^www\./, "") : "Sin título"; } catch { return "Sin título"; }
}

export type Trozo = { que: "texto"; v: string } | { que: "enlace"; v: string; href: string };
/** El texto partido en enlaces y lo demás, para mostrarlo sin interpretar HTML. */
export function trozos(texto: string): Trozo[] {
    const sal: Trozo[] = []; let resto = texto;
    for (let i = 0; i < 500; i++) {
        const h = ENLACE.exec(resto), href = h && primerEnlace(resto.slice(h.index)); if (!h) break;
        if (!href) { sal.push({ que: "texto", v: resto.slice(0, h.index + h[0].length) }); resto = resto.slice(h.index + h[0].length); continue; }
        const visto = h[0].replace(/[.,;:!?…]+$/, ""), largo = visto.endsWith(")") && !href.endsWith(")") ? visto.replace(/\)+$/, "").length : visto.length;
        if (h.index) sal.push({ que: "texto", v: resto.slice(0, h.index) });
        sal.push({ que: "enlace", v: resto.slice(h.index, h.index + largo), href }); resto = resto.slice(h.index + largo);
    }
    if (resto) sal.push({ que: "texto", v: resto });
    return sal;
}

/** Las tareas de un texto («- [ ] llamar»), con su línea, para marcarlas con un toque. */
const TAREA = /^(\s*(?:[-*] )?)\[([ xX])\] ?(.*)$/;
export const tareas = (texto: string) => texto.split("\n").flatMap((l, linea) => { const h = TAREA.exec(l); return h ? [{ linea, hecha: h[2] !== " ", texto: h[3]! }] : []; });
export const marcarTarea = (texto: string, linea: number, hecha: boolean) => texto.split("\n").map((l, i) => (i === linea ? l.replace(TAREA, (_, a: string, __, c: string) => `${a}[${hecha ? "x" : " "}] ${c}`) : l)).join("\n");

/** El comienzo de un texto para una lista: sin las marcas de tareas, viñetas ni títulos, en una línea. */
export const resumir = (t: string, largo = 180) => t.slice(0, largo * 2).replace(/^\s*(?:[-*]\s+\[[ xX]\]\s+|[-*]\s+|#{1,4}\s+|```.*$)/gm, "").trim().replace(/([.,:;!?])?\s*\n\s*(\S)/g, (_, fin: string | undefined, sigue: string) => `${fin ?? (/\p{Lu}/u.test(sigue) ? "." : ",")} ${sigue}`).replace(/\s+/g, " ").replace(/^[,\s]+|[,\s]+$/g, "").slice(0, largo);
