/** Busca y trae las dos fotos de un punto. Solo habla con el buscador de Earth Search y con el almacén de Sentinel-2 en AWS. */
import { Agent } from "node:https";
import { pedirA, pedirBytes, pedirJson, type Pedir } from "@/modules/mapa/servidor/red";
import { espesor, LADO_AIRE } from "./aire";
import { cieloDe, direccion, elige, escenasDe, pares, SERVIDOR, sirve, ventanaDe, type Cielo, type Escena, type Par, type Que } from "./par";
import { blanco, nubeBlanca } from "./revisa";
import type { Esquina, Otra } from "./paquete";
import { AIRE, CABECERA, CLASES, COLOR, ErrorFoto, hojaDe, recorta, type Forma, type Tramo, type Ventana } from "./tiff";

const BUSCADOR = "earth-search.aws.element84.com";
/** Cada foto que se mira son varios pedidos chicos a otro continente. Las conexiones quedan abiertas unos segundos: volver a abrirlas costaba más que pedir. */
export const CONEXIONES = new Agent({ keepAlive: true, maxSockets: 32, maxFreeSockets: 32, timeout: 15_000 });
export const pedirFotos = pedirA(new Set([BUSCADOR, SERVIDOR]), CONEXIONES);

export interface Foto { escena: Escena; cielo: Cielo; pixeles: Uint8Array }
/** «sin-fotos»: el satélite no pasa por ahí. «nubes»: ninguna combinación está despejada. «blanco»: la sal o la nieve encandilan la cámara. */
export type Dos = { antes: Foto; despues: Foto; donde: Esquina } | "sin-fotos" | "nubes" | "blanco";

/** El mismo pedido, con un tope de tiempo y de octetos para todo lo que haga falta por un punto. */
function conTope(p: Pedir): Pedir {
    const fin = Date.now() + PLAZO; let quedan = MAX_BYTES;
    return async (url, o) => {
        const plazo = Math.min(12_000, fin - Date.now()); quedan -= o.tramo ? o.tramo[1] - o.tramo[0] + 1 : 0;
        if (plazo < 200 || quedan < 0) throw new ErrorFoto("se acabó el plazo o el tope"); return p(url, { ...o, plazo });
    };
}

async function busca(p: Pedir, lat: number, lon: number, de: number, a: number): Promise<Escena[]> {
    const json = {
        collections: ["sentinel-2-l2a"], intersects: { type: "Point", coordinates: [lon, lat] }, datetime: `${new Date(de).toISOString()}/${new Date(a).toISOString()}`, limit: 150,
        sortby: [{ field: "properties.eo:cloud_cover", direction: "asc" }], fields: { include: ["id", "properties.datetime", "properties.eo:cloud_cover", "properties.view:sun_elevation"], exclude: ["links", "geometry", "bbox", "assets"] },
    };
    return escenasDe(await pedirJson(p, `https://${BUSCADOR}/v1/search`, { maxBytes: 300_000, json, seguido: true }), lon);
}

/** Una milésima de la foto en manchas blancas que las demás no tienen: es una nube que la clasificación no vio. */
const BLANCA = 0.001;
/** Cuántos pares se bajan a todo color, a lo más; cuánto puede demorar todo y cuánto se puede bajar por una persona. */
const INTENTOS = 3, PLAZO = 25_000, MAX_BYTES = 36_000_000;

/** El día de una foto, en ese lugar: AAAA-MM-DD. */
export const fechaDe = (e: Escena): string => new Date(e.dia * 86_400_000).toISOString().slice(0, 10);

