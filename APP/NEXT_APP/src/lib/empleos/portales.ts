/**
 * Lleva las respuestas de los portales a una sola forma. Casi todos tienen API o canal público; Chiletrabajos no, y se lee su página
 * de resultados, que su robots.txt permite: una sola petición por búsqueda, identificada como lo que es. Todo lo que llega es de terceros: se valida campo
 * por campo, el HTML pasa a texto y los enlaces deben ser https del propio portal.
 */
import { htmlATexto } from "./oferta";
import { leerSueldo, type Moneda, type Periodo, type SueldoOferta } from "./sueldo-oferta";
import { plano } from "./habilidades";

export type Portal = "GETONBOARD" | "REMOTIVE" | "HIMALAYAS" | "REMOTEOK" | "JOBICY" | "CHILETRABAJOS" | "WEWORKREMOTELY" | "WORKINGNOMADS";
export interface OfertaWeb {
    portal: Portal;
    /** Id en el portal: evita guardarla dos veces. */
    externo: string;
    titulo: string;
    empresa: string;
    /** Identificador de la empresa en el portal, para ver sus otras ofertas. */
    empresaPortal: string | null;
    empresaPais: string | null;
    empresaWeb: string | null;
    ubicaciones: string[];
    modalidad: "REMOTE" | "HYBRID" | "ONSITE" | "UNSPECIFIED";
    enlace: string;
    texto: string;
    sueldo: SueldoOferta | null;
    postulantes: number | null;
    publicada: string | null;
    /** El portal solo muestra un resumen en la lista: la oferta completa se lee al guardarla. */
    resumida?: true;
}

