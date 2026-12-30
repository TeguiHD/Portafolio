import { expect, test, type Page } from "@playwright/test";
import type { RevisionDominio } from "../../src/lib/tools/dominio-revision";

test.use({ serviceWorkers: "block" });
const RUTA = "/indice-web-chilena/revisa-tu-sitio";
const HALLADO: RevisionDominio = {
    dominio: "ejemplo.cl", existe: true, preguntados: 80, sinRespuesta: 2,
    correo: { respuesta: "abierto", lineas: [{ nombre: "_dmarc.ejemplo.cl", valor: "v=DMARC1; p=none; rua=mailto:postmaster@ejemplo.cl", nota: "Pon un correo tuyo que exista." }], filas: [{ id: "dmarc", nombre: "Qué hacer con los correos falsos (DMARC)", estado: "falta", texto: "No tiene." }, { id: "spf", nombre: "Quién puede enviar por ti (SPF)", estado: "bien", texto: "Tiene la lista y la cierra." }, { id: "dkim", nombre: "Firma de tus correos (DKIM)", estado: "no hallada", texto: "No la hallé." }, { id: "dnssec", nombre: "DNSSEC", estado: "sin datos", texto: "No se pudo leer." }] },
    parecidos: [{ dominio: "ejemplo.com", motivo: "otra terminación", mismosServidores: false }, { dominio: "ejmplo.cl", motivo: "falta una letra", mismosServidores: true }],
};
async function revisa(page: Page, dominio: { status?: number; json: unknown }) {
    await page.route("**/api/indice/revisar", (r) => r.fulfill({ status: 502, json: { error: "El sitio no respondió." } }));
    await page.route("**/api/tools/dominio", (r) => r.fulfill(dominio));
    await page.goto(RUTA); await page.getByLabel("Dirección del sitio").fill("ejemplo.cl"); await page.getByRole("button", { name: "Revisar", exact: true }).click();
}
test("aunque el sitio no abra, dice si pueden usar tu nombre y qué parecidos existen", async ({ page }) => {
    await revisa(page, { json: HALLADO });
    await expect(page.getByText("El sitio no respondió.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "¿Pueden mandar correos en tu nombre?" })).toBeVisible();
    await expect(page.getByText("Sí. ejemplo.cl no pide frenar los correos falsos.")).toBeVisible();
    const parecidos = page.locator(".ix-parecidos li"); await expect(parecidos).toHaveCount(2);
    await expect(parecidos.nth(1)).toContainText("puede ser tuyo");
    // Un parecido puede ser peligroso: se nombra, no se enlaza.
    await expect(page.locator(".ix-parecidos a")).toHaveCount(0);
    await expect(page.locator(".ix-nombre")).not.toContainText(/estafa|peligros|falso dominio/i);
    await expect(page.getByText("2 no contestaron.")).toBeVisible();
});
test("un dominio que no existe, uno que no contesta y un tope de visitas se dicen con sus palabras", async ({ page }) => {
    const nada = { ...HALLADO, correo: null, parecidos: [], preguntados: 0, sinRespuesta: 0 };
    for (const [d, dice] of [[{ json: { ...nada, existe: false } }, "ejemplo.cl no existe en el DNS."], [{ json: { ...nada, existe: null } }, "no contestó"], [{ status: 429, json: { error: "Ya revisaste varios dominios seguidos." } }, "varios dominios seguidos"]] as const) {
        await page.unrouteAll(); await revisa(page, d); await expect(page.locator(".ix-nombre")).toContainText(dice);
    }
});
test("cabe en 320 px con nombres largos", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await revisa(page, { json: { ...HALLADO, parecidos: [{ dominio: "un-nombre-muy-largo-para-una-empresa-que-vende-de-todo.com", motivo: "otra terminación", mismosServidores: false }] } });
    await expect(page.locator(".ix-parecidos li")).toBeVisible();
    // Una cosa debajo de otra y a todo el ancho: la portada pone sus secciones en fila y la lista salía aplastada.
    for (const ancho of [320, 1280]) { await page.setViewportSize({ width: ancho, height: 800 }); expect(await page.locator(".ix-nombre section").evaluateAll((s) => s.every((x) => { const h = [...x.children].map((e) => e.getBoundingClientRect()); return h.every((r, i) => !i || (r.top >= h[i - 1]!.bottom - 1 && Math.abs(r.left - h[0]!.left) < 2)); }))).toBe(true); }
    await page.setViewportSize({ width: 320, height: 640 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});
test("las búsquedas de Google van escritas con el dominio revisado y toda la fila es el enlace", async ({ page }) => {
    await revisa(page, { json: HALLADO }); const l = page.locator(".ix-buscar a"); await expect(l).toHaveCount(4);
    const q = await l.evaluateAll((a) => a.map((x) => new URL((x as HTMLAnchorElement).href).searchParams.get("q")!)); expect(q[0]).toMatch(/^site:ejemplo\.cl \(filetype:pdf OR /); expect(q[3]).toBe('"ejemplo.cl" -site:ejemplo.cl');
    for (const a of await l.all()) { await expect(a).toHaveAttribute("rel", "noopener noreferrer"); expect((await a.boundingBox())!.height).toBeGreaterThanOrEqual(44); }
});
