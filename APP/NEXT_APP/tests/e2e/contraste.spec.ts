import { expect, test } from "@playwright/test";

/**
 * Contraste de cada texto contra el fondo que le toca, en claro y en oscuro. Nació al encontrar textos lila y verde
 * claro, pensados para fondo negro, ilegibles en el tema claro. Los que van sobre un dibujo o una foto no se miden.
 */
const medir = () => {
    const lienzo = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    lienzo.canvas.width = lienzo.canvas.height = 1;
    type Rgb = [number, number, number];
    const rgba = (color: string): [...Rgb, number] => {
        lienzo.clearRect(0, 0, 1, 1); lienzo.fillStyle = "#000"; lienzo.fillStyle = color; lienzo.fillRect(0, 0, 1, 1);
        const d = lienzo.getImageData(0, 0, 1, 1).data;
        return [d[0], d[1], d[2], d[3] / 255];
    };
    const sobre = (a: [...Rgb, number], f: Rgb) => [0, 1, 2].map((i) => a[i] * a[3] + f[i] * (1 - a[3])) as Rgb;
    const luz = (c: Rgb) => { const [r, g, b] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const pagina = rgba(getComputedStyle(document.querySelector(".viva") ?? document.body).backgroundColor);
    const base: Rgb = pagina[3] > 0.9 ? [pagina[0], pagina[1], pagina[2]] : [rgba(getComputedStyle(document.body).backgroundColor)].map(([r, g, b]) => [r, g, b] as Rgb)[0];
    const malos = new Set<string>();
    const textos = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (textos.nextNode()) {
        const texto = textos.currentNode.textContent!.trim(), e = textos.currentNode.parentElement;
        if (texto.length < 2 || !e || e.closest("script, style, noscript, svg, canvas, [aria-hidden=true], [inert], :disabled, [aria-disabled=true]")) continue;
        if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
        const caja = e.getBoundingClientRect();
        if (caja.width < 3 || caja.height < 3) continue;
        const capas: [...Rgb, number][] = [];
        let dibujo = false, opacidad = 1;
        for (let n: Element | null = e; n; n = n.parentElement) opacidad *= Number(getComputedStyle(n).opacity);
        for (let n: Element | null = e; n; n = n.parentElement) {
            const estilo = getComputedStyle(n);
            if (estilo.backgroundImage !== "none") { dibujo = true; break; }
            // La barra pinta su fondo con un ::before que la cubre entera: cuenta como suyo.
            const antes = getComputedStyle(n, "::before"), caja = n.getBoundingClientRect();
            const cubre = antes.content !== "none" && antes.position === "absolute" && parseFloat(antes.width) >= caja.width - 1 && parseFloat(antes.height) >= caja.height - 1;
            const c = cubre && rgba(antes.backgroundColor)[3] > 0 ? rgba(antes.backgroundColor) : rgba(estilo.backgroundColor);
            if (c[3] > 0) capas.push(c);
            if (c[3] > 0.99) break;
        }
        if (dibujo) continue;
        const fondo = capas.reverse().reduce((f, c) => sobre(c, f), base);
        const [r, g, az, alfa] = rgba(getComputedStyle(e).color);
        const a = luz(sobre([r, g, az, alfa * opacidad], fondo)), b = luz(fondo), k = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        if (k < 4.5) malos.add(`${k.toFixed(1)} «${texto.slice(0, 50)}»`);
    }
    return [...malos];
};

for (const tema of ["light", "dark"] as const) test(`todo texto de las herramientas y sus guías se lee en ${tema === "light" ? "claro" : "oscuro"}`, async ({ browser, request }) => {
    test.setTimeout(180_000);
    const mapa = await (await request.get("/sitemap.xml")).text();
    const rutas = [...mapa.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname).filter((r) => /^\/(herramientas|servicios|ar|3d)/.test(r));
    expect(rutas.length).toBeGreaterThan(40);
    const contexto = await browser.newContext({ colorScheme: tema, reducedMotion: "reduce" });
    const fallas: string[] = [];
    try {
        await Promise.all([0, 1, 2].map(async (hilo) => {
            const page = await contexto.newPage();
            for (const ruta of rutas.filter((_, i) => i % 3 === hilo)) {
                await page.goto(ruta, { waitUntil: "load" });
                await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
                for (const m of await page.evaluate(medir)) fallas.push(`${ruta}: ${m}`);
            }
        }));
    } finally { await contexto.close(); }
    expect(fallas).toEqual([]);
});
