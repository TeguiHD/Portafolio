import type { PulseCategory } from "@/modules/pulse/types";

/**
 * Las fuentes del blog. Entra quien publica de primera mano (el organismo, el equipo que hace la tecnología, el centro de
 * investigación) y un puñado de medios especializados con firma. Se probaron una por una el 21-12-2026: OWASP, CVE y NIST
 * llevaban tiempo sin entregar nada y nadie lo notaba; ahora `saludFuentes` lo dice en «Servidor» del panel.
 */
export type TipoFuente = "publico" | "equipo" | "academia" | "medio" | "comunidad";
export interface Fuente {
    nombre: string;
    /** Página para personas. */
    sitio: string;
    /** RSS o Atom. */
    canal: string;
    tema: PulseCategory;
    tipo: TipoFuente;
    idioma: "es" | "en";
    /** Notas que puede aportar a la tanda (2 si no se dice). */
    tope?: number;
    /** 0 a 5: cuánto pesa en «Relevancia» antes de mirar el titular (3 si no se dice). */
    peso?: number;
    /** Publica de varios temas: el tema se decide por el titular. */
    mixta?: boolean;
    /** Solo entran los titulares que calzan. */
    solo?: RegExp;
}

export const TIPOS: Record<TipoFuente, string> = {
    publico: "Organismo público", equipo: "Equipo que lo desarrolla", academia: "Universidad o centro de investigación", medio: "Medio especializado", comunidad: "Comunidad",
};

