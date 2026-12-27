import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { categoriaPorId, type Edicion } from "../../src/lib/indice/calculos";
import { CASOS_IA } from "../../src/lib/ia";
import { JUEGOS } from "../../src/lib/juegos";

const EDICION = JSON.parse(readFileSync("src/data/indice/2026-12.json", "utf8")) as Edicion;
const ficha = (s: Edicion["sitios"][number]) => `/indice-web-chilena/${categoriaPorId(s.categoria)!.ruta}/${s.slug}`;

/** Lo que recibe un buscador: el HTML del servidor, sin ejecutar nada. */
test("cada juego y cada caso de IA lleva un solo título principal", async ({ request }) => {
    for (const ruta of [...JUEGOS.map((j) => `/juegos/${j.slug}`), ...CASOS_IA.map((c) => `/ia/${c.slug}`), "/ia/guardado"]) {
        const html = await (await request.get(ruta)).text();
        expect((html.match(/<h1[\s>]/g) ?? []).length, ruta).toBe(1);
    }
});

/** Google corta cerca de los 60 y los 160 caracteres. Las fichas del índice quedan fuera: el nombre de la institución manda. */
test("el título y la descripción caben en el buscador", async ({ request }) => {
    const xml = await (await request.get("/sitemap.xml")).text(), sin = (s = "") => s.replace(/&#x27;|&quot;|&amp;/g, "'");
    const rutas = [...xml.matchAll(/<loc>([^<]*)/g)].map((m) => new URL(m[1]!).pathname).filter((r) => !/^\/indice-web-chilena\/[^/]+\//.test(r));
    expect(rutas.length).toBeGreaterThan(100);
    const largas: string[] = [];
    for (const ruta of rutas) {
        const html = await (await request.get(ruta)).text();
        const titulo = sin(html.match(/<title>([^<]*)/)?.[1]), descripcion = sin(html.match(/<meta name="description" content="([^"]*)/)?.[1]);
        if (!titulo || titulo.length > 62 || !descripcion || descripcion.length > 165) largas.push(`${ruta}: ${titulo.length} y ${descripcion.length}`);
    }
    expect(largas).toEqual([]);
});

test("una ficha sin nota pide no indexarse y no va en el sitemap; una con nota, sí", async ({ request }) => {
    const sin = EDICION.sitios.find((s) => s.estado !== "medido")!, con = EDICION.sitios.find((s) => s.estado === "medido")!;
    const xml = await (await request.get("/sitemap.xml")).text();
    expect(xml).not.toContain(`${ficha(sin)}<`);
    expect(xml).toContain(`${ficha(con)}<`);
    expect(await (await request.get(ficha(sin))).text()).toMatch(/<meta name="robots" content="noindex, follow"/);
    expect(await (await request.get(ficha(con))).text()).not.toMatch(/<meta name="robots" content="noindex/);
});

test("la boleta y el sueldo traen sus cifras en el HTML, y la tabla cabe en un teléfono", async ({ page, request }) => {
    const boleta = await (await request.get("/herramientas/boleta-honorarios")).text();
    for (const cifra of ["$847.500", "$840.000"]) expect(boleta).toContain(cifra);
    expect(await (await request.get("/herramientas/sueldo-liquido")).text()).toContain("De bruto a líquido, por monto");
    for (const [ruta, id] of [["boleta-honorarios", "tc-boleta"], ["sueldo-liquido", "tc-sueldo"]] as const) for (const width of [320, 390, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(`/herramientas/${ruta}`);
        const tabla = page.locator(`section[aria-labelledby="${id}"] table`);
        await expect(tabla).toBeVisible();
        const r = await tabla.evaluate((t) => ({ sobra: t.scrollWidth - t.parentElement!.clientWidth, pagina: document.documentElement.scrollWidth - innerWidth, cortadas: [...t.querySelectorAll("td, tbody th")].filter((c) => c.getClientRects().length > 1 || (c as HTMLElement).offsetHeight > 60).length }));
        expect(r, `${ruta} a ${width}`).toEqual({ sobra: 0, pagina: 0, cortadas: 0 });
    }
});

test("cada herramienta lleva al servicio que le corresponde, y la IA al suyo", async ({ request }) => {
    for (const [ruta, servicio] of [["/herramientas/json", "herramientas-web"], ["/herramientas/codigo-barras", "tienda-online"], ["/ia/boleta", "inteligencia-artificial"]] as const) {
        expect(await (await request.get(ruta)).text(), ruta).toContain(`href="/servicios/${servicio}"`);
    }
});

test("la lista de DMARC se lee sin JavaScript, se filtra y cabe en un teléfono", async ({ page, request }) => {
    const html = await (await request.get("/indice-web-chilena/dmarc")).text();
    expect((html.match(/href="\/indice-web-chilena\/municipalidades\//g) ?? []).length).toBeGreaterThan(300);
    expect(html).toMatch(/<title>DMARC en Chile: qué municipalidades protegen su correo/);
    await page.setViewportSize({ width: 360, height: 760 });
    await page.goto("/indice-web-chilena/dmarc");
    const filas = page.locator("#ix-tabla-dmarc tbody tr:visible"), todas = await filas.count();
    // La fila entera lleva a la ficha: también tocando a la derecha, donde no hay enlace a la vista.
    expect(await filas.first().evaluate((f) => { f.scrollIntoView({ block: "center", behavior: "instant" }); const r = f.getBoundingClientRect(); return document.elementFromPoint(r.right - 6, r.top + r.height / 2)?.closest("a")?.getAttribute("href") ?? ""; })).toMatch(/\/municipalidades\//);
    await page.getByLabel("Filtrar por nombre o región").fill("tarapacá");
    await expect.poll(() => filas.count()).toBeLessThan(10);
    expect(todas).toBeGreaterThan(300);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    expect(await page.locator("#ix-tabla-dmarc").evaluate((t) => t.scrollWidth - t.parentElement!.clientWidth)).toBeLessThanOrEqual(0);
});

test("las imágenes de los menús declaran la proporción que tienen", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/como-se-hizo");
    const malas = await page.locator("img.nb-lamina.de-dia").evaluateAll((is) => Promise.all(is.map(async (i) => {
        const im = new Image(); im.src = (i as HTMLImageElement).src; await im.decode();
        const dice = Number(i.getAttribute("width")) / Number(i.getAttribute("height")), es = im.naturalWidth / im.naturalHeight;
        return Math.abs(dice - es) > 0.02 ? `${im.src}: dice ${dice}, es ${es}` : "";
    })));
    expect(malas.length).toBeGreaterThan(2);
    expect(malas.filter(Boolean)).toEqual([]);
});
