import { createServer, type Server } from "node:http";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { HAY_ADMIN, sesionDelPanel } from "./panel-entrada";

/**
 * Postulaciones y currículum, de punta a punta con la base de prueba (sembrar-panel.ts + sembrar-empleos.ts).
 * La IA es un servidor falso en 127.0.0.1:8799: el sitio tiene que estar arriba con IA_PANEL_URL=http://127.0.0.1:8799 e IA_PANEL_TOKEN=prueba.
 * Sin las variables ADMIN_PRUEBA_* se salta: nunca contra producción.
 */
test.skip(!HAY_ADMIN, "necesita el admin de prueba sembrado");
test.describe.configure({ mode: "serial" });

const LECTURA = {
    veredicto: "Postula: cubres lo excluyente.", dudas: [{ que: "Kubernetes", porque: "No aparece en tu CV" }], preguntas: ["¿Quién más está en el equipo?"],
    prepara: [{ pregunta: "¿Cómo desplegaste el sistema?", como: "Con el caso de la municipalidad" }], mensaje: "Construí un sistema de permisos en Next.js para una municipalidad.",
    cambios: [
        { donde: "cv", campo: "titulo", despues: "Desarrolladora web full stack", porque: "Es el nombre del cargo" },
        { donde: "e0", campo: "descripcion", despues: "Construí permisos en línea con Next.js, TypeScript y PostgreSQL, desplegados con Docker en Linux.", porque: "Parte por el verbo" },
        { donde: "e0", campo: "descripcion", despues: "Permisos en línea con Kubernetes y Terraform para 5.000 usuarios.", porque: "Suena mejor" },
    ],
};
let ia: Server, ctx: BrowserContext, page: Page;
const pedidos: string[] = [];

test.beforeAll(async ({ browser }) => {
    ia = createServer((req, res) => {
        let cuerpo = ""; req.on("data", (d: Buffer) => (cuerpo += d.toString())).on("end", () => {
            pedidos.push(cuerpo);
            const bien = req.headers.authorization === "Bearer prueba";
            res.writeHead(bien ? 200 : 401, { "Content-Type": "application/json" }).end(bien ? JSON.stringify({ texto: JSON.stringify(LECTURA), modelo: "falso", cortado: false }) : "");
        });
    });
    await new Promise<void>((r) => ia.listen(8799, "127.0.0.1", r));
    ctx = await browser.newContext({ storageState: await sesionDelPanel(browser), viewport: { width: 1280, height: 900 } }); page = await ctx.newPage();
});
test.afterAll(async () => { await ctx?.close(); await new Promise((r) => ia.close(r)); });

test("el resumen dice qué viene, a quién insistir y no recomienda la práctica", async () => {
    await page.goto("/admin/jobs");
    await expect(page.getByRole("link", { name: /Entrevista técnica/ })).toContainText("Acme SpA");
    await expect(page.getByRole("link", { name: /llevan más de 10 días sin novedad/ })).toContainText("Banco Ficticio");
    await expect(page.locator("section[aria-labelledby=buenas]")).toContainText("Senior Backend Engineer");
    await expect(page.locator("section[aria-labelledby=buenas]")).not.toContainText("Practicante");
});

