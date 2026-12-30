import { expect, test } from "@playwright/test";
import { SERVICIOS } from "../../src/lib/servicios";

/**
 * Páginas de servicio: una por servicio de la portada. Cada una dice qué se hace y para quién en su primer párrafo (en el HTML
 * del servidor: lo que leen las IA), y enseguida muestra su caso real.
 * Nada inventado: sin precios ni plazos que el titular no haya dado; las cifras del caso llevan fecha y fuente.
 */
const ld = (html: string) => [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)].flatMap((m) => [JSON.parse(m[1]!)].flat());

test("cuatro servicios: lo difícil de copiar va primero", () => {
    expect(SERVICIOS.map((s) => s.slug)).toEqual(["sistemas-internos", "inteligencia-artificial", "tienda-online", "herramientas-web"]);
});

for (const s of SERVICIOS) {
    test(`${s.slug}: responde la pregunta en su primer párrafo, sin esperar al JavaScript`, async ({ browser }) => {
        const ctx = await browser.newContext({ javaScriptEnabled: false });
        const page = await ctx.newPage();
        await page.goto(`/servicios/${s.slug}`);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(s.titulo);
        const respuesta = await page.locator(".sv-respuesta").innerText();
        expect(respuesta).toContain("Nicoholas Lopetegui");
        expect(respuesta).toContain("Chile");
        await ctx.close();
    });

    test(`${s.slug}: Service del autor y sus preguntas frecuentes, iguales a las que se ven`, async ({ page, request }) => {
        const html = await (await request.get(`/servicios/${s.slug}`)).text();
        const bloques = ld(html);
        const servicio = bloques.find((b) => b["@type"] === "Service");
        expect(servicio.provider["@id"]).toMatch(/\/#person$/);
        expect(servicio.areaServed.name).toBe("Chile");
        const faq = bloques.find((b) => b["@type"] === "FAQPage");
        expect(faq.mainEntity).toHaveLength(s.faq.length);
        expect(html).toMatch(new RegExp(`<link rel="canonical" href="https://devnico.cl/servicios/${s.slug}"`));
        await page.goto(`/servicios/${s.slug}`);
        await expect(page.locator(".sv-faq details")).toHaveCount(s.faq.length);
    });

    test(`${s.slug}: sin precios ni plazos inventados, y el caso con fecha y fuente`, async ({ page }) => {
        await page.goto(`/servicios/${s.slug}`);
        const texto = await page.locator("main").innerText();
        expect(texto).not.toMatch(/\$\s?\d|\d+([.,]\d+)?\s?UF\b|\d+\s?(semanas|días|meses)\b/);
        if (s.caso.medidas.length) expect(texto).toMatch(/Lighthouse[\s\S]*\d{2}-\d{2}-\d{4}/);
    });
}

test("el índice de servicios lleva a cada uno", async ({ page }) => {
    await page.goto("/servicios");
    // Cada fila es un enlace con el nombre del servicio y lo que se gana, dicho para una persona.
    for (const s of SERVICIOS) await expect(page.locator(".sv-filas a", { hasText: s.nombre })).toHaveAttribute("href", `/servicios/${s.slug}`);
    await expect(page.locator("main")).not.toContainText("¿Quién");
    // Quien termina la lista tiene el paso siguiente ahí mismo, y no solo en la barra.
    await expect(page.locator("main").getByRole("link", { name: "Cuéntame qué necesitas" })).toHaveAttribute("href", "/contacto#hablemos-nuevo");
});

test("lo primero después de la respuesta es el caso real, con sus pantallas", async ({ page }) => {
    for (const s of SERVICIOS) {
        await page.goto(`/servicios/${s.slug}`);
        expect(await page.locator("main > section").evaluateAll((l) => l.map((x) => x.id)), s.slug).toEqual(expect.arrayContaining(["inicio", "sv-caso"]));
        // En sistemas internos hay uno que se puede usar, y va antes que las capturas del caso.
        const orden = s.slug === "sistemas-internos" ? ["sv-pruebalo", "sv-caso"] : ["sv-caso"];
        expect((await page.locator("main > section").evaluateAll((l) => l.map((x) => x.id))).slice(1, 1 + orden.length), s.slug).toEqual(orden);
        const foto = page.locator(".sv-capturas img").first(); await foto.scrollIntoViewIfNeeded();
        await expect.poll(() => foto.evaluate((e: HTMLImageElement) => e.naturalWidth), { message: s.slug }).toBeGreaterThan(300);
        if (s.slug === "sistemas-internos") { await expect(foto).toHaveAttribute("alt", /datos inventados/); await expect(page.locator("#sv-caso")).toContainText("datos inventados"); }
    }
});

test("desde la portada: la barra lleva a Servicios y cada opción del hero a su servicio", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await expect(page.getByRole("navigation", { name: "Secciones" }).getByRole("link", { name: "Servicios", exact: true })).toHaveAttribute("href", "/servicios");
    const tabs = page.getByRole("tablist", { name: "Lo que construyo" });
    // De izquierda a derecha, como están los locales en la esquina. Parte elegida la oficina.
    await expect(tabs.getByRole("tab", { selected: true })).toHaveText("Sistemas internos");
    for (const [k, slug] of ["tienda-online", "sistemas-internos", "herramientas-web"].entries()) {
        await tabs.getByRole("tab").nth(k).click();
        await expect(page.locator(".elige-ejemplo a")).toHaveAttribute("href", `/servicios/${slug}`);
    }
});

test("el caso real cambia de celular a escritorio y deja todas las cifras a mano", async ({ page }) => {
    const s = SERVICIOS.find((x) => x.slug === "tienda-online")!;
    await page.goto(`/servicios/${s.slug}`);
    const caso = page.locator("#sv-caso");
    await caso.scrollIntoViewIfNeeded();
    const celular = s.caso.medidas.find((m) => m.dispositivo === "celular")!, escritorio = s.caso.medidas.find((m) => m.dispositivo === "escritorio")!;
    await expect(caso.getByRole("button", { name: "En celular" })).toHaveAttribute("aria-pressed", "true");
    await expect(caso.locator(`progress[aria-label^="Rendimiento"]`)).toHaveAttribute("value", String(celular.rendimiento));
    await caso.getByRole("button", { name: "En escritorio" }).click();
    await expect(caso.locator(`progress[aria-label^="Rendimiento"]`)).toHaveAttribute("value", String(escritorio.rendimiento));
    // La tabla con todo queda en el HTML (para quien lee sin mirar los anillos).
    await caso.getByText("Todas las cifras").click();
    await expect(caso.locator("table tbody tr")).toHaveCount(s.caso.medidas.length);
});

test("se llega desde todo el sitio: barra, pie, sitemap y llms.txt", async ({ page, request }) => {
    await page.goto("/sobre-mi");
    await expect(page.getByRole("navigation", { name: "Secciones" }).getByRole("link", { name: "Servicios", exact: true })).toHaveAttribute("href", "/servicios");
    await expect(page.locator("footer").getByRole("link", { name: "Servicios" })).toHaveAttribute("href", "/servicios");
    const sitemap = await (await request.get("/sitemap.xml")).text();
    const llms = await (await request.get("/llms.txt")).text();
    for (const ruta of ["/servicios", ...SERVICIOS.map((s) => `/servicios/${s.slug}`)]) {
        expect(sitemap, ruta).toContain(`<loc>https://devnico.cl${ruta}</loc>`);
        if (ruta !== "/servicios") expect(llms, ruta).toContain(`https://devnico.cl${ruta}`);
    }
});
