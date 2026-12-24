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
