import { readFileSync, readdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { cupoDeMensajes } from "../../src/modules/juegos/comun/sala";
import { portadaDeHtml } from "../../src/modules/pulse/lib/portada-html";
import { parseFeedItems, stripHtml } from "../../src/modules/pulse/lib/server-utils";
import { htmlATexto } from "../../src/lib/empleos/oferta";
import { claveUsoIp } from "../../src/lib/ip-uso";
import { slugsDeCotizacion } from "../../src/lib/slugs-cotizacion";

/** Lo que llega de afuera no puede congelar el servidor ni saltarse un tope. Auditoría del 26-12-2026. */
const demora = (f: () => unknown) => { const t = performance.now(); f(); return performance.now() - t; };
const llenar = (trozo: string, bytes: number) => trozo.repeat(Math.ceil(bytes / trozo.length));
const PLAZO = 400;

test("una página preparada no traba la lectura de la portada de una noticia", () => {
    for (const trozo of ['<meta name="og:image" ', "<meta property='description' content", "<img ", '<script type="application/ld+json" ', "<p", "<p>", "<<<<", "<![CDATA["]) {
        expect(demora(() => portadaDeHtml(llenar(trozo, 64 * 1024), "https://ejemplo.cl/")), trozo).toBeLessThan(PLAZO);
    }
});

test("de una página normal salen la imagen y la entradilla, en cualquier orden de atributos", () => {
    const base = "https://ejemplo.cl/nota/1";
    expect(portadaDeHtml(`<head><meta property="og:image" content="/foto.jpg"><meta name="description" content="Una &amp; otra"></head>`, base)).toEqual({ imageUrl: "https://ejemplo.cl/foto.jpg", excerpt: "Una & otra" });
    expect(portadaDeHtml(`<META content='https://cdn.ejemplo.cl/a.png' name='twitter:image'/>`, base).imageUrl).toBe("https://cdn.ejemplo.cl/a.png");
    expect(portadaDeHtml(`<script type="application/ld+json">{"image":["https://x.cl/1.png"]}</script>`, base).imageUrl).toBe("https://x.cl/1.png");
    expect(portadaDeHtml(`<body><img alt="x" src="b.webp"><p class="a">Primer <b>párrafo</b>.</p>`, base)).toEqual({ imageUrl: "https://ejemplo.cl/nota/b.webp", excerpt: "Primer párrafo ." });
    expect(portadaDeHtml("sin nada", base)).toEqual({ imageUrl: "", excerpt: "" });
});

test("un feed roto se lee en el acto y uno normal da lo mismo de siempre", () => {
    for (const trozo of ["<item>", "<item><title>", "<entry ", "<<<<<<", "<![CDATA["]) expect(demora(() => parseFeedItems(llenar(trozo, 600_000))), trozo).toBeLessThan(PLAZO * 2);
    expect(demora(() => stripHtml(llenar("<", 600_000)))).toBeLessThan(PLAZO);
    const [a] = parseFeedItems(`<rss><item><title><![CDATA[Hola &amp; chao]]></title><link>https://a.cl/1</link><pubDate>Sat, 26 Dec 2026 10:00:00 GMT</pubDate><description>&lt;img src="https://a.cl/f.png"&gt;Texto</description><media:thumbnail url="https://a.cl/t.png"/></item></rss>`);
    expect(a).toMatchObject({ title: "Hola & chao", url: "https://a.cl/1", imageUrl: "https://a.cl/t.png", excerpt: "Texto" });
    const [b] = parseFeedItems(`<feed><entry><title>Dos</title><link rel="alternate" href="https://b.cl/2"/><updated>2026-12-26</updated><summary>Algo</summary></entry></feed>`);
    expect(b).toMatchObject({ title: "Dos", url: "https://b.cl/2", publishedAt: "2026-12-26", excerpt: "Algo" });
});

test("una oferta de trabajo enorme o mal cerrada no traba el importador", () => {
    for (const trozo of ["<script ", "<li", "<", "<style>", "</p"]) expect(demora(() => htmlATexto(llenar(trozo, 400_000))), trozo).toBeLessThan(PLAZO * 2);
    expect(htmlATexto("<p>Buscamos</p><ul><li>PHP</li><li>SQL</li></ul><script>x()</script>")).toBe("Buscamos\n• PHP\n• SQL");
});

test("los nombres de la dirección de una cotización se revisan antes de tocar la base o Redis", () => {
    expect(slugsDeCotizacion("naceti", "2026-048-sitio-web")).toEqual({ cliente: "naceti", cotizacion: "2026-048-sitio-web" });
    for (const [c, q] of [["a".repeat(121), "x"], ["a", "x y"], ["../a", "x"], ["a", ""], [{}, "x"], ["a", ["x"]]] as [unknown, unknown][]) expect(slugsDeCotizacion(c, q)).toBeNull();
});

test("cambiar la parte final de una IPv6 cuenta como la misma persona", () => {
    expect(claveUsoIp("2800:300:6000:1::1")).toBe(claveUsoIp("2800:300:6000:1:aaaa:bbbb:cccc:dddd"));
    expect(claveUsoIp("190.1.2.3")).toBe("190.1.2.3");
});

test("por la conexión directa de un juego, nadie puede ahogar a otro con mensajes", () => {
    const cupo = cupoDeMensajes(45, 120);
    let pasan = 0; for (let i = 0; i < 5000; i++) if (cupo(i / 10)) pasan++; // 5.000 mensajes en medio segundo
    expect(pasan).toBeGreaterThanOrEqual(120); expect(pasan).toBeLessThan(150);
    expect(cupo(3000), "se repone solo").toBe(true);
    // Un juego normal (30 por segundo) no pierde ninguno.
    const normal = cupoDeMensajes(); expect(Array.from({ length: 900 }, (_, i) => normal(i * 33.3)).every(Boolean)).toBe(true);
});

test("ningún contador anota la dirección legible de quien visita", () => {
    const archivos = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? (x.name === "generated" ? [] : archivos(`${d}/${x.name}`)) : /\.tsx?$/.test(x.name) ? [`${d}/${x.name}`] : [])), malos: string[] = [];
    // También cuando la clave se arma antes, en una variable: así se escapó una (secureApiEndpoint).
    for (const f of archivos("src")) { const t = readFileSync(f, "utf8"); if (/RateLimit\(/.test(t)) for (const m of t.matchAll(/`[\w-]+:[^`]*`/g)) if (/\$\{(?:[\w.]+\.)?(?:claveUsoIp|claveIp|ipCliente|origenLimite|redLimite|redDe|ip(?:Address|Raw)?)\b/.test(m[0])) malos.push(`${f}: ${m[0].slice(0, 120)}`); }
    expect(malos).toEqual([]); expect(readFileSync("src/proxy.ts", "utf8")).toContain("claveLimiteProxy(huellaDe(");
});
