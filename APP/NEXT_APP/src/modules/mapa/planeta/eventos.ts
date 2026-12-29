/**
 * Lo más relevante del planeta ahora: una lista corta de sismos, ciclones, inundaciones, volcanes, sequías e incendios. La arma GDACS (ONU y
 * Comisión Europea), que ya calcula cuánta gente quedó expuesta; si no contesta, la misma lista sale de las fuentes de origen: USGS y EONET.
 * El nivel es el de GDACS, automático: no reemplaza a la autoridad de cada país y eso va escrito al lado.
 */
import { aMinuto, deIso, enElMapa, enlace, km, lista, numero, objeto, pedirJson, redondea, texto, type Lectura, type Minuto, type Pedir } from "./comun";
import { MISMO, type Sismo } from "./sismos";

export type Tipo = "sismo" | "ciclon" | "inundacion" | "volcan" | "sequia" | "incendio";
export interface Evento {
    id: string; tipo: Tipo; /** 2 naranjo, 3 rojo. El verde no entra. */ nivel: 2 | 3; la: number; lo: number;
    /** Nombre propio, si tiene (ciclones, volcanes). */ nombre: string; /** Dos letras por país (ISO 3166). */ paises: string[];
    /** Magnitud del sismo o viento del ciclón en km/h, si la fuente lo trae. */ medida: number | null;
    desde: Minuto; hasta: Minuto; actualizado: Minuto; fuente: "gdacs" | "usgs" | "eonet"; enlace: string | null;
    /** El mismo hecho en otras fuentes: así no sale dos veces en el mapa. */ mismos: string[];
}
const TIPOS: Record<string, Tipo> = { EQ: "sismo", TC: "ciclon", FL: "inundacion", VO: "volcan", DR: "sequia", WF: "incendio" };
/** Días desde el último dato en que un evento sigue contando como actual. GDACS deja en su buscador los de meses atrás: sin esto, un ciclón de noviembre saldría hoy. */
const DURA: Record<Tipo, number> = { sismo: 7, ciclon: 3, inundacion: 7, volcan: 7, incendio: 7, sequia: 15 };
const DIA = 864e5, fecha = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** El nombre de un ciclón o de un volcán, sin la clase en inglés, el año ni el país: «MURASU-26» y «Typhoon Murasu» son Murasu. */
export const nombrePropio = (s: string): string => {
    const n = s.replace(/^(?:super |severe )?(?:eruption of |eruption |tropical (?:cyclone|storm|depression)|typhoon|hurricane|cyclonic storm|cyclone|volc\S*)\s+/i, "").replace(/\s+volcano\b.*$/i, "").replace(/,.*$/, "").replace(/-\d\d(?:\d\d)?$/, "").trim();
    return /^[\p{L}][\p{L}\p{N} .'-]{1,40}$/u.test(n) ? n.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (c) => c.toUpperCase()) : "";
};

/** Solo naranjos y rojos: 2 KB. Sin el filtro son cientos de verdes que no le cambian el día a nadie. */
export const urlGdacs = (ahora: number) => `https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?fromdate=${fecha(ahora - 60 * DIA)}&todate=${fecha(ahora + DIA)}&alertlevel=orange;red&pageSize=100&pageNumber=1`;
export function leerGdacs(bruto: unknown, ahora: number): Evento[] {
    const f = objeto(bruto).features; if (!Array.isArray(f)) throw new Error("GDACS: sin lista de eventos"); const s = new Map<string, Evento>(); let legibles = 0;
    for (const x of f) {
        const p = objeto(objeto(x).properties), g = lista(objeto(objeto(x).geometry).coordinates), tipo = TIPOS[String(p.eventtype)], lo = numero(g[0]), la = numero(g[1]), desde = deIso(p.fromdate), hasta = deIso(p.todate), n = numero(p.eventid); if (!tipo || !enElMapa(la, lo) || desde === null || hasta === null || n === null) continue; legibles++;
        // `alertlevel` es el mayor que ha tenido; `episodealertlevel`, el de ahora. Manda el del evento, que es el que GDACS publica.
        const nivel = p.alertlevel === "Red" ? 3 : p.alertlevel === "Orange" ? 2 : null; if (!nivel || p.istemporary === "true" || ahora - hasta > DURA[tipo] * DIA || desde > ahora + DIA) continue; const id = `gdacs-${texto(p.eventtype, 2)}${n}`, sev = objeto(p.severitydata), m = numero(sev.severity);
        s.set(id, { id, tipo, nivel, la: redondea(la, 3), lo: redondea(lo!, 3), nombre: tipo === "ciclon" || tipo === "volcan" ? nombrePropio(texto(p.eventname, 60) || texto(p.name, 60)) : "", paises: lista(p.affectedcountries).map((c) => texto(objeto(c).iso2, 2)).filter((c) => /^[A-Z]{2}$/.test(c)), medida: m === null || m <= 0 ? null : tipo === "sismo" && m < 10 ? m : tipo === "ciclon" && sev.severityunit === "km/h" && m < 500 ? Math.round(m) : null, desde: aMinuto(desde), hasta: aMinuto(hasta), actualizado: aMinuto(deIso(p.datemodified) ?? hasta), fuente: "gdacs", enlace: enlace(objeto(p.url).report), mismos: [] });
    }
    if (f.length && !legibles) throw new Error("GDACS: ningún evento legible"); return [...s.values()];
}

/** EONET sirve para ver ciclones y volcanes que GDACS aún no sube. Los incendios no: son cientos, casi todos de Estados Unidos y sin nivel. */
export const URL_EONET = "https://eonet.gsfc.nasa.gov/api/v3/events?status=open&days=20&category=severeStorms,volcanoes";
export interface Abierto { id: string; tipo: Tipo; nombre: string; la: number; lo: number; t: Minuto; nudos: number | null; enlace: string | null }
export function leerEonet(bruto: unknown): Abierto[] {
    const e = objeto(bruto).events; if (!Array.isArray(e)) throw new Error("EONET: sin lista de eventos"); const s: Abierto[] = [];
    for (const x of e.slice(0, 500)) {
        const o = objeto(x), c = texto(objeto(lista(o.categories)[0]).id, 30), tipo: Tipo | null = c === "severeStorms" ? "ciclon" : c === "volcanoes" ? "volcan" : null, g = objeto(lista(o.geometry).at(-1)), q = lista(g.coordinates), lo = numero(q[0]), la = numero(q[1]), t = deIso(g.date), id = texto(o.id, 40); if (!tipo || !id || t === null || !enElMapa(la, lo) || g.type !== "Point") continue;
        s.push({ id: `eonet-${id}`, tipo, nombre: texto(o.title, 80), la: redondea(la, 3), lo: redondea(lo!, 3), t: aMinuto(t), nudos: g.magnitudeUnit === "kts" ? numero(g.magnitudeValue) : null, enlace: enlace(o.link) });
    }
    if (e.length && !s.length) throw new Error("EONET: ningún evento legible"); return s;
}

/** El mismo hecho en dos fuentes. Un ciclón se mueve y cada una lo anota a otra hora: por eso su distancia es holgada. */
const cerca = (a: { la: number; lo: number }, b: { la: number; lo: number }, tope: number) => km(a.la, a.lo, b.la, b.lo) <= tope;
export function juntar(gdacs: readonly Evento[] | null, sismos: readonly Pick<Sismo, "id" | "t" | "la" | "lo" | "m" | "alerta">[], eonet: readonly Abierto[], ahora: number): Evento[] {
    const s = (gdacs ?? []).map((e) => ({ ...e, mismos: [...e.mismos] })), m = aMinuto(ahora);
    for (const q of sismos) {
        const ya = s.find((e) => e.tipo === "sismo" && Math.abs(e.desde - q.t) * 60 <= MISMO.segundos + 60 && cerca(e, q, MISMO.km)); if (ya) { ya.mismos.push(q.id); continue; }
        // Sin GDACS: la alerta por daños del USGS (PAGER), o 7 y más aunque todavía no la calcule.
        const nivel = q.alerta === "roja" ? 3 : q.alerta === "naranja" || q.m >= 7 ? 2 : null; if (!nivel || m - q.t > DURA.sismo * 1440) continue;
        s.push({ id: q.id, tipo: "sismo", nivel, la: q.la, lo: q.lo, nombre: "", paises: [], medida: q.m, desde: q.t, hasta: q.t, actualizado: q.t, fuente: "usgs", enlace: null, mismos: [] });
    }
    for (const o of eonet) {
        const ya = s.find((e) => e.tipo === o.tipo && cerca(e, o, o.tipo === "ciclon" ? 600 : 30) && Math.abs(e.hasta - o.t) < 3 * 1440); if (ya) { ya.mismos.push(o.id); continue; }
        // Con GDACS contestando, lo que él no pone en naranjo o rojo no entra. Sin él, un ciclón desde 64 nudos, que es fuerza de huracán.
        if (gdacs || o.tipo !== "ciclon" || (o.nudos ?? 0) < 64 || m - o.t > DURA.ciclon * 1440) continue;
        s.push({ id: o.id, tipo: "ciclon", nivel: 2, la: o.la, lo: o.lo, nombre: nombrePropio(o.nombre), paises: [], medida: o.nudos && Math.round(o.nudos * 1.852), desde: o.t, hasta: o.t, actualizado: o.t, fuente: "eonet", enlace: o.enlace, mismos: [] });
    }
    return s.sort((a, b) => b.nivel - a.nivel || Number(a.tipo === "sequia") - Number(b.tipo === "sequia") || b.hasta - a.hasta);
}
const coma = (x: number) => String(redondea(x, 1)).replace(".", ",");
/** El titular lo armamos nosotros con los datos: así queda en español y no depende de textos ajenos. */
export const titular = (e: Evento): string => e.tipo === "sismo" ? `Sismo${e.medida ? ` de magnitud ${coma(e.medida)}` : ""}` : e.tipo === "ciclon" ? `Ciclón${e.nombre ? ` ${e.nombre}` : ""}` : e.tipo === "volcan" ? `Volcán${e.nombre ? ` ${e.nombre}` : ""}` : { inundacion: "Inundación", sequia: "Sequía", incendio: "Incendio forestal" }[e.tipo];

export const pedirGdacs = (p: Pedir, ahora = Date.now) => async (): Promise<Lectura<Evento[]>> => { const t = ahora(); return { fuente: "gdacs", hasta: aMinuto(t), datos: leerGdacs(await pedirJson(p, urlGdacs(t), { maxBytes: 2_000_000, plazo: 15_000 }), t) }; };
export const pedirEonet = (p: Pedir, ahora = Date.now) => async (): Promise<Lectura<Abierto[]>> => ({ fuente: "eonet", hasta: aMinuto(ahora()), datos: leerEonet(await pedirJson(p, URL_EONET, { maxBytes: 4_000_000, plazo: 20_000 })) });
