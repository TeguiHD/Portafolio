// Comprueba, tras publicar, que juegos.devnico.cl responde 301 a https://devnico.cl/juegos. Sale con error si no.
// Uso: node comprobar.mjs [url]
import { pathToFileURL } from "node:url";

export const DESTINO = "https://devnico.cl/juegos";

/** Falla si `url` no responde exactamente 301 con Location igual a DESTINO. */
export async function comprobar(url, pedir = (u) => fetch(u, { method: "HEAD", redirect: "manual" })) {
    const r = await pedir(url);
    const location = r.headers.get("location");
    if (r.status !== 301) throw new Error(`${url} respondió ${r.status}, se esperaba 301`);
    if (location !== DESTINO) throw new Error(`${url} redirige a ${location ?? "(nada)"}, se esperaba ${DESTINO}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
    const url = process.argv[2] ?? "https://juegos.devnico.cl/openttd/";
    comprobar(url).then(
        () => console.log(`${url} → 301 ${DESTINO}`),
        (e) => { console.error(e.message); process.exitCode = 1; },
    );
}