test("análisis: evidencia por requisito, lectura con IA, cambios elegidos y CV adaptado sin tocar el original", async () => {
    await page.goto("/admin/jobs/search");
    await page.getByRole("listitem").filter({ hasText: "Senior Backend Engineer" }).getByRole("link", { name: "Senior Backend Engineer", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Senior Backend Engineer" })).toBeVisible();
    await expect(page.getByRole("listitem").filter({ hasText: "Strong Go or Rust" }).first()).toContainText("Falta");
    await page.getByLabel("Oferta", { exact: true }).selectOption({ label: "Desarrollador Full Stack, Acme SpA" });
    await expect(page.getByRole("heading", { name: "Desarrollador Full Stack" })).toBeVisible();
    await expect(page.getByRole("listitem").filter({ hasText: "Node.js y PostgreSQL" }).first()).toContainText("Municipalidad de Prueba");

    pedidos.length = 0;
    await page.getByRole("button", { name: "Pedir lectura crítica" }).click();
    await expect(page.getByText("Postula: cubres lo excluyente.")).toBeVisible();
    // A la IA no le llegan datos de contacto.
    expect(pedidos).toHaveLength(1);
    for (const dato of ["persona@ejemplo.cl", "0000 0000", "Persona de Prueba"]) expect(pedidos[0]).not.toContain(dato);
    // El cambio que inventa Kubernetes y 5.000 usuarios no se ofrece.
    await expect(page.getByText(/Se descartó un cambio/)).toBeVisible();
    await expect(page.getByText("Kubernetes y Terraform para 5.000")).toHaveCount(0);

    await page.getByLabel("Título", { exact: true }).uncheck();
    await page.getByRole("button", { name: "Crear CV adaptado con 1 cambio" }).click();
    const nuevo = page.getByRole("status").getByRole("link");
    await expect(nuevo).toBeVisible();
    const original = await page.request.get("/api/cv").then((r) => r.json()) as { id: string; name: string; isDefault: boolean }[];
    expect(original).toHaveLength(2);
    const [base, copia] = await Promise.all([original.find((v) => v.isDefault)!, original.find((v) => !v.isDefault)!].map((v) => page.request.get(`/api/cv/${v.id}`).then((r) => r.text())));
    expect(base).toContain("Permisos en línea con Next.js");
    expect(base).not.toContain("Construí permisos en línea");
    expect(copia).toContain("Construí permisos en línea con Next.js");
    expect(copia).not.toContain("Desarrolladora web full stack");
    await nuevo.click();
    await expect(page.getByRole("tab", { name: "Revisión" })).toBeVisible();
});

test("seguimiento: cambia de fase, agenda el paso y guarda la oferta y los postulantes", async () => {
    await page.goto("/admin/jobs/pipeline");
    const fila = page.getByRole("listitem").filter({ hasText: "Banco Ficticio" });
    await fila.getByLabel("Fase de Ingeniero de Ciberseguridad").selectOption("OFFER");
    await expect(fila.getByText("Fase 7 de 8")).toBeAttached();
    await fila.getByRole("heading").getByRole("button").click();
    const d = page.getByRole("dialog");
    await d.getByLabel("Próximo paso").fill("Responder la oferta");
    await d.getByLabel("Cuándo").fill("2027-03-10T10:30");
    await d.getByLabel(/Oferta líquida/).fill("2.300.000");
    await d.getByLabel(/Postulantes/).fill("260");
    await d.getByRole("button", { name: "Guardar" }).click();
    await expect(page.getByText("Guardado", { exact: true })).toBeVisible();
    await d.getByRole("button", { name: "Cerrar", exact: true }).last().click();
    await expect(fila).toContainText("Responder la oferta, el miércoles 10 de marzo a las 10:30");
    await expect(fila).toContainText("Te ofrecen $2.300.000");
    await expect(fila).toContainText("260 postulantes, 64 más");
});

test("agregar una oferta a mano: entiende el sueldo, avisa si no y queda analizada", async () => {
    await page.goto("/admin/jobs/search");
    await page.getByRole("button", { name: "Agregar a mano" }).first().click();
    const d = page.getByRole("dialog");
    await d.getByLabel("Cargo").fill("Desarrolladora Next.js");
    await d.getByLabel("Empresa").fill("Estudio Tres");
    await d.getByLabel("Sueldo, si lo dice").fill("lo que corresponda");
    await d.getByLabel("Texto de la oferta").fill("Requisitos:\n• Next.js y TypeScript\n• PostgreSQL\n• 2 años de experiencia");
    await d.getByRole("button", { name: "Agregar oferta" }).click();
    await expect(page.getByText(/No entendí el sueldo/)).toBeVisible();
    await d.getByLabel("Sueldo, si lo dice").fill("1.950.000 líquidos");
    await d.getByRole("button", { name: "Agregar oferta" }).click();
    await expect(page).toHaveURL(/analysis\?vacancyId=/);
    await expect(page.getByRole("heading", { name: "Desarrolladora Next.js" })).toBeVisible();
    await expect(page.getByText("+50 % frente a tu sueldo de hoy")).toBeVisible();
    await page.goto("/admin/jobs/search");
    await page.getByRole("button", { name: "Quitar Desarrolladora Next.js" }).click();
    await page.getByRole("button", { name: "Quitar", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Desarrolladora Next.js" })).toHaveCount(0);
});

test("sueldos, empresas y aprendizaje guardan lo que marcas", async () => {
    await page.goto("/admin/jobs/sueldos");
    await page.getByLabel("Tu sueldo líquido de hoy").fill("1500000");
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(page.getByText("Guardado", { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("Tu sueldo líquido de hoy")).toHaveValue("1.500.000");

    await page.goto("/admin/jobs/empresas");
    await page.getByRole("button", { name: "Seguir a Northwind Labs" }).click();
    await expect(page.getByRole("button", { name: "Seguir a Northwind Labs" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("region", { name: "Internacionales" })).toContainText("Estados Unidos");

    await page.goto("/admin/jobs/aprender");
    await page.getByRole("button", { name: "Estoy aprendiendo Kubernetes" }).click();
    await expect(page.getByRole("region", { name: "En curso" })).toContainText("Kubernetes");
});

test("currículum: la revisión lleva a la parte que hay que arreglar y las ofertas se miden con esa versión", async () => {
    await page.goto("/admin/cv-editor");
    await page.getByRole("tab", { name: "Revisión" }).click();
    const debil = page.getByRole("listitem").filter({ hasText: "Responsable de la mantención" });
    await expect(debil).toContainText("esconde lo que hiciste");
    await debil.getByRole("button", { name: "Experiencia" }).click();
    await expect(page.getByRole("tab", { name: /Experiencia/ })).toHaveAttribute("aria-selected", "true");
    await page.getByRole("tab", { name: "Ofertas" }).click();
    await expect(page.getByRole("listitem").filter({ hasText: "Acme SpA" })).toContainText("90%");
});

test("una oferta compartida desde el teléfono llega al formulario de importar con su enlace; lo que no es una oferta, no", async () => {
    const enlace = "https://www.linkedin.com/jobs/view/4100000001/?utm_source=share&refId=a%2Bb";
    await page.goto(`/admin/apuntes?texto=${encodeURIComponent(`Mira esta oferta ${enlace}`)}`);
    await page.getByRole("link", { name: "Importarla en Postulaciones" }).click();
    const hoja = page.getByRole("dialog");
    await expect(hoja.getByRole("textbox").first()).toHaveValue(enlace);
    await page.keyboard.press("Escape");
    await expect(hoja).toBeHidden();
    await expect(page).toHaveURL(/\/admin\/jobs\/search$/);

    await page.goto(`/admin/apuntes?texto=${encodeURIComponent("Leer https://ejemplo.cl/nota y javascript:alert(1)")}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: "Importarla en Postulaciones" })).toHaveCount(0);
    await page.goto("/admin/jobs/search?importar=javascript%3Aalert(1)");
    await expect(page.getByRole("dialog").getByRole("textbox").first()).toHaveValue("");
});

test("buscar ofertas propone por dónde partir según el CV y abre con la búsqueda puesta los portales que no dejan buscar", async () => {
    await page.goto("/admin/jobs/portales");
    await expect(page.getByText("Según tu CV principal, puedes partir por:")).toBeVisible();
    const otros = page.getByRole("region", { name: /También puedes buscar en/ });
    for (const n of ["LinkedIn", "Computrabajo", "Laborum", "Indeed"]) await expect(otros.getByRole("link", { name: new RegExp(`^${n}`) })).toHaveAttribute("rel", /noopener/);
    expect(await otros.getByRole("link", { name: /^LinkedIn/ }).getAttribute("href")).toMatch(/^https:\/\/www\.linkedin\.com\/jobs\/search/);
});

for (const ancho of [320, 390, 768]) {
    test(`nada se sale de la pantalla a ${ancho} px`, async () => {
        await page.setViewportSize({ width: ancho, height: 800 });
        for (const r of ["", "/portales", "/search", "/analysis", "/pipeline", "/sueldos", "/empresas", "/aprender"]) {
            await page.goto(`/admin/jobs${r}`);
            expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), r || "/").toBeLessThanOrEqual(0);
        }
    });
}
