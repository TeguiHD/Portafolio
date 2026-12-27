/** Desde qué sitio llegó una visita, con el nombre que la gente le da. Se guarda solo el sitio (`https://www.google.com`), nunca la dirección. */
const CONOCIDOS: [RegExp, string][] = [
    [/^gemini\.google\./, "Gemini"], [/(^|\.)google\./, "Google"], [/(^|\.)(linkedin\.com|lnkd\.in)$/, "LinkedIn"], [/(^|\.)(facebook\.com|fb\.(com|me))$/, "Facebook"], [/(^|\.)(twitter\.com|x\.com|t\.co)$/, "X (Twitter)"],
    [/(^|\.)github\.com$/, "GitHub"], [/(^|\.)instagram\.com$/, "Instagram"], [/(^|\.)(youtube\.com|youtu\.be)$/, "YouTube"], [/(^|\.)bing\.com$/, "Bing"], [/(^|\.)duckduckgo\.com$/, "DuckDuckGo"], [/(^|\.)yahoo\.com$/, "Yahoo"],
    [/(^|\.)(chatgpt|openai)\.com$/, "ChatGPT"], [/(^|\.)claude\.ai$/, "Claude"], [/(^|\.)perplexity\.ai$/, "Perplexity"], [/^copilot\.microsoft\.com$/, "Copilot"], [/(^|\.)whatsapp\.com$/, "WhatsApp"], [/(^|\.)reddit\.com$/, "Reddit"], [/(^|\.)npmjs\.com$/, "npm"],
];
export function nombreOrigen(url: string | null | undefined): string {
    if (!url) return "Entrada directa";
    let host: string;
    try { host = new URL(url).hostname.toLowerCase().replace(/^www\./, ""); } catch { return url; }
    return CONOCIDOS.find(([re]) => re.test(host))?.[1] ?? host;
}

export type GrupoOrigen = "Buscadores" | "IA" | "Redes" | "Otros sitios" | "Entrada directa";
const GRUPOS: Record<string, GrupoOrigen> = {
    Google: "Buscadores", Bing: "Buscadores", DuckDuckGo: "Buscadores", Yahoo: "Buscadores",
    Gemini: "IA", ChatGPT: "IA", Claude: "IA", Perplexity: "IA", Copilot: "IA",
    LinkedIn: "Redes", Facebook: "Redes", "X (Twitter)": "Redes", Instagram: "Redes", YouTube: "Redes", WhatsApp: "Redes", Reddit: "Redes",
};
/** De qué tipo de lugar vino: dice si está funcionando el buscador, las respuestas de la IA o lo que se publica en redes. */
export const grupoOrigen = (url: string | null | undefined): GrupoOrigen => (url ? GRUPOS[nombreOrigen(url)] ?? "Otros sitios" : "Entrada directa");

const sinWww = (v: string) => v.replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[:/]/)[0]!.toLowerCase();
/**
 * El sitio de donde llegó, o nada si es el mismo. `propios`: los nombres con que se conoce este sitio; detrás del proxy, la
 * dirección que ve el servidor es la interna, y sin el nombre público el sitio se contaba a sí mismo como origen.
 */
export function origenExterno(valor: unknown, propios: (string | null | undefined)[]): string | undefined {
    if (typeof valor !== "string" || !valor || valor.length > 2000) return undefined;
    try {
        const u = new URL(valor);
        if (u.protocol !== "https:" && u.protocol !== "http:") return undefined;
        return propios.some((p) => p && sinWww(p) === sinWww(u.hostname)) ? undefined : `${u.protocol}//${u.hostname}`;
    } catch {
        return undefined;
    }
}
