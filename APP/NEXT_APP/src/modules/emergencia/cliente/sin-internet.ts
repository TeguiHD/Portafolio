import { RUTA_SW } from "@/lib/sw";

/** Las páginas que tienen que abrir sin señal. public/sw.js usa la misma lista y la misma caché. */
const PAGINAS = ["/emergencia", "/emergencia/kit"], CACHE = "emergencia";
/** Con una sola visita a cualquiera de las dos, las dos quedan en el equipo, cada una con su programa. Si falla no se avisa: la página ya se lee. */
export async function dejaGuardadas(): Promise<void> {
    if (!("serviceWorker" in navigator) || !("caches" in window)) return;
    await navigator.serviceWorker.register(RUTA_SW); await navigator.serviceWorker.ready;
    const c = await caches.open(CACHE);
    for (const ruta of PAGINAS) {
        if (await c.match(ruta, { ignoreVary: true })) continue;
        const r = await fetch(ruta, { priority: "low" }), programa = /\/emergencia\/[a-z]+\.js\?v=\w+/.exec(await r.clone().text())?.[0];
        // Primero el programa y después la página: nunca una sin el otro.
        if (r.ok && !r.redirected && programa) { await c.add(programa); await c.put(ruta, r); }
    }
}
