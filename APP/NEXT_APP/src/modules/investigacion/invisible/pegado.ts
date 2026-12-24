/** Mira el código que viene con lo que se pega desde una página o un documento, y saca el texto que ahí no se vería. Solo lee estilos escritos en el propio elemento. */
export interface Oculto { dice: string; como: string }
const CLARO = /^(#fff(?:fff)?|white|transparent|rgba?\(\s*25[0-5]\s*,\s*25[0-5]\s*,\s*25[0-5]\b.*)$/i, OSCURO = /background(?:-color)?\s*:\s*(?!#fff|white|transparent|none|rgba?\(\s*25[0-5])/i;
function motivo(e: Element): string | null {
    const s = e.getAttribute("style") ?? "", valor = (p: string) => s.match(new RegExp(`(?:^|;)\\s*${p}\\s*:\\s*([^;]+)`, "i"))?.[1]?.trim().replace(/\s*!important$/i, "") ?? "", tam = valor("font-size");
    if (/^none$/i.test(valor("display")) || /^hidden$/i.test(valor("visibility")) || e.hasAttribute("hidden")) return "marcado para no mostrarse";
    if (/^0*(\.0+)?$/.test(valor("opacity")) && valor("opacity")) return "transparente por completo";
    if (tam && parseFloat(tam) <= 2 && /px|pt/i.test(tam)) return `letra de ${tam}`;
    if (CLARO.test(valor("color")) && !OSCURO.test(s) && !e.closest('[style*="background"]')) return "letra blanca sobre blanco";
    if (/^-\d{3,}/.test(valor("text-indent")) || /^-\d{3,}/.test(valor("left"))) return "puesto fuera de la pantalla";
    return null;
}
export function mirarHtml(html: string): Oculto[] {
    const d = new DOMParser().parseFromString(html, "text/html"), r: Oculto[] = [], corto = (t: string | null) => (t ?? "").replace(/\s+/g, " ").trim().slice(0, 400), suma = (t: string | null, como: string) => { const dice = corto(t); if (/\p{L}{3}/u.test(dice)) r.push({ dice, como }); };
    for (const e of d.body.querySelectorAll("*")) { const m = motivo(e); if (m && !(e.parentElement && e.parentElement.closest("[data-visto]"))) { e.setAttribute("data-visto", ""); suma(e.textContent, m); } }
    const c = d.createNodeIterator(d.body, NodeFilter.SHOW_COMMENT); for (let n = c.nextNode(); n; n = c.nextNode()) if (!/^(StartFragment|EndFragment|\[if|\[endif)/i.test(n.nodeValue?.trim() ?? "")) suma(n.nodeValue, "comentario del código");
    return r.slice(0, 40);
}
