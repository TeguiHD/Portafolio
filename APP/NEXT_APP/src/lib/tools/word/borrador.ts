/**
 * El trabajo sin guardar de «Editar Word». Queda en este navegador (IndexedDB) y en ninguna otra parte: si la pestaña se cierra sola, que en
 * un teléfono pasa al cambiar de aplicación, se sigue donde iba. Cada documento tiene el suyo, y nada lo borra salvo guardar el archivo o descartarlo.
 * Por aquí llega también lo que otra herramienta manda a escribir (`dejarTexto`): espera hasta que el documento que lo lleva tiene su copia.
 */
interface Ficha { id: string; nombre: string; cuando: number }
/** Un documento a medias. */
export interface Borrador extends Ficha { blob: Blob }
/** Un texto que mandó otra herramienta. */
export interface Pase extends Ficha { texto: string }
export type Pendiente = Borrador | Pase;

const BASE = "devnico-word", CAJA = "borradores", OTRA = "pase";
/** Lo que pueden ocupar los documentos sin guardar. De ahí en adelante no se guarda copia de otro más, y se avisa: hacerle lugar borrando uno sería perderlo sin decirlo. */
export const TOPE = 300 * 1024 * 1024;

function base(): Promise<IDBDatabase> {
    return new Promise((si, no) => {
        // A veces el navegador no contesta: sin este plazo, la copia siguiente y el cierre esperarían para siempre.
        let tarde = false;
        const p = indexedDB.open(BASE, 1), reloj = setTimeout(() => { tarde = true; no(new Error("no contesta")); }, 4000);
        p.onupgradeneeded = () => { p.result.createObjectStore(CAJA, { keyPath: "id" }); p.result.createObjectStore(OTRA); };
        p.onsuccess = () => { clearTimeout(reloj); if (tarde) p.result.close(); else si(p.result); }; p.onerror = () => { clearTimeout(reloj); no(p.error); }; p.onblocked = () => no(new Error("ocupada"));
    });
}
/** Un paso con las dos cajas: o queda todo, o no queda nada. */
async function con<T>(modo: IDBTransactionMode, hacer: (copias: IDBObjectStore, textos: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const b = await base();
    try {
        return await new Promise<T>((si, no) => { const t = b.transaction([CAJA, OTRA], modo), r = hacer(t.objectStore(CAJA), t.objectStore(OTRA)); t.oncomplete = () => si(r.result); t.onerror = t.onabort = () => no(t.error ?? new Error("no se guardó")); });
    } finally { b.close(); }
}

/** Hubo textos guardados sin `id` ni fecha, siempre con esta clave. */
const SIN_ID = "texto";
type Guardado = Pick<Pase, "nombre" | "texto"> & Partial<Pase>;

/** Los pendientes, el último primero. */
export async function leerPendientes(): Promise<Pendiente[]> {
    const copias = await con<Borrador[]>("readonly", (c) => c.getAll()).catch(() => []), textos = await con<Guardado[]>("readonly", (_, t) => t.getAll()).catch(() => []);
    return [...copias, ...textos.map((p): Pase => ({ nombre: p.nombre, texto: p.texto, id: p.id ?? SIN_ID, cuando: p.cuando ?? Date.now() }))].sort((a, b) => b.cuando - a.cuando);
}
export const cuantoOcupan = (p: Pendiente[]): number => p.reduce((s, x) => s + ("blob" in x ? x.blob.size : x.texto.length), 0);
/** Dice si de verdad se borró: quien descarta un documento cuenta con que ya no está. */
export const quitarBorrador = (id: string): Promise<boolean> => con("readwrite", (c, t) => { t.delete(id); return c.delete(id); }).then(() => true, () => false);
/** Falla si no quedó guardado. El texto con que partió el documento sale en el mismo paso en que entra su copia. */
export async function guardarBorrador(b: Borrador): Promise<void> {
    // Uno viejo que ya no se puede leer no impide guardar este.
    const hay = await con<Borrador[]>("readonly", (c) => c.getAll()).catch(() => []);
    if (cuantoOcupan(hay) >= TOPE && !hay.some((x) => x.id === b.id)) throw new Error("lleno");
    await con("readwrite", (c, t) => { t.delete(b.id); return c.put(b); });
}

/** Lo que otra herramienta deja para seguir escribiendo aquí. El mismo texto, mandado otra vez, no se repite. */
export async function dejarTexto(p: { nombre: string; texto: string }): Promise<void> {
    await con<Guardado[]>("readwrite", (_, t) => {
        const r = t.getAll() as IDBRequest<Guardado[]>;
        r.onsuccess = () => { const ya = r.result.find((x) => x.texto === p.texto && x.nombre === p.nombre), id = ya ? ya.id ?? SIN_ID : crypto.randomUUID(); t.put({ ...p, id, cuando: Date.now() }, id); };
        return r;
    });
    location.assign(`${location.pathname.startsWith("/escritorio/app/") ? "/escritorio/app" : "/herramientas"}/editar-word#texto`);
}
