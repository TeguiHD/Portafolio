/**
 * El trabajo sin guardar de «Editar Word». Queda en este navegador (IndexedDB) y en ninguna otra parte: si la pestaña se cierra sola, que en
 * un teléfono pasa al cambiar de aplicación, se sigue donde iba. Cada documento tiene el suyo; se borra al guardar el archivo o al descartarlo.
 * Por aquí llega también lo que otra herramienta manda a escribir (`dejarTexto`).
 */
export interface Borrador { id: string; nombre: string; blob: Blob; cuando: number }

const BASE = "devnico-word", CAJA = "borradores", OTRA = "pase", MAXIMO = 5;
function base(): Promise<IDBDatabase> {
    return new Promise((si, no) => {
        const p = indexedDB.open(BASE, 1);
        p.onupgradeneeded = () => { p.result.createObjectStore(CAJA, { keyPath: "id" }); p.result.createObjectStore(OTRA); };
        p.onsuccess = () => si(p.result); p.onerror = () => no(p.error); p.onblocked = () => no(new Error("ocupada"));
    });
}
async function con<T>(caja: string, modo: IDBTransactionMode, hacer: (o: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const b = await base();
    try {
        return await new Promise<T>((si, no) => { const t = b.transaction(caja, modo), r = hacer(t.objectStore(caja)); t.oncomplete = () => si(r.result); t.onerror = t.onabort = () => no(t.error ?? new Error("no se guardó")); });
    } finally { b.close(); }
}

/** Los pendientes, el último primero. */
export const leerBorradores = async (): Promise<Borrador[]> => (await con<Borrador[]>(CAJA, "readonly", (o) => o.getAll()).catch(() => [])).sort((a, b) => b.cuando - a.cuando);
/** Dice si de verdad se borró: quien descarta un documento cuenta con que ya no está. */
export const quitarBorrador = (id: string): Promise<boolean> => con(CAJA, "readwrite", (o) => o.delete(id)).then(() => true, () => false);
export async function guardarBorrador(b: Borrador): Promise<void> {
    await con(CAJA, "readwrite", (o) => o.put(b));
    for (const viejo of (await leerBorradores()).slice(MAXIMO)) await quitarBorrador(viejo.id);
}

/** Lo que otra herramienta deja para seguir escribiendo aquí: se lee una vez. */
export interface Pase { nombre: string; texto: string }
export async function dejarTexto(p: Pase): Promise<void> {
    await con(OTRA, "readwrite", (o) => o.put(p, "texto"));
    location.assign(`${location.pathname.startsWith("/escritorio/app/") ? "/escritorio/app" : "/herramientas"}/editar-word#texto`);
}
export async function tomarTexto(): Promise<Pase | undefined> {
    const p = await con<Pase | undefined>(OTRA, "readonly", (o) => o.get("texto")).catch(() => undefined);
    if (p) await con(OTRA, "readwrite", (o) => o.delete("texto")).catch(() => undefined);
    return p;
}
