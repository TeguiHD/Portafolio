/** Las filas de un país: las mismas del mundo, y el tiempo medido en sus aeropuertos en vez del pronóstico. */
import type { EstacionPais, Estado, PaisAhora } from "../../planeta/tipos";
import type { Minuto } from "../../tipos";
import { cambio, delTiempo } from "../comparado";
import { BAJANDO, conEdad, cuandoSera, deCuando, desde, grados, hace, mayuscula, num } from "../filas";
import { lee, type Campo } from "../malla";
import type { Lecturas } from "../../ambiente/resumen";
import { DE_AMBIENTE, filaDeAmbiente } from "./ambiente";
import { deCorte, deGrave, deSismo, deZona, edadDe, fecha, lluvia, magnitud, SIN_RESPUESTA, type FilaMundo, type Item, type VerMundo } from "./filas";

type Suyas = Exclude<VerMundo, (typeof DE_AMBIENTE)[number] | "solar">;
const METAR = "https://aviationweather.gov/data/metar/", ORIGEN: Record<Suyas, FilaMundo["origen"]> = {
    graves: { n: "GDACS", url: "https://www.gdacs.org/" }, sismos: { n: "USGS y EMSC", url: "https://earthquake.usgs.gov/earthquakes/map/" }, fuego: { n: "NASA FIRMS", url: "https://firms.modaps.eosdis.nasa.gov/map/" }, cortes: { n: "Autoridades viales", url: "" },
    temperatura: { n: "Aeropuertos, por la NOAA", url: METAR }, viento: { n: "Aeropuertos, por la NOAA", url: METAR }, lluvia: { n: "Aeropuertos, por la NOAA", url: METAR },
};
const CAE = { lluvia: "llueve", nieve: "nieva", tormenta: "tormenta" } as const;
type DelTiempo = "temperatura" | "viento" | "lluvia";

/** Lo que mide un aeropuerto ahora. Null si esa lectura no lo trae. */
function mide(id: DelTiempo, x: EstacionPais): { v: number; dice: string } | null {
    if (id === "temperatura") return x.c === null ? null : { v: x.c, dice: grados(x.c) };
    if (id === "viento") return x.v === null ? null : { v: x.v, dice: `${num(x.v)} km/h` };
    return x.x === "" || x.x === "niebla" ? null : { v: 1, dice: CAE[x.x] };
}
function medida(id: DelTiempo, x: EstacionPais, ahora: Minuto): (Item & { v: number }) | null {
    const m = mide(id, x);
    if (!m) return null;
    const nota = id === "viento" ? [x.d === null || !x.v ? "" : `Viene ${desde(x.d + 180)}`, x.r ? `Ráfagas de ${num(x.r)} km/h` : ""].filter(Boolean).join(". ") : id === "lluvia" && x.c !== null ? `Con ${grados(x.c)}` : "";
    return { id: `m${x.k}`, la: x.la, lo: x.lo, n: x.n, chico: mayuscula(hace(x.t, ahora)), dice: m.dice, tono: id === "temperatura" ? "fuego" : id === "viento" ? "viento" : "agua", titulo: `${mayuscula(m.dice)} en ${x.n}`, donde: `Aeropuerto de ${x.n}`, t: x.t, nota, quien: "Aeropuerto, por la NOAA", enlace: `${METAR}?ids=${x.k}`, zoom: 8, corto: x.n, peso: x.p * 100 + (id === "viento" ? m.v : 0), v: m.v };
}
/** Lo que se espera en esos mismos lugares, para una hora que todavía no llega. */
function prevista(id: DelTiempo, x: EstacionPais, c: Campo, hora: Minuto, ahora: Minuto): (Item & { v: number }) | null {
    const a = lee(c, x.la, x.lo), b = id === "viento" ? lee(c, x.la, x.lo, 1) : 0;
    if (a === null || b === null || (id === "lluvia" && a < 0.2)) return null;
    const v = id === "viento" ? Math.hypot(a, b) : a, dice = id === "temperatura" ? grados(v) : id === "viento" ? `${num(Math.round(v))} km/h` : `${lluvia(v)} mm`;
    return { id: `p${x.k}`, la: x.la, lo: x.lo, n: x.n, chico: "", dice, tono: id === "temperatura" ? "fuego" : id === "viento" ? "viento" : "agua", titulo: `${dice} en ${x.n}`, donde: "", t: null, cuando: `${cuandoSera(hora, ahora)}, según el pronóstico`, nota: id === "lluvia" ? "Lo que cae en 3 horas" : "", quien: "Pronóstico GFS de la NOAA", enlace: "https://www.nco.ncep.noaa.gov/pmb/products/gfs/", zoom: 8, corto: x.n, peso: x.p * 100, hueca: true, v };
}

