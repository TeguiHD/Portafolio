import { createHash } from "node:crypto";
import { getCached, setCached } from "@/lib/redis";
import { crearCache, pedirJson } from "@/modules/pulse/lib/red";
import { armarFicha, armarIndice, leerGraves, leerKev, leerProductos, objetivoDe, ordenarGraves, type EuvdCruda, type Ficha, type Kev, type Producto, type ProductoCrudo, type Sugerencia } from "@/modules/pulse/lib/programa-abierto";
import { PROGRAMAS, armarRadar, type CicloVersion, type DatosRadar, type EntradaKev } from "@/modules/pulse/lib/programas";

/**
 * Los datos de «¿Te afecta?»: el catálogo de fallas en uso de CISA (dominio público) y los fines de soporte de endoflife.date.
 * Se leen dos veces al día y sirven para todos: qué programas marcó cada persona no sale de su navegador.
 */
const KEV = "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json";
const HORAS = 3_600_000, RESPALDO = "pulse:radar:v1";
const cache = crearCache<DatosRadar>("radar", 12 * HORAS, 14 * 24 * HORAS);

const hoyEnChile = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago" }).format(new Date());

async function leerCatalogo(): Promise<EntradaKev[]> {
    // El archivo entero (2 MB en diciembre de 2026): el buscador mira todos los años, no solo los últimos tres meses.
    const { vulnerabilities: lista } = await pedirJson<{ vulnerabilities?: EntradaKev[] }>(KEV, { plazo: 15_000, maxBytes: 6_000_000 });
    if (!Array.isArray(lista) || lista.length < 20) throw new Error("el catálogo de CISA vino vacío");
    return lista;
}
async function cargar(): Promise<DatosRadar> {
    const pendientes = [...new Set(PROGRAMAS.flatMap((p) => p.ciclos ?? []))], ciclos: Record<string, CicloVersion[]> = {};
    const lectores = Array.from({ length: 4 }, async () => {
        for (let c = pendientes.shift(); c; c = pendientes.shift()) {
            const lista = await pedirJson<CicloVersion[]>(`https://endoflife.date/api/${c}.json`, { plazo: 8000 }).catch(() => null);
            if (Array.isArray(lista)) ciclos[c] = lista;
        }
    });
    const [kev] = await Promise.all([leerCatalogo(), ...lectores]);
    return armarRadar(kev, ciclos, hoyEnChile());
}

export async function getRadarCached(): Promise<DatosRadar> {
    if (!cache.verGuardado()) {
        const previa = await getCached<DatosRadar>(RESPALDO).catch(() => null);
        if (previa?.fallas?.length) cache.sembrar(previa);
    }
    const { valor, cacheado } = await cache.leer(cargar);
    if (!cacheado) void setCached(RESPALDO, valor, 14 * 86_400).catch(() => undefined);
    return valor;
}

/**
 * El buscador de cualquier programa. Se pregunta solo a tres direcciones fijas: lo que alguien escribe viaja como texto de
 * búsqueda y nunca decide a dónde se conecta el servidor. Lo que se busca no se guarda junto a quién lo buscó.
 */
const PRODUCTOS = "https://endoflife.date/api/v1/products/full", EUVD = "https://euvdservices.enisa.europa.eu/api/search";
interface Base { kev: Kev[]; productos: Producto[]; indice: Sugerencia[] }
const base = crearCache<Base>("radar-base", 12 * HORAS, 14 * 24 * HORAS);
const leerBase = async (): Promise<Base> => (await base.leer(async () => {
    const [kev, productos] = await Promise.all([leerCatalogo().then(leerKev), pedirJson<{ result?: ProductoCrudo[] }>(PRODUCTOS, { plazo: 15_000, maxBytes: 9_000_000 }).then((d) => leerProductos(d.result ?? []))]);
    if (productos.length < 100) throw new Error("la lista de endoflife.date vino incompleta");
    return { kev, productos, indice: armarIndice(kev, productos) };
})).valor;

export const getIndicePrograma = async (): Promise<Sugerencia[]> => (await leerBase()).indice;

/** La ficha de un programa: de la memoria de Redis si se armó hace menos de 12 horas. `null` si la clave no existe o el texto no sirve. */
export async function getFichaPrograma(que: { id?: string | null; q?: string | null }, puedePreguntar: () => Promise<boolean>): Promise<Ficha | null | "espera"> {
    const { kev, productos } = await leerBase(), o = objetivoDe(que, kev, productos), hoy = hoyEnChile();
    if (!o) return null;
    const guardada = `pulse:radar:ficha:v1:${hoy}:${createHash("sha256").update(o.clave).digest("hex").slice(0, 32)}`, previa = await getCached<Ficha>(guardada).catch(() => null);
    if (previa?.clave === o.clave) return { ...previa, nombre: o.nombre };
    if (!(await puedePreguntar())) return "espera";
    const desde = new Date(Date.parse(`${hoy}T00:00:00Z`) - 365 * 86_400_000).toISOString().slice(0, 10), enUso = new Set(kev.map((k) => k.cve));
    const buscar = async (campos: Record<string, string>) => leerGraves(await pedirJson<EuvdCruda>(`${EUVD}?${new URLSearchParams({ ...campos, fromScore: "7", toScore: "10", fromDate: desde, size: "100", page: "0" })}`, { plazo: 9000, maxBytes: 3_000_000 }), o, enUso);
    // Con la marca se encuentran los productos que no llevan el nombre de la empresa (TeamViewer publica los suyos como «Host»).
    const respuestas = await Promise.allSettled(o.marca ? [buscar({ vendor: o.marca, product: o.producto ?? o.nombre }), buscar({ product: o.nombre })] : [buscar({ product: o.buscar }), buscar({ vendor: o.buscar })]);
    const bien = respuestas.flatMap((r) => (r.status === "fulfilled" ? [r.value] : [])), vistas = new Set<string>();
    const graves = bien.length ? ordenarGraves(bien.flat().filter((g) => !vistas.has(g.cve) && vistas.add(g.cve))) : null;
    const ficha = armarFicha(o, kev, graves, hoy);
    if (bien.length === respuestas.length) void setCached(guardada, ficha, 12 * 3600).catch(() => undefined);
    return ficha;
}
