import type { SlugIA } from "@/lib/ia";
import { vigente, type Ficha, type Pieza } from "./pieza";

/**
 * La base del navegador donde queda lo que la persona pide guardar (IndexedDB «devnico-ia»). Nada sube al servidor.
 *
 * - `fichas`: lo que se lista (título, texto, fecha, peso).
 * - `contenido`: el archivo y los datos de cada ficha, aparte, para que abrir la lista no cargue los archivos.
 * - `paso`: lo que un caso le deja a otro. El otro lo toma y lo borra; si nadie lo toma, caduca.
 */
const BASE = "devnico-ia", VERSION = 1;
interface Contenido { id: string; archivo?: Blob; datos?: unknown }
interface Paso { a: SlugIA; de: SlugIA; fecha: number; archivo?: Blob; nombre?: string; ficha?: string }

let abierta: Promise<IDBDatabase> | null = null;
function base(): Promise<IDBDatabase> {
    abierta ??= new Promise<IDBDatabase>((ok, mal) => {
        const p = indexedDB.open(BASE, VERSION);
        p.onupgradeneeded = () => {
            const d = p.result;
            if (!d.objectStoreNames.contains("fichas")) d.createObjectStore("fichas", { keyPath: "id" });
            if (!d.objectStoreNames.contains("contenido")) d.createObjectStore("contenido", { keyPath: "id" });
            if (!d.objectStoreNames.contains("paso")) d.createObjectStore("paso", { keyPath: "a" });
        };
        p.onsuccess = () => {
            // Si otra pestaña trae una versión nueva o el navegador cierra la base, se vuelve a abrir a la próxima.
            p.result.onversionchange = () => { p.result.close(); abierta = null; };
            p.result.onclose = () => { abierta = null; };
            ok(p.result);
        };
        p.onerror = () => mal(p.error ?? new Error("sin base"));
        p.onblocked = () => mal(new Error("bloqueada"));
    }).catch((e) => { abierta = null; throw e; });
    return abierta;
}
type Almacen = "fichas" | "contenido" | "paso";
/** Una transacción: `f` pide y la promesa termina cuando todo quedó escrito (no solo pedido). */
async function con<T>(almacenes: Almacen[], modo: IDBTransactionMode, f: (t: IDBTransaction) => IDBRequest<T> | void): Promise<T> {
    const d = await base();
    return new Promise<T>((ok, mal) => {
        const t = d.transaction(almacenes, modo), p = f(t);
        t.oncomplete = () => ok(p ? p.result : (undefined as T));
        t.onabort = t.onerror = () => mal(t.error ?? new Error("no se pudo guardar"));
    });
}

/** Guarda una pieza; con el `id` de una ficha, la reemplaza (volver a guardar después de un cambio no deja dos). */
export async function guardar(caso: SlugIA, p: Pieza, id: string = crypto.randomUUID()): Promise<Ficha> {
    const ficha: Ficha = {
        id, caso, titulo: p.titulo.trim().slice(0, 120) || "Sin título", texto: p.texto ?? "", fecha: Date.now(),
        tipo: p.archivo?.type ?? "", nombre: p.nombre ?? "", bytes: (p.archivo?.size ?? 0) + new Blob([p.texto ?? ""]).size, seAbre: p.datos !== undefined,
    };
    await con(["fichas", "contenido"], "readwrite", (t) => { t.objectStore("fichas").put(ficha); t.objectStore("contenido").put({ id: ficha.id, archivo: p.archivo, datos: p.datos } satisfies Contenido); });
    return ficha;
}
/** Vuelve a dejar una pieza tal como estaba (para deshacer un borrado o cambiarle el título). */
export const reponer = (f: Ficha, c?: Contenido) => con(["fichas", "contenido"], "readwrite", (t) => { t.objectStore("fichas").put(f); if (c) t.objectStore("contenido").put(c); });
export const listar = () => con<Ficha[]>(["fichas"], "readonly", (t) => t.objectStore("fichas").getAll() as IDBRequest<Ficha[]>);
export const contenido = (id: string) => con<Contenido | undefined>(["contenido"], "readonly", (t) => t.objectStore("contenido").get(id) as IDBRequest<Contenido | undefined>);
export const borrar = (id: string) => con(["fichas", "contenido"], "readwrite", (t) => { t.objectStore("fichas").delete(id); t.objectStore("contenido").delete(id); });
export const borrarTodo = () => con(["fichas", "contenido", "paso"], "readwrite", (t) => { for (const a of ["fichas", "contenido", "paso"] as const) t.objectStore(a).clear(); });

/** Deja algo para otro caso: un archivo, o una pieza guardada para que la abra tal como estaba. */
export const dejar = (p: Omit<Paso, "fecha">) => con(["paso"], "readwrite", (t) => { t.objectStore("paso").put({ ...p, fecha: Date.now() } satisfies Paso); });
export interface Llegada { de: SlugIA; archivo: Blob; nombre: string; titulo: string; datos?: unknown; ficha?: string }
/** Toma lo que le dejaron a `caso`, si hay algo y no caducó, y lo borra. */
export async function tomar(caso: SlugIA): Promise<Llegada | null> {
    if (typeof indexedDB === "undefined") return null;
    const todos = await con<Paso[]>(["paso"], "readwrite", (t) => { const s = t.objectStore("paso"), p = s.getAll() as IDBRequest<Paso[]>; p.onsuccess = () => { for (const x of p.result) if (x.a === caso || !vigente(x.fecha, Date.now())) s.delete(x.a); }; return p; });
    const p = todos.find((x) => x.a === caso && vigente(x.fecha, Date.now()));
    if (!p) return null;
    if (p.archivo) return { de: p.de, archivo: p.archivo, nombre: p.nombre ?? "archivo", titulo: p.nombre ?? "" };
    if (!p.ficha) return null;
    const [c, fs] = await Promise.all([contenido(p.ficha), listar()]), f = fs.find((x) => x.id === p.ficha);
    return c && f ? { de: p.de, archivo: c.archivo ?? new Blob([f.texto], { type: "text/plain" }), nombre: f.nombre || f.titulo, titulo: f.titulo, datos: c.datos, ficha: f.id } : null;
}
