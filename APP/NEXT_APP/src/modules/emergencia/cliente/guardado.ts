import type { Indice, Plano } from "@/lib/evacuacion";
import { abreGz } from "@/lib/abrir-gz";
import { RUTA_SW } from "@/lib/sw";
import version from "../version.json";

/** De dónde salen los planos: de lo guardado en el equipo si está, y si no, de la red. Al pedir uno solo se sabe la comuna, nunca el punto. */
const RAIZ = "/ia/mapa/evacuacion/", V = `?v=${version.planos}`, CACHE = "emergencia", TODO = `${RAIZ}todo.json.gz${V}`;
type Todo = { indice: Indice; planos: Record<string, Plano> };
let abierto: Promise<Todo | null> | undefined;

/** Los dibujos que nombra la página. Llevan su versión en la dirección. */
export const dibujos = (de: ParentNode = document) => [...new Set([...de.querySelectorAll("img")].map((x) => x.getAttribute("src")!))];
const enCache = async (url: string): Promise<Response | undefined> => { try { return await caches.match(url); } catch { return undefined; } };
const abre = async (r: Response) => JSON.parse(new TextDecoder().decode(await abreGz(r))) as Todo;
const todo = () => (abierto ??= enCache(TODO).then((r) => (r ? abre(r) : null)).catch(() => null));
async function baja<T>(archivo: string): Promise<T> {
    const r = await fetch(`${RAIZ}${archivo}${V}`, { signal: AbortSignal.timeout(20_000) });
    if (!r.ok) throw new Error(`${archivo} respondió ${r.status}`);
    return (await r.json()) as T;
}
export const indice = async (): Promise<Indice> => (await todo())?.indice ?? baja("indice.json");
export const plano = async (c: string): Promise<Plano> => (await todo())?.planos[c] ?? baja(`${c}.json`);
export const estaGuardado = async (): Promise<boolean> => (await todo()) !== null;

/** Deja en el equipo esta página, su programa y todos los planos. Se comprueba leyéndolo de vuelta: decir «guardado» sin estarlo es lo peor que puede pasar aquí. */
export async function guarda(programa: string): Promise<void> {
    if (!("serviceWorker" in navigator) || !("caches" in window)) throw new Error("sin soporte");
    await navigator.serviceWorker.register(RUTA_SW); await navigator.serviceWorker.ready;
    const c = await caches.open(CACHE);
    await c.addAll([location.pathname, programa, TODO, ...dibujos()]);
    abierto = undefined;
    const x = await todo();
    if (!x || !Object.keys(x.planos).length || !(await c.match(location.pathname))) throw new Error("no quedó guardado");
    await navigator.storage?.persist?.().catch(() => false);
}
