import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { JUEGOS } from "../../src/lib/juegos";
import { DEFAULT_TOOL_REGISTRY } from "../../src/lib/tool-registry";

/**
 * Lo que se ve al pegar un enlace en WhatsApp, LinkedIn o X. Hasta el 23-12-2026 casi todas las páginas mostraban el título
 * de la portada, porque Next no mezcla `openGraph` entre niveles, y el sitio no decía llamarse «devnico» en ninguna parte.
 */
const CARPETA = join(process.cwd(), "public/tarjetas");
async function datos(request: APIRequestContext, ruta: string) {
    const r = await request.get(ruta); expect(r.status(), ruta).toBe(200);
    const html = await r.text(), leer = (n: string) => new RegExp(`<meta (?:property|name)="${n}" content="([^"]*)"`).exec(html)?.[1]?.replaceAll("&amp;", "&") ?? null;
    return { html, titulo: leer("og:title"), texto: leer("og:description"), imagen: leer("og:image"), sitio: leer("og:site_name"), url: leer("og:url"), idioma: leer("og:locale"), tuit: leer("twitter:title"), tuitImagen: leer("twitter:image"), tarjeta: leer("twitter:card") };
}
const PAGINAS: [string, string][] = [
    ["/", "inicio"], ["/servicios", "servicios"], ["/servicios/tienda-online", "servicios"], ["/sobre-mi", "sobre-mi"], ["/contacto", "servicios"], ["/herramientas", "herramientas"], ["/herramientas/qr", "herramienta-qr"], ["/ar", "herramienta-ar"],
    ["/juegos", "juegos"], ["/juegos/pool", "juego-pool"], ["/juegos/guerra-de-agua", "juego-guerra-de-agua"], ["/juegos/rayuela", "juego-rayuela"], ["/juegos/dudo", "juego-dudo"], ["/juegos/carioca", "juego-carioca"], ["/herramientas/horas-extra", "herramienta-horas-extra"], ["/herramientas/dividir-gastos", "herramienta-dividir-gastos"], ["/herramientas/codigo-barras", "herramienta-codigo-barras"], ["/juegos/volantines", "juego-volantines"], ["/ia", "ia"], ["/ia/lapiz", "ia-lapiz"], ["/ia/titere", "ia-titere"], ["/ia/recorta", "ia-recorta"], ["/ia/boleta", "ia-boleta"], ["/ia/cuenta", "ia-cuenta"], ["/ia/trino", "ia-trino"], ["/ia/colorea", "ia-colorea"], ["/ia/sin-manos", "ia-sin-manos"], ["/ia/oido", "ia-oido"], ["/ia/limpia", "ia-limpia"], ["/ia/encuentra", "ia-encuentra"], ["/investigacion/acertijo", "investigacion-acertijo"], ["/investigacion/subliminal", "investigacion-subliminal"], ["/investigacion/adivinar", "investigacion-adivinar"], ["/investigacion/veneno", "investigacion-veneno"], ["/investigacion/teclado", "investigacion-teclado"], ["/investigacion/ruido", "investigacion-ruido"], ["/investigacion/invisible", "investigacion-invisible"], ["/investigacion/idiomas", "investigacion-idiomas"], ["/investigacion/hora", "investigacion-hora"], ["/investigacion", "investigacion"], ["/investigacion/aprende", "investigacion-aprende"], ["/investigacion/huella", "investigacion-huella"], ["/investigacion/calibracion", "investigacion-calibracion"], ["/investigacion/lecturas", "investigacion-lecturas"], ["/investigacion/hmi", "investigacion-hmi"], ["/investigacion/hmi/planta", "investigacion-planta"],
    ["/3d", "taller-3d"], ["/laboratorio", "laboratorio"], ["/mapa", "mapa"], ["/planeta", "planeta"], ["/eclipse", "eclipse"], ["/emergencia", "emergencia"], ["/emergencia/kit", "emergencia-kit"], ["/manual", "manual"], ["/como-se-hizo", "como-se-hizo"], ["/blog", "blog"], ["/escritorio", "escritorio"], ["/amigo-secreto", "amigo-secreto"],
    ["/indice-web-chilena", "indice"], ["/indice-web-chilena/metodologia", "indice"], ["/indice-web-chilena/revisa-tu-sitio", "indice"], ["/indice-web-chilena/municipalidades", "indice"],
];