export async function dosFotos(lat: number, lon: number, pide: Pedir = pedirFotos, ahora = Date.now(), otra: Otra | null = null): Promise<Dos> {
    // Más al norte y más al sur el satélite no pasa, y las cuentas de las coordenadas no sirven.
    if (Math.abs(lat) > 84) return "sin-fotos";
    const p = conTope(pide);
    const [todasViejas, todasNuevas] = await Promise.all([busca(p, lat, lon, Date.UTC(2016, 10, 1), Date.UTC(2020, 0, 1)), busca(p, lat, lon, ahora - 3 * 365.25 * 86_400_000, ahora)]);
    const quita = (l: Escena[], cual: Otra["cual"]) => (otra?.cual === cual ? l.filter((e) => !otra.sin.includes(fechaDe(e))) : l), viejas = quita(todasViejas, "antes"), nuevas = quita(todasNuevas, "despues");
    // Al pedir otra fecha para una, la segunda se conserva si se puede.
    const seQueda = (e: Escena) => !otra || (otra.cual === "antes" ? viejas : nuevas).includes(e) || fechaDe(e) === otra.queda;
    const donde = (e: Escena) => ventanaDe(e, lat, lon), unaDe = new Map([...viejas, ...nuevas].map((e) => [e.cuadro, e]));
    let lista = pares(viejas, nuevas, (c) => donde(unaDe.get(c)!)?.corrida ?? null, seQueda); if (!lista.length) return viejas.length && nuevas.length ? "nubes" : "sin-fotos";
    const tramo: Tramo = (url, desde, n) => pedirBytes(p, url, { maxBytes: n, tramo: [desde, desde + n - 1], seguido: true });
    const cabecera = (e: Escena, que: Que) => tramo(direccion(e.id, que)!, 0, CABECERA), lee = async (e: Escena, que: Que, f: Forma, w: Ventana, c = cabecera(e, que)) => recorta(tramo, direccion(e.id, que)!, hojaDe(await c, f), w);
    let fallas = 0; const visto = new Map<string, { e: Escena; v: Cielo | null }>();
    const mira = async (e: Escena) => {
        // Las cabeceras pesan 2 KB: se piden las tres juntas, para no esperar otra vuelta si la foto está despejada.
        const w = donde(e)!, cab = (["AOT", "B01"] as const).map((q) => { const c = cabecera(e, q); c.catch(() => {}); return [q, c] as const; });
        try {
            const v = cieloDe(await lee(e, "SCL", CLASES, { x: w.x / 2, y: w.y / 2, lado: w.lado / 2 })); if (!sirve(v)) return v;
            const [polvo, azul] = await Promise.all(cab.map(async ([q, c]) => new Uint16Array((await lee(e, q, AIRE, { x: Math.round(w.x / 6), y: Math.round(w.y / 6), lado: LADO_AIRE }, c)).buffer))); return { ...v, polvo: espesor(polvo!), azul };
        } catch (e) { if (!/respuesta 40[34]/.test(String(e))) fallas++; return null; }
    };
    let mejor: Par | null = null;
    const bajadas = new Map<string, Uint8Array>(), nublada = (e: Escena) => nubeBlanca(bajadas.get(e.id)!, [...bajadas].filter(([id]) => id !== e.id).map(([, p]) => p));
    for (let i = 0; i < INTENTOS && !mejor; i++) {
        const par = await elige(lista, mira, visto); if (!par) break;
        const l = [par.antes, par.despues]; await Promise.all(l.map(async (e) => { if (!bajadas.has(e.id)) bajadas.set(e.id, await lee(e, "TCI", COLOR, donde(e)!)); }));
        if (l.some((e) => blanco(bajadas.get(e.id)!) > 0.6)) return "blanco";
        const [na, nd] = l.map(nublada); if (Math.max(na!, nd!) <= BLANCA) mejor = par;
        const fuera = na! > nd! ? l[0] : l[1]; lista = lista.filter((q) => q.antes !== fuera && q.despues !== fuera);
    }
    // Si buena parte de las fotos no se pudo mirar, no se sabe si había un par: eso es una falla, no una respuesta.
    if (!mejor && fallas * 4 > visto.size) throw new ErrorFoto("no se pudieron mirar las fotos");
    const foto = (e: Escena): Foto => ({ escena: e, cielo: visto.get(e.id)!.v!, pixeles: bajadas.get(e.id)! });
    if (!mejor) return "nubes";
    const w = donde(mejor.antes)!; return { antes: foto(mejor.antes), despues: foto(mejor.despues), donde: { huso: mejor.antes.huso, x: w.este, y: w.norte } };
}
