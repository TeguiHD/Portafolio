/** Las filas de «Todo el mundo»: el mismo esqueleto que las de Chile, con lo que entregan /api/mapa/planeta y su pronóstico. */
import type { Minuto } from "../../tipos";
import { SIN_CORTES, type CorteMundo } from "../../cortes/tipos-mundo";
import { DE_TIEMPO, type DeTiempo, type Extremo } from "../../planeta/tiempo-capas";
import type { Estado, Grave, Magnitud, Planeta, SismoMundo, TiempoPlaneta } from "../../planeta/tipos";
import type { Zona } from "../../planeta/paquete";
import { perezoso } from "../arranque";
import { BAJANDO, cuando, cuandoSera, deAhora, grados, mayuscula, num, uno } from "../filas";
import { lee, type Campo } from "../malla";
import { RECIENTE } from "../pinturas";
import type { Marca } from "../marcas";

export const DEL_MUNDO = ["graves", "sismos", "cortes", "fuego", ...DE_TIEMPO] as const;
export type VerMundo = (typeof DEL_MUNDO)[number];
export const NOMBRES_MUNDO: Record<VerMundo, string> = { graves: "Lo más grave", sismos: "Sismos", fuego: "Fuego", cortes: "Caminos", temperatura: "Temperatura", viento: "Viento", lluvia: "Lluvia" };
export const esDeTiempo = (v: VerMundo | null): v is DeTiempo => (DE_TIEMPO as readonly (string | null)[]).includes(v);

/** Una línea de la lista, y lo que se dice de ella al elegirla. */
export interface Item {
    id: string; la: number; lo: number;
    /** El renglón, lo de abajo en chico y lo de la derecha. */
    n: string; chico: string; dice: string;
    tono: string;
    titulo: string; detalle: string; enlace: { n: string; url: string } | null;
    /** Hasta dónde acercarse para verlo entero. */
    zoom: number;
}
export interface FilaMundo {
    id: VerMundo;
    /** Null: no hay dato. Nunca se escribe como cero. */
    cifra: string | null; unidad: string; nota: string;
    /** Lo que acompaña a la cifra en el filtro. */
    corta: string; items: Item[];
    /** Qué se cuenta y cuántos hay; vacío sin dato. */
    regla: string; cuantos: string;
    /** Lo que hay que advertir de la fuente. */
    aviso: string;
    /** Lo que toca a Chile, antes de la lista. */
    deChile?: string[];
    /** Lo que se contó y no está en la lista: va al final. */
    fuera?: string;
    origen: { n: string; url: string }; hasta: Minuto | null;
    /** Es un pronóstico: `hasta` dice cuándo se calculó, no de cuándo es. */
    calculado?: boolean;
}