export const PORTALES: Record<Portal, { nombre: string; sitio: string; alcance: "chile" | "mundo" }> = {
    CHILETRABAJOS: { nombre: "Chiletrabajos", sitio: "chiletrabajos.cl", alcance: "chile" },
    GETONBOARD: { nombre: "Get on Board", sitio: "getonbrd.com", alcance: "chile" },
    HIMALAYAS: { nombre: "Himalayas", sitio: "himalayas.app", alcance: "mundo" },
    REMOTIVE: { nombre: "Remotive", sitio: "remotive.com", alcance: "mundo" },
    REMOTEOK: { nombre: "Remote OK", sitio: "remoteok.com", alcance: "mundo" },
    JOBICY: { nombre: "Jobicy", sitio: "jobicy.com", alcance: "mundo" },
    WEWORKREMOTELY: { nombre: "We Work Remotely", sitio: "weworkremotely.com", alcance: "mundo" },
    WORKINGNOMADS: { nombre: "Working Nomads", sitio: "workingnomads.com", alcance: "mundo" },
};
/** Los que no ofrecen API ni dejan que un programa busque por uno: se abre su propia búsqueda y la oferta se importa con su enlace. */
export const POR_ENLACE: { nombre: string; busqueda: (q: string) => string }[] = [
    { nombre: "LinkedIn", busqueda: (q) => `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(q)}&location=Chile&f_TPR=r604800` },
    { nombre: "Computrabajo", busqueda: (q) => `https://cl.computrabajo.com/trabajo-de-${enRuta(q)}` },
    { nombre: "Laborum", busqueda: (q) => `https://www.laborum.cl/empleos-busqueda-${enRuta(q)}.html` },
    { nombre: "Trabajando", busqueda: (q) => `https://www.trabajando.cl/trabajo-empleo/${enRuta(q)}` },
    { nombre: "Indeed", busqueda: (q) => `https://cl.indeed.com/jobs?q=${encodeURIComponent(q)}&fromage=14` },
    { nombre: "Torre", busqueda: (q) => `https://torre.ai/search/jobs?q=${encodeURIComponent(JSON.stringify({ keywords: { term: q, locale: "es" } }))}` },
    { nombre: "Empleos Públicos", busqueda: () => "https://www.empleospublicos.cl/" },
    { nombre: "BNE", busqueda: () => "https://www.bne.cl/" },
];
const enRuta = (q: string) => encodeURIComponent(plano(q).replace(/[^a-z0-9+#.]+/g, "-").replace(/^-+|-+$/g, "") || "empleo");

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
/** Un aviso ronda los 4 KB. El tope es por lo que tardan estas expresiones con uno preparado para trabarlas. */
const MAX_TARJETA = 12_000;
const txt = (v: unknown, max = 260) => (typeof v === "string" || typeof v === "number" ? htmlATexto(String(v)).replace(/\s+/g, " ").trim().slice(0, max) : "");
const num = (v: unknown) => { const n = typeof v === "string" && v.trim() ? Number(v) : v; return typeof n === "number" && Number.isFinite(n) && n > 0 ? n : null; };
const fecha = (v: unknown): string | null => {
    const d = typeof v === "number" ? new Date(v * 1000) : typeof v === "string" && v ? new Date(v) : null;
    return d && !Number.isNaN(d.getTime()) && d.getTime() > 1.5e12 && d.getTime() < 4e12 ? d.toISOString() : null;
};

/** Solo https del dominio esperado: un enlace raro del portal no llega al panel. */
export function enlaceDe(v: unknown, sitio: string): string | null {
    if (typeof v !== "string" || v.length > 1200) return null;
    try {
        const u = new URL(v), host = u.hostname.toLowerCase();
        if (u.protocol !== "https:" || u.username || u.port || (host !== sitio && !host.endsWith(`.${sitio}`))) return null;
        for (const k of [...u.searchParams.keys()]) if (k.startsWith("utm_")) u.searchParams.delete(k);
        return u.toString();
    } catch { return null; }
}
const web = (v: unknown): string | null => { try { const u = new URL(String(v)); return u.protocol === "https:" || u.protocol === "http:" ? `https://${u.hostname}` : null; } catch { return null; } };

const MONEDAS = new Set<Moneda>(["CLP", "USD", "EUR"]);
function sueldo(min: unknown, max: unknown, moneda: unknown, periodo: Periodo): SueldoOferta | null {
    const a = num(min) ?? num(max), b = num(max) ?? a, m = String(moneda ?? "USD").toUpperCase() as Moneda;
    return a && b && MONEDAS.has(m) ? { min: Math.min(a, b), max: Math.max(a, b), moneda: m, periodo, liquido: false } : null;
}
const seccion = (titulo: string, html: unknown) => { const t = typeof html === "string" ? htmlATexto(html) : ""; return t ? `${titulo}\n${t}` : ""; };

function deGetOnBoard(x: unknown): OfertaWeb | null {
    const o = obj(x), a = obj(o.attributes), e = obj(obj(a.company).data), ea = obj(e.attributes);
    const enlace = enlaceDe(obj(o.links).public_url, "getonbrd.com") ?? enlaceDe(`https://www.getonbrd.com/jobs/${String(o.id ?? "")}`, "getonbrd.com");
    const titulo = txt(a.title), externo = txt(o.id, 180);
    if (!enlace || !titulo || !externo) return null;
    const modo = String(a.remote_modality ?? "");
    return {
        portal: "GETONBOARD", externo, titulo, enlace,
        empresa: txt(ea.name) || "Empresa confidencial", empresaPortal: typeof e.id === "string" ? txt(e.id, 120) : null,
        empresaPais: /^[A-Z]{2}$/.test(String(ea.country ?? "")) ? String(ea.country) : null, empresaWeb: web(ea.web),
        ubicaciones: lista(a.countries).map((c) => txt(c, 60)).filter(Boolean).slice(0, 8),
        modalidad: modo === "hybrid" ? "HYBRID" : modo === "no_remote" ? "ONSITE" : a.remote === true || modo.includes("remote") ? "REMOTE" : "UNSPECIFIED",
        texto: [seccion("Requisitos excluyentes", a.description), seccion("Requisitos deseables", a.desirable), seccion("Funciones del cargo", a.functions), seccion("Beneficios", a.benefits), seccion("Sobre el proyecto", a.projects)].filter(Boolean).join("\n\n").slice(0, 24_000),
        sueldo: sueldo(a.min_salary, a.max_salary, "USD", "MES"),
        postulantes: num(a.applications_count), publicada: fecha(a.published_at),
    };
}

function deHimalayas(x: unknown): OfertaWeb | null {
    const o = obj(x), enlace = enlaceDe(o.guid, "himalayas.app"), titulo = txt(o.title);
    if (!enlace || !titulo) return null;
    const periodo = ({ annual: "ANIO", monthly: "MES", hourly: "HORA" } as Record<string, Periodo>)[String(o.salaryPeriod)] ?? "ANIO";
    return {
        portal: "HIMALAYAS", externo: enlace.split("/").pop()!.slice(0, 180), titulo, enlace, empresa: txt(o.companyName) || "Empresa confidencial",
        empresaPortal: txt(o.companySlug, 120) || null, empresaPais: null, empresaWeb: null,
        ubicaciones: lista(o.locationRestrictions).map((c) => txt(typeof c === "string" ? c : obj(c).name, 60)).filter(Boolean).slice(0, 8), modalidad: "REMOTE",
        texto: htmlATexto(String(o.description ?? "")).slice(0, 24_000), sueldo: sueldo(o.minSalary, o.maxSalary, o.currency, periodo), postulantes: null, publicada: fecha(o.pubDate),
    };
}

function deRemotive(x: unknown): OfertaWeb | null {
    const o = obj(x), enlace = enlaceDe(o.url, "remotive.com"), titulo = txt(o.title), externo = txt(o.id, 60);
    if (!enlace || !titulo || !externo) return null;
    return {
        portal: "REMOTIVE", externo, titulo, enlace, empresa: txt(o.company_name) || "Empresa confidencial", empresaPortal: null, empresaPais: null, empresaWeb: null,
        ubicaciones: txt(o.candidate_required_location, 200).split(/,\s*/).filter(Boolean).slice(0, 8), modalidad: "REMOTE",
        texto: htmlATexto(String(o.description ?? "")).slice(0, 24_000), sueldo: leerSueldo(txt(o.salary, 120), true), postulantes: null, publicada: fecha(o.publication_date),
    };
}

function deRemoteOk(x: unknown): OfertaWeb | null {
    const o = obj(x), enlace = enlaceDe(o.url, "remoteok.com"), titulo = txt(o.position), externo = txt(o.id, 60);
    if (!enlace || !titulo || !externo) return null;
    return {
        portal: "REMOTEOK", externo, titulo, enlace, empresa: txt(o.company) || "Empresa confidencial", empresaPortal: null, empresaPais: null, empresaWeb: null,
        ubicaciones: txt(o.location, 200).split(/[,;]\s*/).filter(Boolean).slice(0, 8), modalidad: "REMOTE",
        texto: htmlATexto(String(o.description ?? "")).slice(0, 24_000), sueldo: sueldo(o.salary_min, o.salary_max, "USD", "ANIO"), postulantes: null, publicada: fecha(o.date),
    };
}

function deJobicy(x: unknown): OfertaWeb | null {
    const o = obj(x), enlace = enlaceDe(o.url, "jobicy.com"), titulo = txt(o.jobTitle), externo = txt(o.id, 60);
    if (!enlace || !titulo || !externo) return null;
    const periodo = ({ yearly: "ANIO", monthly: "MES", hourly: "HORA" } as Record<string, Periodo>)[String(o.salaryPeriod)] ?? "ANIO";
    return {
        portal: "JOBICY", externo, titulo, enlace, empresa: txt(o.companyName) || "Empresa confidencial", empresaPortal: null, empresaPais: null, empresaWeb: null,
        ubicaciones: txt(o.jobGeo, 200).split(/,\s*/).filter(Boolean).slice(0, 8), modalidad: "REMOTE",
        texto: htmlATexto(String(o.jobDescription ?? "")).slice(0, 24_000),
        sueldo: sueldo(o.salaryMin ?? o.annualSalaryMin, o.salaryMax ?? o.annualSalaryMax, o.salaryCurrency, periodo), postulantes: null, publicada: fecha(o.pubDate),
    };
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
/** «24 de  Diciembre de 2026» a fecha ISO, al mediodía para que no cambie de día con la zona horaria. */
function fechaEscrita(t: string): string | null {
    const m = /(\d{1,2})\s+de\s+([a-zé]+)\s+(?:de\s+)?(\d{4})/i.exec(t), mes = m ? MESES.indexOf(m[2]!.toLowerCase()) : -1;
    return m && mes >= 0 ? fecha(`${m[3]}-${String(mes + 1).padStart(2, "0")}-${m[1]!.padStart(2, "0")}T15:00:00Z`) : null;
}
/** Un aviso de la página de resultados de Chiletrabajos. Lo que no calce con la forma esperada se descarta. */
function deChiletrabajos(x: unknown): OfertaWeb | null {
    const h = String(x).slice(0, MAX_TARJETA), enlace = enlaceDe(/<a href="(https:\/\/www\.chiletrabajos\.cl\/trabajo\/[a-z0-9-]{3,200})"/.exec(h)?.[1], "chiletrabajos.cl"), externo = /-(\d{4,12})$/.exec(enlace ?? "")?.[1];
    const titulo = txt(/<h2[^>]*>([\s\S]{0,600}?)<\/h2>/.exec(h)?.[1]), metas = [...h.matchAll(/<h3 class="meta">([\s\S]{0,900}?)<\/h3>/g)].slice(0, 3).map((m) => m[1]!);
    if (!enlace || !externo || !titulo || !metas[0]) return null;
    const lugar = txt(/<a [^>]*>([\s\S]{0,200}?)<\/a>/.exec(metas[0])?.[1], 60), empresa = txt(metas[0].replace(/<a [\s\S]*?<\/a>/g, "")).replace(/[\s,]+$/, "");
    const resumen = txt(/<p class="description"[^>]*>([\s\S]{0,3000}?)<a /.exec(h)?.[1], 1500), t = `${titulo} ${resumen}`;
    return {
        portal: "CHILETRABAJOS", externo, titulo: titulo.replace(/\s*(?:…|\.{3})$/, "…"), enlace, empresa: empresa || "Empresa confidencial", empresaPortal: null, empresaPais: "CL", empresaWeb: null,
        ubicaciones: [lugar, "Chile"].filter(Boolean), modalidad: /h[ií]brid/i.test(t) ? "HYBRID" : /remot|teletrabajo/i.test(t) ? "REMOTE" : "UNSPECIFIED",
        texto: resumen, sueldo: leerSueldo(resumen), postulantes: null, publicada: fechaEscrita(txt(metas[1])), resumida: true,
    };
}
const etiqueta = (x: string, n: string) => { const m = new RegExp(`<${n}>([\\s\\S]*?)</${n}>`).exec(x)?.[1] ?? ""; return m.replace(/^<!\[CDATA\[|\]\]>$/g, ""); };
const ENTIDAD: Record<string, string> = { lt: "<", gt: ">", quot: '"', apos: "'", "#39": "'", amp: "&" };
/** El HTML de un RSS viene escrito con entidades: se abre una sola vez y después pasa a texto como cualquier otro. */
const abrir = (t: string) => t.replace(/&(lt|gt|quot|apos|#39|amp);/g, (_, e: string) => ENTIDAD[e]!);
function deWeWorkRemotely(x: unknown): OfertaWeb | null {
    const h = String(x).slice(0, MAX_TARJETA), enlace = enlaceDe(abrir(etiqueta(h, "link")).split("?")[0]!.trim(), "weworkremotely.com"), completo = txt(abrir(etiqueta(h, "title"))), corte = completo.indexOf(": ");
    if (!enlace || corte < 1) return null;
    return {
        portal: "WEWORKREMOTELY", externo: enlace.split("/").pop()!.slice(0, 180), titulo: completo.slice(corte + 2), enlace, empresa: completo.slice(0, corte), empresaPortal: null, empresaPais: null, empresaWeb: null,
        ubicaciones: txt(abrir(etiqueta(h, "region")), 200).split(/,\s*/).filter(Boolean).slice(0, 8), modalidad: "REMOTE",
        texto: htmlATexto(abrir(etiqueta(h, "description"))).slice(0, 24_000), sueldo: null, postulantes: null, publicada: fecha(etiqueta(h, "pubDate")),
    };
}
function deWorkingNomads(x: unknown): OfertaWeb | null {
    const o = obj(x), enlace = enlaceDe(o.url, "workingnomads.com"), titulo = txt(o.title), externo = /\/(\d{3,12})\/?$/.exec(enlace ?? "")?.[1];
    if (!enlace || !titulo || !externo) return null;
    return {
        portal: "WORKINGNOMADS", externo, titulo, enlace, empresa: txt(o.company_name) || "Empresa confidencial", empresaPortal: null, empresaPais: null, empresaWeb: null,
        ubicaciones: txt(o.location, 200).split(/,\s*/).filter(Boolean).slice(0, 8), modalidad: "REMOTE",
        texto: [htmlATexto(String(o.description ?? "")), txt(o.tags, 300)].filter(Boolean).join("\n").slice(0, 24_000), sueldo: null, postulantes: null, publicada: fecha(o.pub_date),
    };
}

const LECTOR: Record<Portal, (x: unknown) => OfertaWeb | null> = { CHILETRABAJOS: deChiletrabajos, WEWORKREMOTELY: deWeWorkRemotely, WORKINGNOMADS: deWorkingNomads, GETONBOARD: deGetOnBoard, HIMALAYAS: deHimalayas, REMOTIVE: deRemotive, REMOTEOK: deRemoteOk, JOBICY: deJobicy };
export function leerPortal(portal: Portal, respuesta: unknown, maximo = 50): OfertaWeb[] {
    const d = portal === "CHILETRABAJOS" ? String(respuesta).split('<div class="job-item').slice(1) : portal === "WEWORKREMOTELY" ? String(respuesta).split("<item>").slice(1) : portal === "REMOTEOK" || portal === "WORKINGNOMADS" ? respuesta : portal === "GETONBOARD" ? obj(respuesta).data : obj(respuesta).jobs;
    return lista(d).slice(0, 400).map((x) => { try { return LECTOR[portal](x); } catch { return null; } }).filter((x) => x !== null).slice(0, maximo);
}

/** Los que contestan una página o un RSS; el resto contesta JSON. */
export const EN_TEXTO: Partial<Record<Portal, string>> = { CHILETRABAJOS: "text/html", WEWORKREMOTELY: "application/rss+xml" };

/** Dirección de búsqueda de cada portal. Solo se manda la palabra buscada, nada del CV ni del usuario. */
export function direccion(portal: Portal, q: string): string {
    const e = encodeURIComponent(q);
    switch (portal) {
        case "GETONBOARD": return `https://www.getonbrd.com/api/v0/search/jobs?query=${e}&per_page=50&expand=%5B%22company%22%5D`;
        case "HIMALAYAS": return `https://himalayas.app/jobs/api/search?q=${e}&country=CL&limit=20`;
        case "REMOTIVE": return `https://remotive.com/api/remote-jobs?search=${e}&limit=30`;
        case "REMOTEOK": return `https://remoteok.com/api?tag=${encodeURIComponent(plano(q).split(" ")[0]!.replace(/\.js$/, ""))}`;
        case "CHILETRABAJOS": return `https://www.chiletrabajos.cl/encuentra-un-empleo?2=${e}`;
        // Estos dos no buscan: entregan lo último y se filtra aquí.
        case "WEWORKREMOTELY": return "https://weworkremotely.com/remote-jobs.rss";
        case "WORKINGNOMADS": return "https://www.workingnomads.com/api/exposed_jobs/";
        case "JOBICY": return `https://jobicy.com/api/v2/remote-jobs?count=30&geo=latam&tag=${e}`;
    }
}

/** Nombre de empresa para agrupar: «Falabella S.A.» y «falabella» son la misma. */
export function claveEmpresa(nombre: string): string {
    return plano(nombre).replace(/[.,]/g, "").replace(/\b(?:spa|sa|ltda|limitada|inc|llc|ltd|gmbh|corp|corporation|srl|eirl|chile)\b/g, " ").replace(/[^a-z0-9]+/g, " ").trim().slice(0, 120) || plano(nombre).slice(0, 120);
}

const GENERICAS = new Set("de del la el en para con y o a the of and for with desarrollador desarrolladora desarrollo developer development dev programador programadora programmer ingeniero ingeniera engineer engineering analista analyst especialista specialist encargado encargada jefe jefa lead senior semi junior ssr sr jr trainee practica practicante remoto remota remote software".split(" "));
const junto = (t: string) => plano(t).replace(/[^a-z0-9+#]/g, "");
/** ¿La oferta trata de lo que se buscó? 2 si lo dice el título, 1 si solo lo nombra el texto, 0 si no aparece. «full stack», «full-stack» y «fullstack» son lo mismo. */
export function relevancia(q: string, o: Pick<OfertaWeb, "titulo" | "texto">): 0 | 1 | 2 {
    const palabras = plano(q).split(/[^a-z0-9+#.]+/).filter(Boolean), propias = palabras.filter((w) => !GENERICAS.has(w));
    const titulo = junto(o.titulo), frase = junto((propias.length ? propias : palabras).join(" "));
    if (!frase) return 2;
    if (titulo.includes(frase) || (propias.length > 1 && propias.every((w) => titulo.includes(junto(w))))) return 2;
    // Con una palabra genérica sola («ingeniero») el texto calzaría con todo: solo vale el título.
    if (!propias.length) return 0;
    // En el texto se busca con límites de palabra: «go» no puede salir de «Google».
    const re = new RegExp(`(?<![a-z0-9])${propias.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("[ -]?")}(?![a-z0-9+#])`);
    return re.test(plano(o.texto)) ? 1 : 0;
}
