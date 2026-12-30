import { createHash } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { exifDeEjemplo } from "../../src/lib/tools/foto-ejemplo";

test.use({ locale: "es-CL", serviceWorkers: "block" }); // si no, el modelo lo entrega el service worker y no pasa por page.route
const RUTA = "/herramientas/ubicar-foto", COMMONS = "https://commons.wikimedia.org/**";

/** Una imagen que el navegador abre de verdad, con o sin los datos de la cámara. */
async function foto(conDatos: boolean) {
    const j = await sharp({ create: { width: 640, height: 480, channels: 3, background: "#7aa2c8" } }).jpeg().toBuffer();
    if (!conDatos) return j;
    const e = Buffer.from(exifDeEjemplo()); return Buffer.concat([j.subarray(0, 2), e, j.subarray(2)]);
}
const suelta = (page: Page, b: Buffer) => page.locator("input[type=file]").first().setInputFiles({ name: "foto.jpg", mimeType: "image/jpeg", buffer: b });
/** El modelo pesa 239 MB: aquí contesta uno de mentira, con candidatos fijos. */
const modelo = (page: Page, lugares: number[], paises: string) => page.route("**/ia/lugar.worker.js**", (r) => r.fulfill({ contentType: "text/javascript", headers: { "Content-Security-Policy": "default-src 'none'" }, body:
    `self.onmessage = (e) => { const l = new Float32Array(${JSON.stringify(lugares)}); self.postMessage({ tipo: "progreso", cargado: 120e6, total: 239e6 }); setTimeout(() => self.postMessage({ tipo: "visto", id: e.data.id, lugares: l, paises: ${JSON.stringify(paises)} }), 300); };` }));

test.beforeEach(async ({ page }) => { await page.route("**/api/analytics**", (r) => r.fulfill({ status: 204 })); });

test("si el archivo guarda el lugar, lo dice con su enlace al mapa", async ({ page }) => {
    await page.route(COMMONS, (r) => r.fulfill({ headers: { "Access-Control-Allow-Origin": "*" }, json: { batchcomplete: true } }));
    await page.goto(RUTA); await suelta(page, await foto(true));
    await expect(page.getByText("-33.43782, -70.65048")).toBeVisible();
    await expect(page.getByRole("link", { name: "Ver en el mapa" })).toHaveAttribute("href", /mlat=-33\.43782&mlon=-70\.65048/);
    await expect(page.getByText("Este archivo no está en Wikimedia Commons.")).toBeVisible();
});

test("a Wikimedia va solo la huella, y vuelve la página de donde salió con su enlace", async ({ page }) => {
    const b = await foto(false), pedidos: { url: string; cuerpo: string | null; referer?: string }[] = [], afuera: string[] = [];
    page.on("request", (r) => { const u = new URL(r.url()); if (/^https?:$/.test(u.protocol) && u.host !== new URL(test.info().project.use.baseURL!).host) afuera.push(u.host); });
    await page.route(COMMONS, (r) => { pedidos.push({ url: r.request().url(), cuerpo: r.request().postData(), referer: r.request().headers().referer }); return r.fulfill({ headers: { "Access-Control-Allow-Origin": "*" }, json: { query: { pages: [{
        title: "File:Ascensor Artillería.jpg", imageinfo: [{ user: "Alguien", descriptionurl: "https://commons.wikimedia.org/wiki/File:Ascensor_Artiller%C3%ADa.jpg", extmetadata: { Artist: { value: "<a href='x'>Ana Prueba</a>" }, LicenseShortName: { value: "CC BY-SA 4.0" }, LicenseUrl: { value: "https://creativecommons.org/licenses/by-sa/4.0" } } }],
        coordinates: [{ lat: -33.0338, lon: -71.6296 }], globalusage: [{ title: "Valparaíso", wiki: "es.wikipedia.org", url: "https://es.wikipedia.org/wiki/Valpara%C3%ADso", ns: "0" }],
    }] } } }); });
    await page.goto(RUTA); await suelta(page, b);
    await expect(page.getByRole("link", { name: "Ascensor Artillería" })).toHaveAttribute("href", "https://commons.wikimedia.org/wiki/File:Ascensor_Artiller%C3%ADa.jpg");
    await expect(page.getByText("De Ana Prueba.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Valparaíso", exact: true })).toHaveAttribute("href", "https://es.wikipedia.org/wiki/Valpara%C3%ADso");
    expect(pedidos).toHaveLength(1);
    expect(new URL(pedidos[0]!.url).searchParams.get("gaisha1")).toBe(createHash("sha1").update(b).digest("hex"));
    expect(pedidos[0]!.cuerpo).toBeNull(); expect(pedidos[0]!.referer).toBeUndefined();
    expect([...new Set(afuera)]).toEqual(["commons.wikimedia.org"]);
});