test("el enlace de una sala dice que te invitaron, y un código que no sirve deja la página de siempre", async ({ request }) => {
    for (const juego of ["pool", "garabato", "se-corto-la-luz"]) {
        const normal = await datos(request, `/juegos/${juego}`), sala = await datos(request, `/juegos/${juego}?sala=K7M2QX`);
        expect(sala.titulo, juego).toMatch(/^Te invitan a jugar /); expect(sala.tuit).toBe(sala.titulo); expect(sala.imagen).toBe(normal.imagen);
        // Las redes vuelven a leer la dirección de og:url: sin el código mostrarían el título de siempre.
        expect(sala.url).toContain(`/juegos/${juego}?sala=K7M2QX`);
        expect(sala.html).toMatch(new RegExp(`<link rel="canonical" href="[^"?]*/juegos/${juego}"`));
        for (const mala of ["ab", '"><b>', "K7M2QX9"]) expect((await datos(request, `/juegos/${juego}?sala=${encodeURIComponent(mala)}`)).titulo, mala).toBe(normal.titulo);
    }
    expect((await datos(request, "/juegos/solitario?sala=K7M2QX")).titulo).not.toMatch(/invitan/);
});

test("cada página comparte su propio título, su texto y su imagen", async ({ request }) => {
    const vistos = new Map<string, string>();
    for (const [ruta, tarjeta] of PAGINAS) {
        const d = await datos(request, ruta);
        expect(d.titulo, ruta).toBeTruthy(); expect(d.texto!.length, ruta).toBeGreaterThan(30);
        expect(vistos.get(d.titulo!), `${ruta} repite el título de otra`).toBeUndefined(); vistos.set(d.titulo!, ruta);
        expect(d.tuit, ruta).toBe(d.titulo); expect(d.tuitImagen, ruta).toBe(d.imagen); expect(d.tarjeta, ruta).toBe("summary_large_image");
        expect(d.sitio, ruta).toBe("devnico"); expect(d.idioma, ruta).toBe("es_CL");
        expect(new URL(d.url!).pathname, ruta).toBe(ruta); expect(new URL(d.imagen!).pathname, ruta).toBe(`/tarjetas/${tarjeta}.jpg`);
    }
});

test("las imágenes son JPEG de 1200 × 630 y pesan menos de 200 KB", async ({ request }) => {
    for (const [, t] of PAGINAS) {
        const r = await request.get(`/tarjetas/${t}.jpg`), b = await r.body(); expect(r.headers()["content-type"], t).toBe("image/jpeg"); expect(b.length, t).toBeLessThan(200_000);
        // El tamaño va en el marcador SOF del JPEG.
        let i = 2; while (!(b[i] === 0xff && [0xc0, 0xc1, 0xc2].includes(b[i + 1]!))) i += 2 + b.readUInt16BE(i + 2);
        expect([b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)], t).toEqual([1200, 630]);
    }
});

test("cada juego y cada herramienta tiene la suya", () => {
    for (const n of [...JUEGOS.map((j) => `juego-${j.slug}`), ...DEFAULT_TOOL_REGISTRY.map((t) => `herramienta-${t.slug}`)]) {
        const f = join(CARPETA, `${n}.jpg`); expect(existsSync(f), n).toBe(true); expect(statSync(f).size, n).toBeLessThan(200_000);
    }
    // Cada herramienta muestra su propio resultado (scripts/capturas-tarjetas.mjs). reverse-shell no tiene nada que mostrar hasta que alguien la usa.
    for (const { slug } of DEFAULT_TOOL_REGISTRY) if (slug !== "reverse-shell") expect(existsSync(join(process.cwd(), `scripts/assets/tarjetas/herramienta-${slug}.webp`)), slug).toBe(true);
});

test("el sitio se llama devnico para los buscadores", async ({ request }) => {
    const { html } = await datos(request, "/");
    expect(html).toContain('"@type":"WebSite"'); expect(html).toMatch(/"@type":"WebSite"[^}]*"name":"devnico"/);
    expect(html).toMatch(/<title>[^<]*devnico<\/title>/); expect(html).toContain('<meta name="application-name" content="devnico"');
});
