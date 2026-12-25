/** Lo que decide el buscador del panel, sin interfaz: qué calza con lo escrito, en qué orden y qué se visitó hace poco. */
export const normalizar = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/**
 * Qué tan bien calza un nombre con lo escrito: menos es mejor, null si no calza. Cada palabra tiene que estar en alguna
 * parte, en cualquier orden («pago registrar» sirve); vale más al principio del nombre que en las palabras extra.
 */
export function puntaje(nombre: string, tambien: string, consulta: string): number | null {
    const n = normalizar(nombre), extra = normalizar(tambien);
    let total = 0;
    for (const p of normalizar(consulta).split(/\s+/).filter(Boolean)) {
        const enPalabra = (t: string) => t.split(/[\s/]+/).some((x) => x.startsWith(p));
        const v = n.startsWith(p) ? 0 : enPalabra(n) ? 1 : n.includes(p) ? 2 : enPalabra(extra) ? 3 : p.length > 2 && extra.includes(p) ? 4 : null;
        if (v === null) return null;
        total += v;
    }
    return total;
}

/** Los que calzan, del mejor al peor; a igual puntaje, en el orden en que venían. */
export function filtrar<T extends { nombre: string; tambien?: string }>(lista: readonly T[], consulta: string): { item: T; puntos: number }[] {
    return lista.flatMap((item) => { const puntos = puntaje(item.nombre, item.tambien ?? "", consulta); return puntos === null ? [] : [{ item, puntos }]; }).sort((a, b) => a.puntos - b.puntos);
}

const CLAVE = "panel:recientes", TOPE = 5;
type Guarda = Pick<Storage, "getItem" | "setItem">;

/** El almacenamiento del navegador, o null si está bloqueado (leerlo puede lanzar). */
export function guarda(): Storage | null { try { return window.localStorage; } catch { return null; } }

/** Las últimas secciones visitadas (solo direcciones del panel: ni nombres ni datos de nadie). */
export function leerRecientes(guarda: Guarda | null): string[] {
    try { const v: unknown = JSON.parse(guarda?.getItem(CLAVE) ?? "[]"); return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.startsWith("/admin")).slice(0, TOPE) : []; } catch { return []; }
}
export function anotarReciente(guarda: Guarda | null, href: string): string[] {
    const lista = [href, ...leerRecientes(guarda).filter((h) => h !== href)].slice(0, TOPE);
    try { guarda?.setItem(CLAVE, JSON.stringify(lista)); } catch { /* sin almacenamiento: no se recuerda */ }
    return lista;
}

/** Lo que hace una tecla suelta: abrir el buscador o la ayuda, anotar, o ir a una sección con «g» y su letra. */
export type Pedido = { que: "buscar" | "ayuda" | "anotar" } | { que: "ir"; href: string } | { que: "espera" } | null;
export function leerTecla(tecla: string, veniaG: boolean, destinos: readonly { href: string; tecla?: string }[]): Pedido {
    if (veniaG) { const d = destinos.find((x) => x.tecla === tecla.toLowerCase()); return d ? { que: "ir", href: d.href } : null; }
    return tecla === "/" ? { que: "buscar" } : tecla === "?" ? { que: "ayuda" } : tecla.toLowerCase() === "g" ? { que: "espera" } : tecla.toLowerCase() === "n" ? { que: "anotar" } : null;
}