/** `undefined` mientras llega; `null` si el servidor no contestó. `viene`: el pronóstico de una hora que todavía no llega, para lo que se tiene abierto. */
export function filasDePais(p: PaisAhora | null | undefined, ahora: Minuto, viene: { id: DelTiempo; campo: Campo; hora: Minuto } | null = null, lecturas?: Lecturas | null): FilaMundo[] {
    const vacia = (id: Suyas, aviso: string): FilaMundo => ({ id, origen: ORIGEN[id], cifra: null, unidad: p === undefined ? BAJANDO : "Sin datos por ahora", nota: "", corta: "", items: [], regla: "", cuantos: "", aviso, hasta: null });
    const arma = (id: "fuego" | "sismos" | "cortes" | "graves", e: Estado | undefined, llena: () => Omit<FilaMundo, "id" | "origen" | "hasta" | "aviso">): FilaMundo => {
        if (!e || e.estado === "sin-dato") return vacia(id, e?.dice ?? (p === null ? SIN_RESPUESTA : ""));
        const f = llena();
        return { id, ...f, corta: id === "fuego" ? f.corta : edadDe(id, f.corta, e.hasta, ahora), nota: e.estado === "atrasada" && e.hasta !== null ? `Dato de ${deCuando(e.hasta, ahora)}. ${f.nota}` : f.nota, aviso: e.dice, origen: { ...ORIGEN[id], n: e.fuente || ORIGEN[id].n }, hasta: e.hasta };
    };
    /** «a 45 km de Rosario, Argentina»: mirando Argentina, el país sobra. En «en Brasil, Perú y 9 países más» no: cambiaría la cuenta. */
    const sin = (s: string) => (p && !/^en /i.test(s) ? s.replace(`, ${p.nombre}`, "") : s), aqui = (x: Item): Item => ({ ...x, n: sin(x.n), chico: sin(x.chico), donde: sin(x.donde) });
    const l = p?.medido.estaciones ?? [], hasta = p?.medido.fuente.visto ?? null;
    const tiempo = (id: DelTiempo): FilaMundo => {
        const futura = viene?.id === id ? viene : null, son = l.flatMap((x) => (futura ? prevista(id, x, futura.campo, futura.hora, ahora) : medida(id, x, ahora)) ?? []).sort((a, b) => b.v - a.v), alta = son[0], baja = son.at(-1), miden = futura ? l.length : l.filter((x) => id !== "viento" || x.v !== null).length;
        if (!p || !l.length) return vacia(id, p ? "Ningún aeropuerto informa ahora. El mapa muestra el pronóstico." : p === null ? SIN_RESPUESTA : "");
        const base = { id, origen: futura ? { n: "Pronóstico GFS de la NOAA", url: "https://www.nco.ncep.noaa.gov/pmb/products/gfs/" } : ORIGEN[id], hasta: futura ? null : hasta, aviso: "", items: son.map(({ v: _, ...x }) => x), regla: futura ? `Pronóstico para ${cuandoSera(futura.hora, ahora)}` : "Medido en", cuantos: futura ? "" : `${num(miden)} ${miden === 1 ? "aeropuerto" : "aeropuertos"}` };
        if (id === "lluvia") return { ...base, cifra: num(son.length), unidad: futura ? "ciudades con lluvia" : `de ${num(miden)} aeropuertos con lluvia o nieve`, nota: "", corta: futura ? "ciudades" : conEdad(son.length === 1 ? "lugar" : "lugares", hasta, ahora) };
        if (!alta || !baja) return vacia(id, "");
        const corta = (s: string) => (futura ? s : conEdad(s, alta.t, ahora));
        if (id === "temperatura") return { ...base, cifra: grados(alta.v), unidad: `en ${alta.n}`, nota: alta === baja ? "" : `Lo más bajo, ${grados(baja.v)} en ${baja.n}`, corta: corta("máx."), flecha: futura ? undefined : delTiempo(l, "c") };
        return { ...base, cifra: num(Math.round(alta.v)), unidad: `km/h en ${alta.n}`, nota: "", corta: corta("km/h máx."), flecha: futura ? undefined : delTiempo(l, "v") };
    };
    const filas = [
        arma("fuego", p?.fuego, () => {
            const f = p!.fuego;
            return { cifra: num(f.total), unidad: f.total === 1 ? "foco de calor en 24 horas" : "focos de calor en 24 horas", nota: f.zonas[0] ? `Donde hay más, ${sin(f.zonas[0].d)}` : "El satélite no vio fuego", corta: conEdad(f.total === 1 ? "foco" : "focos", f.zonas.length ? Math.max(...f.zonas.map((z) => z.u)) : f.hasta, ahora), items: f.zonas.map((z) => aqui(deZona(z, ahora))), regla: "Donde hay más", cuantos: "", flecha: cambio(f.total, f.ayer) };
        }),
        arma("sismos", p?.sismos, () => {
            const { dia, ayer, lista } = p!.sismos, m = lista[0];
            return { cifra: num(dia), unidad: `${dia === 1 ? "sismo" : "sismos"} en 24 horas`, nota: m ? `El mayor de la semana fue de ${magnitud(m)}, ${sin(m.d)}, ${fecha(m.t, ahora)}` : "Ninguno en la semana", corta: "en 24\u00a0h", items: lista.map((s) => aqui(deSismo(s, ahora))), regla: "En 7 días", cuantos: lista.length === 1 ? "un sismo" : `${num(lista.length)} sismos`, flecha: cambio(dia, ayer) };
        }),
        // Lo que ese país no publica no lleva una línea vacía: se nombra al final.
        ...(p && !p.cortes.mira ? [] : [arma("cortes", p?.cortes, () => {
            const x = p!.cortes, medias = x.lista.length - x.cerrados;
            return { cifra: num(x.cerrados), unidad: x.cerrados === 1 ? "camino cerrado" : "caminos cerrados", nota: medias > 0 ? `Y ${num(medias)} con paso a medias` : "", corta: x.cerrados === 1 ? "cerrado" : "cerrados", items: x.lista.map((c) => aqui(deCorte(c, ahora))), regla: "", cuantos: "", flecha: cambio(x.cerrados, x.ayer) };
        })]),
        arma("graves", p?.graves, () => {
            const g = p!.graves.lista, items = g.map((x) => aqui(deGrave(x, ahora)));
            return { cifra: num(g.length), unidad: g.length === 1 ? "hecho en naranjo o rojo" : "hechos en naranjo o rojo", nota: items[0] ? `${items[0].n}, ${items[0].donde}` : "Ahora no hay nada en esos niveles", corta: "", items, regla: "", cuantos: "" };
        }),
        tiempo("temperatura"), tiempo("viento"), tiempo("lluvia"),
        ...(p ? DE_AMBIENTE.flatMap((q) => filaDeAmbiente(q, p.ambiente?.[q], lecturas, p.iso, ahora) ?? []) : []),
    ];
    return filas;
}
/** Lo que no hay de ese país, en una frase. */
export function loQueFalta(p: PaisAhora): string {
    const l = [p.cortes.mira ? "" : "caminos cortados", p.ambiente?.aire ? "" : "aire", p.ambiente?.radiacion ? "" : "radiación", p.ambiente?.vertidos ? "" : "aguas servidas", "cortes de luz"].filter(Boolean);
    return `De ${p.nombre} todavía no tenemos ${l.join(", ")} ni ríos.`;
}
