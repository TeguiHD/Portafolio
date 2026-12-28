import type { PulseNewsItem } from "@/modules/pulse/types";

/**
 * Lo que la ficha de una nota necesita y no toca la red: sacar los párrafos de una página ajena, comprobar los puntos que
 * escribe la IA y encontrar otras notas sobre lo mismo. Sin dependencias del servidor: también lo usa el navegador.
 */

/** Una clave corta para pedir la nota sin mandar su dirección (FNV-1a de 32 bits, dos veces). */
export function claveNota(id: string): string {
    const pasar = (semilla: number) => { let h = semilla; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619); return (h >>> 0).toString(16).padStart(8, "0"); };
    return pasar(2166136261) + pasar(1540483477);
}

const FUERA = new Set(["nav", "footer", "aside", "form", "header", "figure", "noscript", "button", "select", "dialog"]);
const CRUDO = new Set(["script", "style", "svg", "template", "iframe", "textarea"]);
const BLOQUE = new Set(["p", "div", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "table", "pre", "blockquote", "section", "article", "main", "hr"]);
const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: " ", mdash: "—", ndash: "–", hellip: "…", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", ntilde: "ñ", laquo: "«", raquo: "»", iquest: "¿", iexcl: "¡" };
const deEntidades = (t: string) => t.replace(/&(#x?[\da-f]{1,6}|[a-z]{2,8});/gi, (todo, x: string) => {
    if (x[0] !== "#") return ENTIDADES[x.toLowerCase()] ?? todo;
    const n = /^#x/i.test(x) ? parseInt(x.slice(2), 16) : parseInt(x.slice(1), 10);
    return n > 31 && n < 0x110000 && (n < 0xd800 || n > 0xdfff) ? String.fromCodePoint(n) : " ";
});

/**
 * Los párrafos de un artículo. Una sola pasada por las etiquetas (la página es de un tercero: una expresión que vuelve
 * atrás se puede colgar con un HTML preparado). Si un <article> o <main> tiene la mayor parte del texto, manda lo de adentro.
 */
export function parrafosDe(html: string): string[] {
    const todos: string[] = [], dentro: string[] = [], etiqueta = /<(\/?)([a-z][a-z\d-]*)(?=[\s/>])[^<>]*>/gi;
    const minusculas = html.toLowerCase();
    let fuera = 0, articulo = 0, desde = 0, enParrafo = false, texto = "";
    const cerrar = () => {
        const limpio = deEntidades(texto).replace(/\s+/g, " ").trim();
        if (enParrafo && limpio.length > 60) { todos.push(limpio); if (articulo > 0) dentro.push(limpio); }
        enParrafo = false; texto = "";
    };
    for (let m = etiqueta.exec(html); m; m = etiqueta.exec(html)) {
        const cierra = m[1] === "/", nombre = m[2]!.toLowerCase();
        if (enParrafo && !fuera) texto += html.slice(desde, m.index);
        desde = etiqueta.lastIndex;
        if (!cierra && CRUDO.has(nombre)) {
            const fin = minusculas.indexOf(`</${nombre}`, desde);
            if (fin < 0) break;
            etiqueta.lastIndex = desde = fin; continue;
        }
        if (FUERA.has(nombre)) { fuera = Math.max(0, fuera + (cierra ? -1 : 1)); continue; }
        if (BLOQUE.has(nombre)) { cerrar(); if (nombre === "p" && !cierra) enParrafo = true; }
        if (nombre === "article" || nombre === "main") articulo = Math.max(0, articulo + (cierra ? -1 : 1));
        if (enParrafo && !texto.endsWith(" ") && nombre === "br") texto += " ";
    }
    const largo = (x: string[]) => x.reduce((n, p) => n + p.length, 0);
    return largo(dentro) >= Math.min(300, largo(todos) / 2) && dentro.length ? dentro : todos;
}