export const FUENTES: Fuente[] = [
    // Inteligencia artificial
    { nombre: "OpenAI", sitio: "https://openai.com/news/", canal: "https://openai.com/news/rss.xml", tema: "ai", tipo: "equipo", idioma: "en", peso: 4 },
    // Anthropic no publica canal: se buscan sus propias páginas en Google Noticias.
    { nombre: "Anthropic", sitio: "https://www.anthropic.com/news", canal: "https://news.google.com/rss/search?q=site:anthropic.com%20when:30d&hl=en-US&gl=US&ceid=US:en", tema: "ai", tipo: "equipo", idioma: "en", peso: 4, solo: /claude|anthropic/i },
    { nombre: "Google DeepMind", sitio: "https://deepmind.google/blog/", canal: "https://deepmind.google/blog/rss.xml", tema: "ai", tipo: "equipo", idioma: "en", peso: 4 },
    { nombre: "Google IA", sitio: "https://blog.google/technology/ai/", canal: "https://blog.google/technology/ai/rss/", tema: "ai", tipo: "equipo", idioma: "en" },
    { nombre: "Hugging Face", sitio: "https://huggingface.co/blog", canal: "https://huggingface.co/blog/feed.xml", tema: "ai", tipo: "equipo", idioma: "en" },
    { nombre: "Mistral", sitio: "https://mistral.ai/news", canal: "https://mistral.ai/rss.xml", tema: "ai", tipo: "equipo", idioma: "en" },
    { nombre: "Google Research", sitio: "https://research.google/blog/", canal: "https://research.google/blog/rss/", tema: "ai", tipo: "academia", idioma: "en" },
    { nombre: "MIT News", sitio: "https://news.mit.edu/topic/artificial-intelligence2", canal: "https://news.mit.edu/rss/topic/artificial-intelligence2", tema: "ai", tipo: "academia", idioma: "en" },
    { nombre: "Berkeley AI Research", sitio: "https://bair.berkeley.edu/blog/", canal: "https://bair.berkeley.edu/blog/feed.xml", tema: "ai", tipo: "academia", idioma: "en", tope: 1 },

    // Seguridad
    { nombre: "INCIBE-CERT", sitio: "https://www.incibe.es/incibe-cert/alerta-temprana/avisos", canal: "https://www.incibe.es/incibe-cert/alerta-temprana/avisos/feed", tema: "security", tipo: "publico", idioma: "es", tope: 3, peso: 5 },
    { nombre: "CISA", sitio: "https://www.cisa.gov/news-events/cybersecurity-advisories", canal: "https://www.cisa.gov/cybersecurity-advisories/all.xml", tema: "security", tipo: "publico", idioma: "en", peso: 4, solo: /exploit|vulnerabilit|guidance|malware|ransom|attack|threat|actors?|alert/i },
    { nombre: "CERT-EU", sitio: "https://cert.europa.eu/publications/security-advisories", canal: "https://cert.europa.eu/publications/security-advisories-rss", tema: "security", tipo: "publico", idioma: "en", peso: 4 },
    { nombre: "NIST", sitio: "https://www.nist.gov/blogs/cybersecurity-insights", canal: "https://www.nist.gov/blogs/cybersecurity-insights/rss.xml", tema: "security", tipo: "publico", idioma: "en", tope: 1 },
    { nombre: "OWASP", sitio: "https://owasp.org/news/", canal: "https://owasp.org/news/feed.xml", tema: "security", tipo: "comunidad", idioma: "en", tope: 1 },
    { nombre: "SANS ISC", sitio: "https://isc.sans.edu/", canal: "https://isc.sans.edu/rssfeed.xml", tema: "security", tipo: "academia", idioma: "en", solo: /^(?!.*stormcast)/i },
    { nombre: "Project Zero", sitio: "https://projectzero.google/", canal: "https://projectzero.google/feed.xml", tema: "security", tipo: "equipo", idioma: "en", tope: 1, peso: 4 },
    { nombre: "Krebs on Security", sitio: "https://krebsonsecurity.com/", canal: "https://krebsonsecurity.com/feed/", tema: "security", tipo: "medio", idioma: "en" },
    { nombre: "BleepingComputer", sitio: "https://www.bleepingcomputer.com/", canal: "https://www.bleepingcomputer.com/feed/", tema: "security", tipo: "medio", idioma: "en", tope: 3 },
    { nombre: "The Hacker News", sitio: "https://thehackernews.com/", canal: "https://feeds.feedburner.com/TheHackersNews", tema: "security", tipo: "medio", idioma: "en" },

    // Desarrollo
    { nombre: "Chrome", sitio: "https://developer.chrome.com/blog", canal: "https://developer.chrome.com/static/blog/feed.xml", tema: "dev", tipo: "equipo", idioma: "en", peso: 4 },
    { nombre: "web.dev", sitio: "https://web.dev/blog", canal: "https://web.dev/static/blog/feed.xml", tema: "dev", tipo: "equipo", idioma: "en", tope: 1 },
    { nombre: "WebKit", sitio: "https://webkit.org/blog/", canal: "https://webkit.org/feed/", tema: "dev", tipo: "equipo", idioma: "en" },
    { nombre: "W3C", sitio: "https://www.w3.org/news/", canal: "https://www.w3.org/news/feed/", tema: "dev", tipo: "comunidad", idioma: "en" },
    { nombre: "Next.js", sitio: "https://nextjs.org/blog", canal: "https://nextjs.org/feed.xml", tema: "dev", tipo: "equipo", idioma: "en" },
    { nombre: "React", sitio: "https://react.dev/blog", canal: "https://react.dev/rss.xml", tema: "dev", tipo: "equipo", idioma: "en", tope: 1 },
    { nombre: "Node.js", sitio: "https://nodejs.org/en/blog", canal: "https://nodejs.org/en/feed/blog.xml", tema: "dev", tipo: "equipo", idioma: "en", peso: 4 },
    { nombre: "TypeScript", sitio: "https://devblogs.microsoft.com/typescript/", canal: "https://devblogs.microsoft.com/typescript/feed/", tema: "dev", tipo: "equipo", idioma: "en", tope: 1 },
    { nombre: "PostgreSQL", sitio: "https://www.postgresql.org/about/newsarchive/", canal: "https://www.postgresql.org/news.rss", tema: "dev", tipo: "comunidad", idioma: "en", tope: 1 },
    { nombre: "GitHub", sitio: "https://github.blog/", canal: "https://github.blog/feed/", tema: "dev", tipo: "equipo", idioma: "en", mixta: true },
    { nombre: "Cloudflare", sitio: "https://blog.cloudflare.com/es-es/", canal: "https://blog.cloudflare.com/es-es/rss/", tema: "dev", tipo: "equipo", idioma: "es", mixta: true },
    { nombre: "Stack Overflow", sitio: "https://stackoverflow.blog/", canal: "https://stackoverflow.blog/feed/", tema: "dev", tipo: "comunidad", idioma: "en", tope: 1, mixta: true },

    // Chile
    { nombre: "Subtel", sitio: "https://www.subtel.gob.cl/", canal: "https://www.subtel.gob.cl/feed/", tema: "chile", tipo: "publico", idioma: "es", tope: 3, peso: 4, solo: /^(?!prueba)/i },
    { nombre: "Consejo para la Transparencia", sitio: "https://www.consejotransparencia.cl/", canal: "https://www.consejotransparencia.cl/feed/", tema: "chile", tipo: "publico", idioma: "es", peso: 4 },
    { nombre: "Sercotec", sitio: "https://www.sercotec.cl/", canal: "https://www.sercotec.cl/feed/", tema: "chile", tipo: "publico", idioma: "es", tope: 1 },
    { nombre: "CENIA", sitio: "https://cenia.cl/", canal: "https://cenia.cl/feed/", tema: "chile", tipo: "academia", idioma: "es", peso: 4 },
    { nombre: "Instituto Milenio de los Datos", sitio: "https://imfd.cl/", canal: "https://imfd.cl/feed/", tema: "chile", tipo: "academia", idioma: "es" },
    { nombre: "REUNA", sitio: "https://www.reuna.cl/", canal: "https://www.reuna.cl/feed/", tema: "chile", tipo: "academia", idioma: "es", tope: 1 },
    { nombre: "Fundación País Digital", sitio: "https://paisdigital.org/", canal: "https://paisdigital.org/feed/", tema: "chile", tipo: "comunidad", idioma: "es", tope: 1 },

    // Producto
    { nombre: "Y Combinator", sitio: "https://www.ycombinator.com/blog", canal: "https://www.ycombinator.com/blog/rss/", tema: "startup", tipo: "equipo", idioma: "en" },
    { nombre: "Stripe", sitio: "https://stripe.com/blog", canal: "https://stripe.com/blog/feed.rss", tema: "startup", tipo: "equipo", idioma: "en" },
    { nombre: "Hacker News", sitio: "https://news.ycombinator.com/", canal: "https://news.ycombinator.com/rss", tema: "startup", tipo: "comunidad", idioma: "en", tope: 3, mixta: true, peso: 2 },
];

