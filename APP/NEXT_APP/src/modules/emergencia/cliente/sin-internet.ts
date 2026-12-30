import { RUTA_SW } from "@/lib/sw";

/** Las páginas que tienen que abrir sin señal. public/sw.js usa la misma lista y la misma caché. */
const PAGINAS = ["/emergencia", "/emergencia/kit"], CACHE = "emergencia";
/** Con una sola visita a cualquiera de las dos, las dos quedan en el equipo, cada una con su programa. Si falla no se avisa: la página ya se lee. */
export async function dejaGuardadas(): Promise<void> {
    if (!("serviceWorker" in navigator) || !("caches" in window)) return;
    await navigator.serviceWorker.register(RUTA_SW); await navigator.serviceWorker.ready;
    const c = await caches.open(CACHE), van = new Set<string>(), nombra = (html: string) => { for (const [x] of html.matchAll(/\/emergencia\/escenas\/[\w-]+\.webp\?v=\w+/g)) van.add(x); };
    for (const ruta of PAGINAS) {
        const ya = await c.match(ruta, { ignoreVary: true }); if (ya) { nombra(await ya.text()); continue; }
        const r = await fetch(ruta, { priority: "low" }), html = await r.clone().text(), programa = /\/emergencia\/[a-z]+\.js\?v=\w+/.exec(html)?.[0]; nombra(html);
        // Primero el programa y después la página: nunca una sin el otro.
        if (r.ok && !r.redirected && programa) { await c.add(programa); await c.put(ruta, r); }
    }
    // Los dibujos van al final y de a uno: sin ellos la página dice lo mismo. Con el ahorro de datos puesto, solo los guarda quien toca «Guardar».
    if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
    nombra(document.documentElement.outerHTML); if (!van.size) return;
    // Los del manual, que guarda los suyos, no se borran desde aquí.
    for (const k of await c.keys()) if (/^\/manual(\/|$)/.test(new URL(k.url).pathname)) nombra(await (await c.match(k))!.text());
    for (const k of await c.keys()) { const u = new URL(k.url); if (u.pathname.startsWith("/emergencia/escenas/") && !van.has(u.pathname + u.search)) await c.delete(k); }
    for (const x of van) if (!(await c.match(x))) await c.add(new Request(x, { priority: "low" })).catch(() => undefined);
}
