import type { Tarjeta } from "./calendario";

/** Los mazos viven en este navegador (IndexedDB «devnico-repaso»): nada sube al servidor. Por eso existe la copia en un archivo. */
export interface Mazo { id: string; nombre: string; creado: number; /** Día de la prueba, si la hay (aaaa-mm-dd). */ prueba?: string }
type Almacen = "mazos" | "tarjetas";

let abierta: Promise<IDBDatabase> | null = null;
function base(): Promise<IDBDatabase> {
    abierta ??= new Promise<IDBDatabase>((ok, mal) => {
        const p = indexedDB.open("devnico-repaso", 1);
        p.onupgradeneeded = () => { p.result.createObjectStore("mazos", { keyPath: "id" }); p.result.createObjectStore("tarjetas", { keyPath: "id" }).createIndex("mazo", "mazo"); };
        p.onsuccess = () => { p.result.onversionchange = () => { p.result.close(); abierta = null; }; p.result.onclose = () => { abierta = null; }; ok(p.result); };
        p.onerror = () => mal(p.error ?? new Error("sin base")); p.onblocked = () => mal(new Error("bloqueada"));
    }).catch((e) => { abierta = null; throw e; });
    return abierta;
}
/** La promesa termina cuando todo quedó escrito, no solo pedido. */
async function con<T>(modo: IDBTransactionMode, f: (t: IDBTransaction) => IDBRequest<T> | void): Promise<T> {
    const d = await base();
    return new Promise<T>((ok, mal) => { const t = d.transaction(["mazos", "tarjetas"] satisfies Almacen[], modo), p = f(t); t.oncomplete = () => ok(p ? p.result : (undefined as T)); t.onabort = t.onerror = () => mal(t.error ?? new Error("no se pudo guardar")); });
}
export const mazos = () => con<Mazo[]>("readonly", (t) => t.objectStore("mazos").getAll() as IDBRequest<Mazo[]>);
export const tarjetas = () => con<Tarjeta[]>("readonly", (t) => t.objectStore("tarjetas").getAll() as IDBRequest<Tarjeta[]>);
export const guardar = (m: readonly Mazo[], l: readonly Tarjeta[]) => con("readwrite", (t) => { for (const x of m) t.objectStore("mazos").put(x); for (const x of l) t.objectStore("tarjetas").put(x); });
export const quitarTarjeta = (id: string) => con("readwrite", (t) => { t.objectStore("tarjetas").delete(id); });
export const quitarMazo = (id: string) => con("readwrite", (t) => {
    t.objectStore("mazos").delete(id);
    const c = t.objectStore("tarjetas").index("mazo").openCursor(IDBKeyRange.only(id)); c.onsuccess = () => { if (c.result) { c.result.delete(); c.result.continue(); } };
});
/** Pide que el navegador no borre esto cuando le falte espacio. Si dice que no, queda igual que antes. */
export const cuidar = () => { void navigator.storage?.persist?.().catch(() => undefined); };