test("estima la zona: países en palabras, círculo en el mapa y cuánto acierta", async ({ page }) => {
    await page.route(COMMONS, (r) => r.fulfill({ status: 503 }));
    await modelo(page, [-33.04, -71.62, 30, -33.45, -70.66, 29.5, -34.6, -58.38, 27], "CLCLAR");
    await page.goto(RUTA); await suelta(page, await foto(false));
    await expect(page.getByText("No guarda dónde se tomó.")).toBeVisible();
    await expect(page.getByText("Wikimedia Commons no contestó.")).toBeVisible();
    await page.getByRole("button", { name: "Estimar la zona" }).click();
    await expect(page.getByRole("progressbar", { name: "Descarga del modelo" })).toBeVisible();
    await expect(page.getByText("Lo más probable es Chile. También podría ser Argentina.")).toBeVisible();
    await expect(page.locator(".uf-mapa canvas")).toBeVisible();
    await expect(page.getByText(/km de radio\. En \d+ fotos de prueba, el lugar estaba dentro en \d+ de cada 100; en las de Chile, en \d+ de \d+\./)).toBeVisible();
    // La segunda foto ya no pide permiso: el modelo está abajo.
    await suelta(page, await foto(true));
    await expect(page.getByText("Lo más probable es Chile.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Estimar la zona" })).toHaveCount(0);
});

test("si nada distingue el lugar, lo dice y no dibuja un círculo", async ({ page }) => {
    await page.route(COMMONS, (r) => r.fulfill({ status: 503 }));
    await modelo(page, [-33, -71, 20, 48, 2, 20, 35, 139, 20, -26, 28, 20, 40, -100, 20], "CLFRJPZAUS");
    await page.goto(RUTA); await suelta(page, await foto(false));
    await page.getByRole("button", { name: "Estimar la zona" }).click();
    await expect(page.getByText("No lo sé: no veo nada que distinga este lugar de otros.")).toBeVisible();
    await expect(page.locator(".uf-mapa")).toHaveCount(0);
});

test("lo que no es una foto se rechaza con palabras", async ({ page }) => {
    await page.goto(RUTA);
    await page.locator("input[type=file]").first().setInputFiles({ name: "nota.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") });
    await expect(page.getByText("Sirven fotos JPG, PNG, WebP o HEIC.")).toBeVisible();
});

test("la página no puede hablar con nadie más", async ({ request }) => {
    for (const r of [RUTA, "/escritorio/app/ubicar-foto"]) {
        const c = (await request.get(r)).headers()["content-security-policy"] ?? "";
        expect(c.split(";").map((x) => x.trim()).find((x) => x.startsWith("connect-src"))).toBe("connect-src 'self' blob: https://commons.wikimedia.org");
        expect(c).toContain("img-src 'self' data: blob:;");
    }
});

test("el ejemplo es la copia exacta de Commons: su huella es la que allá se busca", async ({ page }) => {
    const huellas: (string | null)[] = [];
    await page.route(COMMONS, (r) => { huellas.push(new URL(r.request().url()).searchParams.get("gaisha1")); return r.fulfill({ headers: { "Access-Control-Allow-Origin": "*" }, json: { batchcomplete: true } }); });
    await page.goto(RUTA); await page.getByRole("button", { name: "Probar con un ejemplo" }).click();
    await expect(page.getByRole("img", { name: "Vista previa de santiago.jpeg" })).toBeVisible();
    await expect.poll(() => huellas).toEqual(["a7df886f2c0c975210e4ade13c713132d3ba6968"]);
    await expect(page.getByRole("button", { name: "Probar con un ejemplo" })).toHaveCount(0);
});
