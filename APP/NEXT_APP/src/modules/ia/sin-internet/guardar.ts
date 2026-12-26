import type { SlugIA } from "@/lib/ia";
import { RUTA_SW } from "@/lib/sw";
import { CACHE_IA, CACHE_TRANSFORMERS, deTransformers, SIN_INTERNET, sobrantes } from "@/lib/ia-sin-internet";

/** Deja un caso completo en las cachés del navegador, para abrirlo y usarlo sin red. public/sw.js sirve de ahí lo que encuentre. */
const pagina = (caso: SlugIA) => `/ia/${caso}`;
const OP = { ignoreVary: true } as const;
export const sePuede = () => typeof caches !== "undefined" && "serviceWorker" in navigator;

/** Lo que falta de un caso; vacío si está listo entero. */
export async function faltan(caso: SlugIA): Promise<string[]> {
    const s = SIN_INTERNET[caso]; if (!s) return [];
    const [ia, tr] = await Promise.all([caches.open(CACHE_IA), caches.open(CACHE_TRANSFORMERS)]);
    const todas = [pagina(caso), ...s.workers, ...s.archivos.map((a) => a[0])], esta = await Promise.all(todas.map((r) => (deTransformers(r) ? tr : ia).match(r, OP)));
    return todas.filter((_, i) => !esta[i]);
}
export async function casosListos(): Promise<SlugIA[]> {
    if (!sePuede() || !(await caches.has(CACHE_IA))) return [];
    const casos = Object.keys(SIN_INTERNET).filter((c) => SIN_INTERNET[c as SlugIA]) as SlugIA[], f = await Promise.all(casos.map(faltan));
    return casos.filter((_, i) => !f[i].length);
}

/** Los trozos de JavaScript, estilos y letras que la página ya cargó o nombra en su HTML. */
function propios(html: string): string[] {
    const r = new Set([...html.matchAll(/\/_next\/static\/[^"'\\\s)<>]+/g)].map((m) => m[0]));
    for (const e of performance.getEntriesByType("resource")) { const u = new URL(e.name); if (u.origin === location.origin && u.pathname.startsWith("/_next/static/")) r.add(u.pathname + u.search); }
    return [...r];
}

/** Baja lo que falte. `alAvanzar` recibe los bytes listos y el total; `senal` lo corta, y lo que ya quedó guardado sirve para la próxima. */
export async function dejarListo(caso: SlugIA, precargar: (() => Promise<unknown>) | undefined, senal: AbortSignal, alAvanzar: (listo: number, total: number) => void) {
    const s = SIN_INTERNET[caso]!, total = s.archivos.reduce((t, a) => t + a[1], 0), [ia, tr] = await Promise.all([caches.open(CACHE_IA), caches.open(CACHE_TRANSFORMERS)]);
    let listo = 0;
    alAvanzar(0, total);
    // Sin service worker lo guardado no se abre: si el navegador lo tiene bloqueado, se dice ahora y no el día en que falte la red.
    if (!(await navigator.serviceWorker.register(RUTA_SW))) throw new DOMException("sin service worker", "NotSupportedError");
    await precargar?.();
    for (const [ruta, bytes] of s.archivos) {
        const donde = deTransformers(ruta) ? tr : ia;
        if (!(await donde.match(ruta, OP))) {
            const r = await fetch(ruta, { signal: senal });
            if (!r.ok || !r.body) throw new Error(`${ruta}: ${r.status}`);
            // Pasa por la caché a medida que llega, sin tener el archivo entero en memoria.
            let van = 0;
            const cuenta = new TransformStream<Uint8Array, Uint8Array>({ transform(x, c) { van += x.length; alAvanzar(listo + Math.min(van, bytes), total); c.enqueue(x); } });
            await donde.put(ruta, new Response(r.body.pipeThrough(cuenta), { status: 200, headers: r.headers }));
            if (van !== bytes) { await donde.delete(ruta); throw new Error(`${ruta}: llegaron ${van} de ${bytes}`); }
        }
        listo += bytes; alAvanzar(listo, total);
    }
    for (const w of s.workers) { const r = await fetch(w, { signal: senal, cache: "no-cache" }); if (!r.ok) throw new Error(`${w}: ${r.status}`); await ia.put(w, r); }
    // Los programas de versiones anteriores ya no los pide ninguna página.
    for (const w of s.workers) for (const k of await ia.keys(w, { ignoreSearch: true })) if (k.url !== new URL(w, location.href).href) await ia.delete(k);
    // La página al final: es lo que marca que el caso está completo.
    const r = await fetch(pagina(caso), { signal: senal, headers: { Accept: "text/html" } });
    if (!r.ok || r.redirected) throw new Error(`${pagina(caso)}: ${r.status}`);
    const copia = r.clone();
    await Promise.all(propios(await r.text()).map(async (u) => { if (await ia.match(u, OP)) return; const x = await fetch(u, { signal: senal }).catch(() => null); if (x?.ok) await ia.put(u, x); }));
    await ia.put(pagina(caso), copia);
}

export async function quitar(caso: SlugIA) {
    const ia = await caches.open(CACHE_IA), tr = await caches.open(CACHE_TRANSFORMERS), listos = (await casosListos()).filter((c) => c !== caso);
    if (!listos.length) await caches.delete(CACHE_IA);
    await Promise.all([pagina(caso), ...sobrantes(caso, listos)].map((r) => (deTransformers(r) ? tr : ia).delete(r, OP)));
}