const llano = (t: string) => t.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
const cifras = (t: string) => (t.match(/\d+(?:[.,]\d+)*/g) ?? []).map((x) => x.replace(/[.,]/g, ""));
/** ¿Este punto sale del artículo? Toda cifra y todo nombre propio que mencione tiene que estar en el texto. */
export function apoyado(punto: string, articulo: string): boolean {
    if (/[<>{}]|https?:|```/.test(punto)) return false;
    const suyas = new Set(cifras(articulo)), base = llano(articulo);
    if (!cifras(punto).every((c) => suyas.has(c))) return false;
    // La primera palabra va con mayúscula por estar primera: no cuenta como nombre.
    const nombres = punto.replace(/^[¿¡«"“\s]*\S+/, "").match(/\p{Lu}[\p{L}\d.-]{2,}/gu) ?? [];
    return nombres.every((n) => base.includes(llano(n).replace(/[.-]+$/, "")) || CON_NOMBRE_PROPIO.has(llano(n)));
}
/** Nombres que en castellano se escriben distinto al inglés: no se le exigen al original. */
const CON_NOMBRE_PROPIO = new Set(["estados", "unidos", "union", "europea", "europa", "reino", "unido", "alemania", "francia", "japon", "corea", "norte", "sur", "rusia", "china", "chile", "espana", "italia", "paises", "bajos", "internet", "inteligencia", "artificial", "gobierno", "departamento", "justicia"]);

/** Titulares que acusan a alguien: ni se traducen ni se resumen, porque un error ahí le hace daño a una persona. */
export const DELICADO = /\b(?:accus|alleg|arrest|charged|convict|crimin|guilty|indict|jail|kill|lawsuit|murder|plead|prison|sentenced|sexual|sued|sues|suicid|suspect)/i;
/** Lo mismo en castellano, para los puntos. «Robaron», «demanda de chips» o «detenido el servicio» no acusan a nadie en particular. */
const ACUSA = /(?<!\p{L})(?:acusad[oa]|imputad[oa]|procesad[oa] por|condenad[oa]|culpable|arrest(?:ad|ó|aron)|encarcel|c[aá]rcel|prisi[oó]n|asesin|homicid|sexual|pedofil|suicid|soborn|malvers|corrupt[oa]|rob[oó]|estaf[oó]|defraud[oó]|minti[oó]|demand[oó] a)(?![oó]n)/iu;
/** Extensiones y nombres que parecen un dominio y no lo son. */
const ARCHIVO = new Set(["js", "jsx", "ts", "tsx", "mjs", "json", "py", "rs", "go", "md", "txt", "exe", "dll", "php", "sh", "yml", "yaml", "toml", "xml", "html", "css", "jar", "zip", "so", "sys", "lock", "env"]);
/**
 * ¿El punto manda a la persona a otra parte? El artículo es ajeno y puede venir escrito para eso: comprobar que el punto salga
 * de él no protege de nada. Un resumen no necesita direcciones, teléfonos, correos ni pedirle algo a quien lee.
 */
function saca(punto: string): boolean {
    if (/\S@\S|\+\d{1,3}[\s.(-]*\d[\d\s().-]{5,}|(?<![\d.,-])9 ?\d{4} ?\d{4}(?!\d)|www\./i.test(punto)) return true;
    if (/(?<!\p{L})(?:haz clic|pincha|llam(?:a|ar|e|en) al?|escrib(?:e|ir|a|an) a|cont[aá]cta(?:r|te)? |visitar? (?:el sitio|la p[aá]gina|la web)|ingresar? a|transfi[eé]r|deposita|dictar? |env[ií]ar? (?:un mensaje|dinero|tu|su)) ?/iu.test(punto)) return true;
    return (punto.match(/[\p{L}\d-]+(?:\.[\p{L}\d-]+)*\.\p{Ll}{2,}(?:\/\S*)?/gu) ?? []).some((d) => d.includes("/") || !ARCHIVO.has(d.split(".").at(-1)!));
}
/** Qué notas se resumen: no lo que enlaza un agregador (cualquiera puede llegar ahí con una página preparada), ni lo que acusa. */
export function seResume(nota: Pick<PulseNewsItem, "source" | "title" | "url">): boolean {
    // CISA KEV ya viene escrita con los datos del catálogo; Anthropic llega por Google Noticias, que no entrega el texto.
    return !["Hacker News", "CISA KEV"].includes(nota.source) && !DELICADO.test(nota.title) && !/(^|\.)news\.google\.com$/.test(new URL(nota.url).hostname);
}

/** Los puntos que devolvió la IA, ya comprobados. Menos de dos no sirven de resumen: mejor ninguno. */
export function puntosBuenos(valor: unknown, articulo: string): string[] {
    if (!Array.isArray(valor)) return [];
    const buenos = valor.filter((x): x is string => typeof x === "string").map((x) => x.replace(/^[\s•*-]+/, "").replace(/\s+/g, " ").trim()).filter((x) => x.length >= 30 && x.length <= 320 && !saca(x) && !ACUSA.test(x) && apoyado(x, articulo));
    const unicos = buenos.filter((x, i) => buenos.findIndex((y) => llano(y) === llano(x)) === i).slice(0, 5);
    return unicos.length >= 2 ? unicos : [];
}

const COMUNES = new Set("para como sobre entre desde hasta este esta estos estas pero porque cuando donde tambien nuevo nueva nuevos nuevas anos dias parte todo todos toda todas puede pueden tiene hace with from that this have your what when will more into their they about after using been were than them also over just some most year years week first make made says said could".split(" "));
const palabras = (n: PulseNewsItem) => new Set((llano(`${n.title} ${n.tituloEs ?? ""} ${n.excerpt ?? ""} ${n.resumenEs ?? ""}`).match(/[a-z\d][a-z\d.-]{3,}/g) ?? []).map((x) => x.replace(/[.-]+$/, "")).filter((x) => x.length > 3 && !COMUNES.has(x) && !/^\d+$/.test(x)));

/** Otras notas de la tanda sobre lo mismo: pesan más las palabras que casi ninguna otra usa. */
export function relacionadas(nota: PulseNewsItem, todas: PulseNewsItem[], maximo = 3): PulseNewsItem[] {
    const bolsas = new Map(todas.map((n) => [n.id, palabras(n)])), propia = bolsas.get(nota.id) ?? palabras(nota);
    const cuantas = new Map<string, number>();
    for (const b of bolsas.values()) for (const p of b) cuantas.set(p, (cuantas.get(p) ?? 0) + 1);
    return todas.filter((n) => n.id !== nota.id && n.url !== nota.url).map((n) => {
        const comunes = [...bolsas.get(n.id)!].filter((p) => propia.has(p));
        const peso = comunes.reduce((s, p) => s + Math.log((todas.length + 1) / (cuantas.get(p) ?? 1)), 0);
        return { n, peso: peso + (n.category === nota.category ? 0.8 : 0), hay: comunes.length };
    }).filter((x) => x.hay >= 2 && x.peso >= 7).sort((a, b) => b.peso - a.peso).slice(0, maximo).map((x) => x.n);
}
