/**
 * El manifiesto de la app del panel: otra app, aparte de la del sitio (/manifest.json), con su nombre, su ícono y sus accesos
 * directos. No lleva nada privado: quien la instale sin cuenta solo ve la entrada.
 *
 * `scope: "/a"` no es un error: el alcance se compara como comienzo de la ruta (https://www.w3.org/TR/appmanifest/#understanding-scope),
 * y así cubre /admin y /acceso. Con «/admin», al vencer la sesión la entrada se abriría con la barra del navegador encima; con «/»,
 * los enlaces a cualquier página del sitio abrirían el panel.
 */
export const dynamic = "force-static";

const V = "?v=1", atajo = (name: string, url: string, icono: string) => ({ name, short_name: name, url, icons: [{ src: `/panel/atajo-${icono}-96.png${V}`, sizes: "96x96", type: "image/png" }] });
const MANIFIESTO = {
    id: "/admin", name: "Panel de devnico.cl", short_name: "Panel", description: "Visitas, servidor, mensajes, clientes y finanzas de devnico.cl.",
    start_url: "/admin", scope: "/a", display: "standalone", orientation: "any", lang: "es-CL", dir: "ltr", background_color: "#0f1a31", theme_color: "#0f1a31",
    launch_handler: { client_mode: ["navigate-existing", "auto"] },
    icons: [
        { src: `/panel/icon-192.png${V}`, sizes: "192x192", type: "image/png", purpose: "any" }, { src: `/panel/icon-512.png${V}`, sizes: "512x512", type: "image/png", purpose: "any" },
        { src: `/panel/icon-maskable-512.png${V}`, sizes: "512x512", type: "image/png", purpose: "maskable" }, { src: "/icon-monochrome-512.png?v=5", sizes: "512x512", type: "image/png", purpose: "monochrome" },
    ],
    categories: ["business", "productivity"],
    shortcuts: [atajo("Visitas", "/admin/analytics", "visitas"), atajo("Servidor", "/admin/servidor", "servidor"), atajo("Mensajes", "/admin/contact", "mensajes"), atajo("Anotar un movimiento", "/admin/finance/transactions/new", "movimiento")],
    // «Compartir» del teléfono hacia el panel: llena la caja de Apuntes y no guarda nada hasta que se toque Guardar.
    share_target: { action: "/admin/apuntes", method: "GET", params: { title: "titulo", text: "texto", url: "enlace" } },
    related_applications: [], prefer_related_applications: false,
};
export const GET = () => new Response(JSON.stringify(MANIFIESTO), { headers: { "Content-Type": "application/manifest+json; charset=utf-8", "Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff" } });