/** Palabras enteras: antes «ai» o «ml» sueltas marcaban como IA a «email» y a «html», y «rce» a «source» como seguridad. */
const SENALES: [PulseCategory, RegExp][] = [
    ["security", /\b(?:cves?|cve-\d+-\d+|vulnerabilit(?:y|ies)|vulnerabilidad(?:es)?|cybersecurity|ciberseguridad|ciberataques?|security|seguridad|breach(?:es)?|brechas?|filtraci[oó]n|exploits?|exploited|phishing|malware|ransomware|zero-?days?|backdoor|botnet|ddos|supply[- ]chain attack|xss|rce)\b/i],
    ["ai", /\b(?:ai|ia|llms?|gpt(?:-[\w.]+)?|chatgpt|openai|anthropic|claude|gemini|gemma|qwen|deepseek|mistral|llama|copilot|machine learning|aprendizaje autom[aá]tico|inteligencia artificial|neural|agentic|agentes?|agents?|modelos? de lenguaje|language models?|prompts?)\b/i],
];
export function temaDe(titular: string, propio: PulseCategory): PulseCategory { return SENALES.find(([, re]) => re.test(titular))?.[0] ?? propio; }

/** Lo que vuelve más útil un titular para quien construye software: parches, versiones y fallas en uso. */
const URGENTE = /\b(?:actively exploited|exploited in the wild|zero-?day|critical|cr[ií]tic[ao]s?|emergency|urgente|explotad[ao]s?|patch(?:es)? now)\b/i;
const NOVEDAD = /\b(?:released?|release|launch(?:es|ed)?|introducing|announcing|now available|presenta|lanza|publica|nueva? ley|entra en vigencia|v?\d+\.\d+)\b/i;
export const puntos = (f: Pick<Fuente, "peso">, titular: string) => Math.min(10, (f.peso ?? 3) + (URGENTE.test(titular) ? 4 : 0) + (NOVEDAD.test(titular) ? 2 : 0));