const ORIGEN = { graves: { n: "GDACS", url: "https://www.gdacs.org/" }, sismos: { n: "USGS", url: "https://earthquake.usgs.gov/earthquakes/map/" }, fuego: { n: "NASA FIRMS", url: "https://firms.modaps.eosdis.nasa.gov/map/" }, cortes: { n: "Autoridades viales de cada país", url: "" } } as const;
/** Lo que el servidor no alcanzó a decir porque no contestó. */
const SIN_RESPUESTA = "No se pudo bajar. Se vuelve a pedir solo.";
const DIA_MES = perezoso(() => new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", timeZone: "America/Santiago" }));
/** Pasada una semana, «el jueves» ya no se sabe cuál es. */
const fecha = (m: Minuto, ahora: Minuto) => (ahora - m < 6 * 1440 ? cuando(m, ahora) : `el ${DIA_MES().format(m * 6e4)}`);
const frase = (...l: string[]) => l.filter(Boolean).map((x) => `${mayuscula(x)}.`).join(" ");

/** «6,1», o «6,1 o 6,5» si las fuentes difieren. */
const magnitud = (s: SismoMundo) => [...new Set([s.m, ...(s.otras ?? []).map((o) => o.m)].map(uno))].join(" o ");
const firmas = (l: readonly Magnitud[]) => l.map((x) => `${uno(x.m)} según ${x.s}`).join(", ");
const TONO = { 2: "naranja", 3: "roja" } as const;
const NIVEL = { 2: "Naranjo", 3: "Rojo" } as const;
/** Una sequía abarca países enteros; un sismo, unos kilómetros. */
const ZOOM: Record<Grave["tipo"], number> = { sequia: 4, ciclon: 5, inundacion: 6.5, incendio: 7, volcan: 7, sismo: 6.5 };

function deGrave(g: Grave, ahora: Minuto): Item {
    const hora = g.tipo === "sismo" ? fecha(g.desde, ahora) : g.tipo === "ciclon" ? `dato de ${fecha(g.hasta, ahora).replace(/^a /, "")}` : `desde ${fecha(g.desde, ahora)}`;
    const de = g.enlace?.startsWith("https://www.gdacs.org/") ? "GDACS" : g.enlace?.startsWith("https://eonet.gsfc.nasa.gov/") ? "NASA EONET" : null;
    return { id: g.id, la: g.la, lo: g.lo, n: g.titulo, chico: `${mayuscula(g.d)}, ${hora}${g.nota ? `. ${g.nota}` : ""}`, dice: NIVEL[g.nivel], tono: TONO[g.nivel], titulo: g.titulo, detalle: frase(`${g.d}, ${hora}`, g.nota), enlace: de && { n: `Ver en ${de}`, url: g.enlace! }, zoom: ZOOM[g.tipo] };
}
function deSismo(s: SismoMundo, ahora: Minuto): Item {
    const hondo = s.k === null ? "" : `a ${num(s.k)} km de profundidad`;
    const quien = s.otras ? firmas([{ m: s.m, s: s.s }, ...s.otras]) : "";
    return {
        id: s.id, la: s.la, lo: s.lo, n: mayuscula(s.d), chico: [mayuscula(fecha(s.t, ahora)), hondo].filter(Boolean).join(", ") + (quien ? `. ${quien}` : ""), dice: magnitud(s), tono: "sismo",
        titulo: `Magnitud ${magnitud(s)}`, detalle: frase(`${s.d}, ${fecha(s.t, ahora)}`, hondo, quien || `según ${s.s}`),
        // El identificador viene de afuera: solo entra en la dirección si tiene la forma de los del USGS.
        enlace: /^[a-z]{2}[a-z0-9]{4,20}$/.test(s.id) ? { n: "Ver en el USGS", url: `https://earthquake.usgs.gov/earthquakes/eventpage/${s.id}` } : null, zoom: 6.5,
    };
}
const deZona = (z: Zona, ahora: Minuto): Item => ({
    id: `${z.la},${z.lo}`, la: z.la, lo: z.lo, n: mayuscula(z.d), chico: `El más nuevo, ${fecha(z.u, ahora)}`, dice: num(z.n), tono: ahora - z.u > RECIENTE ? "brasa" : "fuego",
    titulo: `${num(z.n)} ${z.n === 1 ? "foco" : "focos"} de calor`, detalle: frase(`a menos de 100 km de este punto, ${z.d.replace(/^(a|cerca)/, "que queda $1")}`, `el más nuevo, ${fecha(z.u, ahora)}`), enlace: null, zoom: 8,
});

const PAIS = perezoso(() => new Intl.DisplayNames("es-CL", { type: "region" }));
const pais = (x: string) => (/^[a-z]{2}$/.test(x) ? PAIS().of(x.toUpperCase()) ?? "" : "");
const horaDe = (t: Minuto | null, ahora: Minuto) => (t === null ? "sin hora" : fecha(t, ahora));
const deCorte = (c: CorteMundo, ahora: Minuto): Item => ({
    id: c.id, la: c.la, lo: c.lo, n: `${c.lugar === "Lugar sin precisar" ? "" : `${c.lugar}, `}${pais(c.pais)}`, chico: `${c.titulo}. ${c.de}, ${horaDe(c.t, ahora)}`, dice: "", tono: c.e === "cerrado" ? "corte" : "medias",
    titulo: c.titulo, detalle: frase(c.lugar, `${c.de}, ${horaDe(c.t, ahora)}`, c.nota.replace(/\.$/, "")), enlace: c.enlace ? { n: "Leer el aviso", url: c.enlace } : null, zoom: 11,
});


/** `undefined` mientras llega; `null` si el servidor no contestó. */
export function filasDelMundo(p: Planeta | null | undefined, ahora: Minuto, tiempo?: TiempoPlaneta | null, /** Qué hora del pronóstico, contada desde la corrida. Sin ella, la de ahora. */ hora?: number): FilaMundo[] {
    // Una respuesta guardada antes de que existieran los cortes llega sin ellos: se dice que no hay dato y lo demás sigue.
    const arma = (id: Exclude<VerMundo, DeTiempo>, e: Estado | undefined, llena: () => Pick<FilaMundo, "cifra" | "unidad" | "nota" | "corta" | "items" | "regla" | "cuantos" | "deChile" | "fuera">): FilaMundo => {
        const base = { id, origen: ORIGEN[id] };
        if (!e || e.estado === "sin-dato") return { ...base, cifra: null, unidad: p === undefined ? BAJANDO : "Sin datos por ahora", nota: "", corta: "", items: [], regla: "", cuantos: "", aviso: e?.dice ?? (p === null ? SIN_RESPUESTA : p ? SIN_CORTES : ""), hasta: null };
        const f = llena();
        // Lo atrasado se dice en la fila, no solo al abrirla.
        return { ...base, ...f, nota: e.estado === "atrasada" && e.hasta !== null ? `Dato de ${fecha(e.hasta, ahora).replace(/^a /, "")}. ${f.nota}` : f.nota, aviso: e.dice, origen: { n: e.fuente || ORIGEN[id].n, url: id === "graves" && e.respaldo ? ORIGEN.sismos.url : ORIGEN[id].url }, hasta: e.hasta };
    };
    return [
        arma("graves", p?.graves, () => {
            const l = p!.graves.lista, rojos = l.filter((x) => x.nivel === 3).length, naranjos = l.length - rojos, items = l.map((g) => deGrave(g, ahora));
            return {
                cifra: num(rojos || naranjos), unidad: !l.length ? "en rojo o naranjo" : !rojos ? "en naranjo" : naranjos ? `en rojo y ${num(naranjos)} en naranjo` : "en rojo",
                nota: items[0] ? `${items[0].n}, ${l[0]!.d}` : "Ahora no hay nada en esos niveles", corta: rojos || !l.length ? "en rojo" : "en naranjo", items,
                regla: "En nivel naranjo o rojo", cuantos: !l.length ? "nada" : l.length === 1 ? "un hecho" : `${num(l.length)} hechos`,
            };
        }),
        arma("sismos", p?.sismos, () => {
            const l = p!.sismos.lista, items = l.map((s) => deSismo(s, ahora)), m = l[0];
            return {
                cifra: m ? magnitud(m) : "0", unidad: m ? "el mayor de 7 días" : "sismos de 4,5 o más en 7 días", nota: m ? `${mayuscula(m.d)}, ${fecha(m.t, ahora)}` : "",
                corta: m ? "el mayor" : "", items, regla: "De magnitud 4,5 o más en 7 días", cuantos: l.length === 1 ? "un sismo" : `${num(l.length)} sismos`,
            };
        }),
        arma("cortes", p?.cortes, () => {
            const x = p!.cortes, items = x.lista.map((c) => deCorte(c, ahora));
            return {
                cifra: num(x.cerrados), unidad: x.cerrados === 1 ? "camino cerrado" : "caminos cerrados", nota: `En ${x.paises.length} países que lo publican. De Chile no hay fuente`,
                corta: x.cerrados === 1 ? "cerrado" : "cerrados", items, regla: "Cerrados o con paso a medias", cuantos: items.length === 1 ? "un camino" : `${num(items.length)} caminos`,
                deChile: [
                    "De Chile no sabemos: todavía no hay una fuente que se pueda usar.",
                    ...x.aChile.map((c) => `${c.titulo}. ${c.lugar}, según Argentina, ${horaDe(c.t, ahora)}.`),
                ],
                fuera: x.obras ? `No se muestran ${num(x.obras)} obras y cierres programados${x.sinLugar ? `, ni ${num(x.sinLugar)} avisos que no dicen el punto` : ""}.` : "",
            };
        }),
        arma("fuego", p?.fuego, () => {
            const f = p!.fuego, items = f.zonas.map((z) => deZona(z, ahora)), horas = f.horas === 1 ? "una hora" : `${f.horas} horas`;
            return {
                cifra: num(f.total), unidad: "focos de calor", nota: f.zonas[0] ? `En ${horas}. Donde hay más, ${f.zonas[0].d}` : `En ${horas}`,
                corta: "focos", items, regla: `Donde hay más focos en ${horas}`, cuantos: items.length === 1 ? "una zona" : `${num(items.length)} zonas`,
            };
        }),
        ...delTiempo(tiempo, ahora, hora),
    ];
}

/** Sobre 10 mm el decimal no viene en la capa. */
const lluvia = (mm: number) => (mm < 10 ? uno(mm) : num(mm));
/** Las tres filas del pronóstico: dónde están los extremos entre las ciudades del mapa. */
function delTiempo(t: TiempoPlaneta | null | undefined, ahora: Minuto, elegida: number | undefined): FilaMundo[] {
    const x = t?.tiempo, origen = { n: "Pronóstico GFS de la NOAA", url: "https://www.nco.ncep.noaa.gov/pmb/products/gfs/" };
    return DE_TIEMPO.map((id): FilaMundo => {
        if (!x) return { id, origen, cifra: null, unidad: t === undefined ? BAJANDO : "Sin datos por ahora", nota: "", corta: "", items: [], regla: "", cuantos: "", aviso: t?.dice ?? (t === null ? SIN_RESPUESTA : ""), hasta: null };
        const hora = elegida ?? deAhora(x.horas, ahora, id);
        const dice = (v: number) => (id === "temperatura" ? grados(v) : id === "viento" ? `${num(Math.round(v))} km/h` : `${lluvia(v)} mm`);
        const de = (l: readonly Extremo[] | undefined, tono: string): Item[] => (l ?? []).map(([i, v]) => { const [n, la, lo] = x.lugares[i]!; return { id: `${id}${tono}${i}`, la, lo, n, chico: "", dice: dice(v), tono, titulo: n, detalle: "", enlace: null, zoom: 6 }; });
        const items = de(x.extremos[id][hora], id === "temperatura" ? "fuego" : id === "viento" ? "viento" : "agua"), frio = id === "temperatura" ? de(x.extremos.frio[hora], "frio") : [], a = items[0], b = frio[0];
        const f = { id, origen, hasta: t.hasta, calculado: true, aviso: t.dice, items: [...items, ...frio], corta: id === "temperatura" ? "" : id === "viento" ? "km/h" : "mm", regla: a ? `Pronóstico en ${num(x.ciudades)} ciudades` : "" };
        if (id === "temperatura") return { ...f, cifra: a ? a.dice : null, unidad: a ? `en ${a.n}` : "Sin datos por ahora", nota: b ? `Lo más frío, ${b.dice} en ${b.n}` : "", cuantos: "las cinco de más calor y las cinco de más frío" };
        if (id === "viento") return { ...f, cifra: a ? a.dice.replace(" km/h", "") : null, unidad: a ? `km/h en ${a.n}` : "Sin datos por ahora", nota: "Viento medio, sin contar las ráfagas", cuantos: "las cinco de más viento" };
        return a ? { ...f, cifra: a.dice.replace(" mm", ""), unidad: `mm en ${a.n}`, nota: "Lo que cae en 3 horas", cuantos: items.length === 1 ? "la de más lluvia" : "las de más lluvia" } : { ...f, cifra: "0", unidad: "ciudades con más de 1 mm en 3 horas", nota: "", cuantos: "" };
    });
}

const ROSA = ["del norte", "del noreste", "del este", "del sureste", "del sur", "del suroeste", "del oeste", "del noroeste"] as const;
/** Lo que se pronostica en un punto, con su hora. Sin hora, la de ahora. */
export function diceTiempo(k: DeTiempo, c: Campo, p: { la: number; lo: number }, hora: Minuto | null, ahora: Minuto): string {
    const a = lee(c, p.la, p.lo), b = k === "viento" ? lee(c, p.la, p.lo, 1) : 0;
    if (a === null || b === null) return "";
    const v = Math.hypot(a, b), que = k === "temperatura" ? grados(a) : v < 2 ? "Casi sin viento" : `Viento ${ROSA[Math.round(((Math.atan2(-a, -b) * 180) / Math.PI + 360) / 45) % 8]!}, ${num(v)} km/h`;
    const cual = hora === null ? "ahora" : cuandoSera(hora, ahora);
    if (k === "lluvia" && a >= 0.1) return `${lluvia(a)} mm de lluvia en ${hora === null ? "estas 3 horas" : `las 3 horas hasta ${cual}`}, según el pronóstico.`;
    return `${k === "lluvia" ? "Sin lluvia" : que} ${cual}, según el pronóstico.`;
}

/** El que está más cerca de un punto, si está a la mano. Sirve para el enlace que llega y para el dedo en el mapa. */
export function itemCerca<T extends { la: number; lo: number }>(l: readonly T[], distancia: (x: T) => number, tope: number): T | null {
    let mejor: T | null = null, d = tope;
    for (const x of l) { const k = distancia(x); if (k <= d) { d = k; mejor = x; } }
    return mejor;
}

/** «a 45 km de Tokio, Japón» queda en «Tokio». A más de 300 km el nombre de la ciudad engaña: queda solo la cifra, y la distancia se lee en la lista. */
const lugarCorto = (d: string) => Number(/^a ([\d.]+)(?:,\d+)? km /i.exec(d)?.[1]!.replaceAll(".", "") ?? 0) > 300 ? "" : d.replace(/^(a [\d.,]+ km (del?|al [a-zñ]+ de) |cerca de |en )/i, "").split(",")[0]!.trim();
/** Lo que se escribe junto a cada punto del mapa. Los caminos cortados solo se marcan: son cientos y su nombre no cabe. */
export function marcasDelMundo(f: FilaMundo | undefined): Marca[] {
    if (!f || f.id === "cortes") return [];
    return f.items.map((x, i): Marca => ({
        id: x.id, de: f.id, la: x.la, lo: x.lo, t: null, dice: x.dice, p: 1000 - i, tono: x.tono === "frio" ? "agua" : (x.tono as Marca["tono"]),
        n: f.id === "sismos" || f.id === "fuego" ? lugarCorto(x.n) : x.n.split(", ")[0]!, v: f.id === "graves" ? "" : f.id === "fuego" ? `${x.dice} focos` : x.dice, r: f.id === "graves" ? 12 : 8, ...(f.calculado && { hueca: true }),
    }));
}
