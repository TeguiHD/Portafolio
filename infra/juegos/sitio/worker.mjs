/**
 * Worker de juegos.devnico.cl. Los archivos los sirve Cloudflare (Workers Static Assets); aquí solo se ponen las
 * cabeceras de seguridad y de caché, y se quita cualquier cookie. Los juegos no pueden conectarse fuera de este origen
 * ni leer nada de devnico.cl.
 */

const SEGURIDAD = {
    "content-security-policy": [
        "default-src 'self'",
        "script-src 'self' 'wasm-unsafe-eval'",
        "connect-src 'self'",
        "img-src 'self' data: blob:",
        "style-src 'self'",
        "frame-ancestors 'self' https://devnico.cl",
        "base-uri 'none'",
        "form-action 'none'",
        "object-src 'none'",
    ].join("; "),
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    "cross-origin-resource-policy": "same-site",
    // Pantalla completa y mando, nada más. El bloqueo del puntero no pasa por aquí: lo concede el sandbox del iframe.
    "permissions-policy": [
        "fullscreen=(self)", "gamepad=(self)", "camera=()", "microphone=()", "geolocation=()", "payment=()", "usb=()",
        "serial=()", "hid=()", "midi=()", "display-capture=()", "publickey-credentials-get=()",
    ].join(", "),
};

const INMUTABLE = "public, max-age=31536000, immutable";
// armar.sh pone la huella así: motor.0123456789abcdef.wasm, freedoom1.0123456789abcdef.wad.gz
const CON_HUELLA = /\.[0-9a-f]{16}\.[a-z0-9]+(\.[a-z0-9]+)?$/;
const PORTADA = "https://devnico.cl/juegos";

function responder(cuerpo, init, cacheable) {
    const cabeceras = new Headers(init.headers);
    cabeceras.delete("set-cookie");
    for (const [nombre, valor] of Object.entries(SEGURIDAD)) cabeceras.set(nombre, valor);
    // no-transform impide que la zona le inyecte al HTML la analítica de Cloudflare. Solo va en el HTML: en el resto
    // también apagaría la compresión.
    const html = cabeceras.get("content-type")?.startsWith("text/html");
    cabeceras.set("cache-control", cacheable ? INMUTABLE : html ? "no-cache, no-transform" : "no-cache");
    return new Response(cuerpo, { status: init.status, statusText: init.statusText, headers: cabeceras });
}

export default {
    async fetch(peticion, env) {
        if (peticion.method !== "GET" && peticion.method !== "HEAD") {
            return responder(null, { status: 405, headers: { allow: "GET, HEAD" } }, false);
        }
        const { pathname } = new URL(peticion.url);
        if (pathname === "/") return responder(null, { status: 302, headers: { location: PORTADA } }, false);

        const archivo = await env.ASSETS.fetch(peticion);
        return responder(archivo.body, archivo, archivo.status === 200 && CON_HUELLA.test(pathname));
    },
};
