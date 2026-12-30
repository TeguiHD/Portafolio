/** Memoria del proceso con plazo: lo guardado con `segundos` se olvida solo. Al llegar a `tope` sale lo más antiguo, para no crecer sin fin. */
export function recuerdo<T>(tope = 600) {
    const m = new Map<string, { v: T; hasta: number }>();
    return {
        lee(k: string, ahora = Date.now()): T | undefined { const x = m.get(k); if (!x) return undefined; if (x.hasta > ahora) return x.v; m.delete(k); return undefined; },
        guarda(k: string, v: T, segundos = Infinity, ahora = Date.now()) { if (m.size >= tope && !m.has(k)) m.delete(m.keys().next().value!); m.set(k, { v, hasta: ahora + segundos * 1000 }); },
    };
}
