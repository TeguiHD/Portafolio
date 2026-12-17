// juegos.devnico.cl alojó OpenTTD y Freedoom hasta el 16-12-2026. Ahora todo lo que llegue ahí, sea cual sea la ruta o
// el método, va a la página de juegos del sitio. Sin cuerpo y sin cookies; la redirección se guarda un día como máximo.
const DESTINO = "https://devnico.cl/juegos";

export default {
    async fetch() {
        return new Response(null, {
            status: 301,
            headers: { location: DESTINO, "cache-control": "public, max-age=86400", "x-content-type-options": "nosniff" },
        });
    },
};
