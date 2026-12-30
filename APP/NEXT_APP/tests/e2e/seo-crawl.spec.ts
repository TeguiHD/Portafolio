import { test, expect } from "@playwright/test";
import MANUAL from "../../src/modules/manual/fichas.json" with { type: "json" };
import OFICIAL from "../../src/modules/manual/oficial.json" with { type: "json" };
import { TOOL_SEO_SLUGS } from "../../src/lib/seo/tools-content";
import { readFileSync } from "node:fs";
import { CATEGORIAS } from "../../src/lib/indice/calculos";
import { JUEGOS } from "../../src/lib/juegos";
import { CASOS_IA } from "../../src/lib/ia";
import { LINEAS } from "../../src/lib/investigacion";
import { SERVICIOS } from "../../src/lib/servicios";

const EDICION = JSON.parse(readFileSync(new URL("../../src/data/indice/2026-12.json", import.meta.url), "utf8")) as { sitios: { estado: string }[] };
// Solo las fichas con nota: las demás llevan noindex (27-12-2026).
const FICHAS = EDICION.sitios.filter((s) => s.estado === "medido").length;

// Los temas del manual que solo tienen el texto oficial también son una página cada uno.
const SOLO_OFICIAL = OFICIAL.filter((o) => !MANUAL.some((f) => f.id === o.id)).length;

const SITE_URL = "https://devnico.cl";

// Páginas no derivadas del registro que src/app/sitemap.ts añade a mano:
// home, hub de herramientas, blog y sobre-mi (core) + privacidad y términos
// (legal). Si se agrega o quita una de estas páginas en el sitemap, este
// número debe actualizarse a mano junto con sitemap.ts; las herramientas, en
// cambio, se derivan de TOOL_SEO_SLUGS y no deben tocar este archivo nunca.
// + /servicios y una página por servicio (22-11-2026), de SERVICIOS; + /como-se-hizo (24-11-2026); + el índice: portada, método, revisor, 4 rankings y una ficha por sitio.
// + /contacto (09-12-2026, dejó de ser noindex). + /juegos y una página por juego (16-12-2026), de JUEGOS.
// + las cifras para la prensa y el estudio en inglés (26-12-2026). + /fallas, /en, /en/incidents y /decisiones (27-12-2026).
// + /indice-web-chilena/dmarc (27-12-2026). + /laboratorio y /mapa (28-12-2026) + /emergencia, /emergencia/kit y /planeta (29-12-2026). + /manual y una página por ficha publicada (29-12-2026). + /eclipse, /manual/comida y /manual/frases (30-12-2026).
// + /ia y una página por caso (17-12-2026), de CASOS_IA. + /investigacion y sus líneas abiertas (20-12-2026), de LINEAS. + /3d (22-12-2026).
const NON_TOOL_SITEMAP_PAGES = 9 + 1 + SERVICIOS.length + 5 + CATEGORIAS.length + FICHAS + 1 + JUEGOS.length + 1 + CASOS_IA.length + 1 + LINEAS.length + 1 + 1 + 3 + 1 + 1 + 1 + 1 + 1 + 1 + 1 + 1 + MANUAL.length + SOLO_OFICIAL + 2;
const EXPECTED_SITEMAP_URL_COUNT = TOOL_SEO_SLUGS.length + NON_TOOL_SITEMAP_PAGES;

test.describe("Sitemap y robots", () => {
    test("el sitemap incluye todas las herramientas", async ({ request }) => {
        const response = await request.get("/sitemap.xml");
        expect(response.status()).toBe(200);
        const xml = await response.text();

        for (const slug of TOOL_SEO_SLUGS) {
            expect(xml, `falta ${slug} en el sitemap`).toContain(
                `${SITE_URL}/herramientas/${slug}`
            );
        }
    });

    test("el sitemap incluye home, hub y legales", async ({ request }) => {
        const xml = await (await request.get("/sitemap.xml")).text();
        for (const path of ["", "/herramientas", "/blog", "/sobre-mi", "/privacidad", "/terminos"]) {
            expect(xml).toContain(`<loc>${SITE_URL}${path}</loc>`);
        }
    });

    test("el sitemap no contiene rutas privadas", async ({ request }) => {
        const xml = await (await request.get("/sitemap.xml")).text();
        // Se mira el primer tramo de cada ruta: «/indice-web-chilena/…/administradora-de-los-tribunales…» es pública.
        const rutas = [...xml.matchAll(/<loc>https?:\/\/[^/<]+(\/[^<]*)<\/loc>/g)].map((m) => m[1]!);
        expect(rutas.length).toBeGreaterThan(100);
        for (const r of rutas) expect(r, r).not.toMatch(/^\/(admin|api|acceso)(\/|$)/);
    });

    test("robots.txt permite crawlers de IA y bloquea admin", async ({ request }) => {
        const response = await request.get("/robots.txt");
        expect(response.status()).toBe(200);
        const txt = await response.text();

        for (const bot of [
            "GPTBot",
            "ClaudeBot",
            "PerplexityBot",
            "Google-Extended",
            "CCBot",
            "Applebot-Extended",
        ]) {
            expect(txt, `falta regla para ${bot}`).toContain(bot);
        }

        expect(txt).toContain("Disallow: /admin/");
        expect(txt).toContain(`${SITE_URL}/sitemap.xml`);
        expect(txt).not.toContain("sitemap_index");
    });

    test("todas las URLs del sitemap responden 200", async ({ request }) => {
        // Margen amplio: esta prueba recorre 35 URLs en serie contra el
        // servidor real. `src/proxy.ts` consulta `isRedisAvailable()`
        // (`src/lib/redis.ts`) en cada request, y si Redis no está disponible
        // (checkout en frío, CI sin Redis) cada llamada repite un ciclo
        // completo de connect-with-retry en lugar de cachear el fallo. Eso
        // puede multiplicar la latencia por request y agotar el timeout por
        // defecto de Playwright sin que el sitemap tenga ningún problema real.
        test.setTimeout(120_000);

        const xml = await (await request.get("/sitemap.xml")).text();
        const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

        // Total exacto: 4 core (home, hub, blog, sobre-mi) + herramientas del
        // registro + 2 legales. Se deriva de TOOL_SEO_SLUGS en vez de
        // hardcodear 35 para que agregar una herramienta al registro (que
        // agrega una URL real al sitemap) no vuelva rojo este test — la
        // propiedad que este branch garantiza es justamente que el sitemap
        // sigue al registro sin ningún otro edit. Un piso (`toBeGreaterThanOrEqual`) seguiría
        // dejando pasar una regresión que infla el sitemap con URLs
        // hardcodeadas ajenas al registro, así que el exact-match se
        // mantiene, solo que contra un valor derivado.
        expect(locs.length).toBe(EXPECTED_SITEMAP_URL_COUNT);

        // Ninguna URL debe repetirse: duplicados pasarían el chequeo de
        // presencia de todas las herramientas y seguirían devolviendo 200.
        const uniqueLocs = new Set(locs);
        expect(uniqueLocs.size, "el sitemap contiene URLs duplicadas").toBe(locs.length);

        // Con las fichas del índice son cientos de URLs: el plazo crece con el sitemap (en serie, sin cargar al servidor).
        test.setTimeout(120_000 + locs.length * 1_000);
        for (const loc of locs) {
            const path = loc.replace(SITE_URL, "") || "/";
            const res = await request.get(path);
            expect(res.status(), `${path} devolvió ${res.status()}`).toBe(200);
        }
    });
});
