/**
 * Los enlaces que se pegan en una red, un grupo o un correo, con la marca de dónde se pegaron (utm_*). El sitio ya guarda esa
 * marca con la visita; sin ella, WhatsApp, el correo y las aplicaciones llegan como «entrada directa» y no se sabe qué funcionó.
 */
export const LUGARES = [
    { id: "linkedin", nombre: "LinkedIn" }, { id: "whatsapp", nombre: "WhatsApp" }, { id: "correo", nombre: "Correo" }, { id: "instagram", nombre: "Instagram" }, { id: "facebook", nombre: "Grupo de Facebook" },
    { id: "reddit", nombre: "Reddit" }, { id: "x", nombre: "X" }, { id: "github", nombre: "GitHub" }, { id: "prensa", nombre: "Un medio" }, { id: "impreso", nombre: "Un afiche o tarjeta" },
] as const;
/** Quien pone su propia marca sin que yo la prepare. */
const AJENOS: Record<string, string> = { "chatgpt.com": "ChatGPT", perplexity: "Perplexity", "copilot.com": "Copilot" };
export const nombreLugar = (id: string): string => LUGARES.find((l) => l.id === id)?.nombre ?? AJENOS[id] ?? id;

/** «El ruido de tu teclado» → «el-ruido-de-tu-teclado»: sin tildes ni signos, para que la dirección se lea y no se rompa al pegarla. */
export const marca = (texto: string): string => texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "");

/** La ruta escrita o pegada (con o sin el dominio), limpia; `null` si no es una página pública de este sitio. */
export function rutaPropia(texto: string, sitio: string): string | null {
    const t = texto.trim(); if (!t) return null;
    try {
        const u = new URL(/^https?:\/\//i.test(t) ? t : `${sitio}/${t.replace(/^\/+/, "")}`);
        return u.host === new URL(sitio).host && !/^\/(admin|api|acceso|cotizacion|cambiar-clave)(\/|$)/.test(u.pathname) ? u.pathname.replace(/(.)\/+$/, "$1") : null;
    } catch { return null; }
}
export function enlacePublicado(sitio: string, ruta: string, lugar: string, nombre: string): string {
    const m = marca(nombre) || marca(ruta) || "portada";
    return `${sitio}${ruta}?${new URLSearchParams({ utm_source: lugar, utm_campaign: m })}`;
}
