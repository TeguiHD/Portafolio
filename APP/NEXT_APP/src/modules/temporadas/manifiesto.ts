import type { Temporada } from "./calendario";

/**
 * El manifiesto de la app (antes public/manifest.json; lo sirve src/app/manifest.json/route.ts en la misma dirección,
 * que no se debe mover). En temporada, los íconos son los de esa temporada: Chrome en Android aplica solo un cambio de
 * ícono si cambia su dirección y la imagen difiere menos de un 10 % (los de temporada difieren ~3 %), una vez al día.
 * Los íconos se generan con scripts/iconos-temporada.mjs.
 */

interface Icono { src: string; sizes: string; type: "image/png"; purpose: "any" | "maskable" | "monochrome" }
interface Atajo { name: string; short_name: string; description: string; url: string; icons: { src: string; sizes: string; type: "image/png" }[] }

const atajo = (name: string, description: string, url: string, icono: string): Atajo =>
    ({ name, short_name: name, description, url, icons: [{ src: `/atajos/${icono}-96.png`, sizes: "96x96", type: "image/png" }] });

export function manifiesto(t: Temporada | null) {
    const base = t ? `/temporada/${t}/` : "/";
    // Con versión, como todos los íconos del sitio: si un dibujo de temporada cambia, se sube y ninguna caché sirve el viejo.
    const v = t ? "?v=1" : "?v=5";
    const icons: Icono[] = [
        { src: `${base}icon-192.png${v}`, sizes: "192x192", type: "image/png", purpose: "any" },
        { src: `${base}icon-512.png${v}`, sizes: "512x512", type: "image/png", purpose: "any" },
        { src: `${base}icon-maskable-512.png${v}`, sizes: "512x512", type: "image/png", purpose: "maskable" },
        // La silueta de los íconos con tema de Android no lleva color: es la misma todo el año.
        { src: "/icon-monochrome-512.png?v=5", sizes: "512x512", type: "image/png", purpose: "monochrome" },
    ];
    return {
        id: "/blog",
        name: "devnico.cl",
        short_name: "devnico",
        description: "Proyectos, herramientas, juegos y un blog de seguridad, IA y desarrollo.",
        start_url: "/",
        scope: "/",
        display: "standalone",
        background_color: "#08090d",
        theme_color: "#08090d",
        orientation: "any",
        lang: "es-CL",
        dir: "ltr",
        launch_handler: { client_mode: ["navigate-existing", "auto"] },
        icons,
        screenshots: [
            { src: "/capturas-app/inicio-angosta.jpg", sizes: "780x1688", type: "image/jpeg", form_factor: "narrow", label: "La portada: lo que construyo, armado con partículas" },
            { src: "/capturas-app/blog-angosta.jpg", sizes: "780x1688", type: "image/jpeg", form_factor: "narrow", label: "El blog: los titulares del día y el clima" },
            { src: "/capturas-app/inicio-ancha.jpg", sizes: "1280x800", type: "image/jpeg", form_factor: "wide", label: "La portada en el computador" },
            { src: "/capturas-app/blog-ancha.jpg", sizes: "1280x800", type: "image/jpeg", form_factor: "wide", label: "El blog en el computador" },
        ],
        categories: ["developer", "productivity", "news", "games"],
        shortcuts: [
            atajo("Blog", "Los titulares de hoy: seguridad, IA y desarrollo", "/blog", "blog"),
            atajo("Herramientas", "Abrir las herramientas", "/herramientas", "herramientas"),
            atajo("Juegos", "Jugar contra un bot", "/juegos", "juegos"),
            atajo("IA", "Modelos que corren en tu navegador", "/ia", "ia"),
            atajo("Inicio", "La portada de devnico.cl", "/", "inicio"),
        ],
        related_applications: [],
        prefer_related_applications: false,
    };
}
