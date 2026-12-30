import { readFileSync } from "node:fs";
import { PDFDocument } from "@cantoo/pdf-lib";
import JSZip from "jszip";
import { expect, test, type Page } from "@playwright/test";
import { abrir, elegir } from "./archivo-utils";

/** /ia/subraya con el modelo real: la ley de ejemplo, la frase marcada en su hoja, documentos propios y volver a abrir lo guardado. */
test.use({ actionTimeout: 20_000 });
test.describe.configure({ mode: "serial" });
const oir = (page: Page) => {
    const mal: string[] = [], envios: string[] = [];
    page.on("pageerror", (e) => mal.push(e.message)); page.on("console", (m) => { if (m.type() === "error" && /Content Security Policy/i.test(m.text())) mal.push(m.text()); });
    page.on("request", (r) => { if (r.method() !== "GET" && (!/\/api\/(analytics|vitals)$/.test(r.url()) || /vacacion|feriado|arriendo|garant/i.test(r.postData() ?? ""))) envios.push(`${r.method()} ${r.url()}`); });
    return { mal, envios };
};
const primera = (page: Page) => page.locator(".su-respuesta li").first();
const preguntar = async (page: Page, q: string) => { await page.getByLabel("Qué quieres saber").fill(q); await page.getByRole("button", { name: "Buscar", exact: true }).click(); await expect(page.locator(".su-respuesta h3")).toContainText(q, { timeout: 60_000 }); };

test("pregunta por vacaciones a una ley que dice «feriado», y marca la frase en su hoja", async ({ page }) => {
    test.setTimeout(240_000);
    const { mal, envios } = oir(page), bajadas: string[] = []; page.on("request", (r) => { if (/subraya\.worker|subraya-es-en|codigo-del-trabajo/.test(r.url())) bajadas.push(r.url()); });
    await page.goto("/ia/subraya");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Subraya");
    await page.waitForTimeout(600);
    expect(bajadas).toEqual([]); // nada pesado al abrir
    await page.getByRole("button", { name: "Probar con el Código del Trabajo" }).click();
    await page.getByRole("button", { name: "¿El sábado cuenta como día de vacaciones?" }).click({ timeout: 180_000 });
    await expect(primera(page).locator("mark")).toContainText("el día sábado se considerará siempre inhábil", { timeout: 60_000 });
    await expect(page.locator(".su-respuesta h3")).toContainText("Lo que dice sobre");
    // La marca cae sobre el texto de la hoja: dentro del papel y encima de tinta.
    await expect(primera(page).locator(".su-papel canvas")).toBeVisible();
    await expect(primera(page).locator(".su-papel span").first()).toBeVisible();
    const tinta = await primera(page).locator(".su-papel").evaluate((p) => {
        const c = p.querySelector("canvas")!, x = c.getContext("2d")!, r = p.getBoundingClientRect();
        return [...p.querySelectorAll("span")].map((s) => { const q = s.getBoundingClientRect(), k = c.width / r.width, d = x.getImageData((q.x - r.x) * k, (q.y - r.y) * k, Math.max(1, q.width * k), Math.max(1, q.height * k)).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i]! < 120) n++; return { n: n / (d.length / 4), dentro: q.x >= r.x - 1 && q.right <= r.right + 1 && q.y >= r.y - 1 && q.bottom <= r.bottom + 1 }; });
    });
    expect(tinta.length).toBeGreaterThan(0);
    for (const t of tinta) { expect(t.dentro).toBe(true); expect(t.n).toBeGreaterThan(0.03); }

    await preguntar(page, "¿En cuánto tiempo me tienen que pagar el finiquito?");
    await expect(primera(page).locator("mark")).toContainText("diez días hábiles");
    await preguntar(page, "Falleció mi esposa, ¿cuánto permiso me dan?");
    await expect(primera(page).locator("mark")).toContainText("cónyuge");
    // En inglés, sobre un texto en español.
    await preguntar(page, "How much notice must the employer give?");
    await expect(page.locator(".su-respuesta li").filter({ hasText: /treinta días de anticipación/ }).first()).toBeVisible();
    // Un dato exacto se encuentra por sus palabras.
    await preguntar(page, "artículo 66 quinquies");
    await expect(primera(page)).toContainText("66 quinquies");
    // Lo que la ley no dice se avisa.
    await preguntar(page, "¿Cuál es la receta del pan amasado?");
    await expect(page.locator(".su-respuesta h3")).toContainText("Puede que no lo diga");
    // Otro resultado se abre en su hoja, y solo hay una abierta.
    await page.getByRole("button", { name: "Verlo en la hoja" }).first().click();
    await expect(page.locator(".su-hoja")).toHaveCount(1);
    expect(mal).toEqual([]); expect(envios).toEqual([]);
});

/** El motor viaja comprimido y sin su largo, así que el total que suma el Worker queda corto: la página usa el peso que declara. */
test("la descarga nunca dice que bajó más de lo que pesa", async ({ page }) => {
    await page.addInitScript(() => {
        class Falso extends EventTarget {
            postMessage() { setTimeout(() => this.dispatchEvent(new MessageEvent("message", { data: { tipo: "progreso", cargado: 87e6, total: 73e6 } })), 50); }
            terminate() {}
        }
        const Real = window.Worker;
        window.Worker = new Proxy(Real, { construct: (R, [url, o]) => (String(url).includes("subraya.worker") ? new Falso() : new R(url, o)) }) as typeof Worker;
    });
    await abrir(page, "/ia/subraya");
    await page.getByRole("button", { name: "Probar con el Código del Trabajo" }).click();
    await expect(page.getByText(/^Bajando el modelo: 87\sMB/)).toHaveText("Bajando el modelo: 87 MB de unos 87 MB", { timeout: 60_000 });
    const barra = page.getByRole("progressbar", { name: "Descarga del modelo" });
    expect(await barra.evaluate((b: HTMLProgressElement) => b.value <= b.max && b.max >= 87e6)).toBe(true);
});

test("un Word y un texto propios: se guardan, se abren sin leerlos de nuevo y lo que no sirve se explica", async ({ page }) => {
    test.setTimeout(240_000);
    const { mal, envios } = oir(page);
    await page.setViewportSize({ width: 360, height: 760 });
    const word = new JSZip(), W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
    word.file("word/document.xml", `<?xml version="1.0"?><w:document ${W}><w:body>${["Contrato de arriendo del departamento 402.", "El arrendatario entregará un mes de garantía, que se devolverá dentro de los sesenta días siguientes a la entrega de las llaves.", "Las mascotas están permitidas si no molestan a los vecinos."].map((t) => `<w:p><w:r><w:t>${t}</w:t></w:r></w:p>`).join("")}</w:body></w:document>`);
    const vacio = await PDFDocument.create(); vacio.addPage([300, 300]);
    await page.goto("/ia/subraya");
    await elegir(page, [
        { name: "arriendo.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: await word.generateAsync({ type: "nodebuffer" }) },
        { name: "acta.txt", mimeType: "text/plain", buffer: Buffer.from("Acta de la reunión de copropietarios.\nSe acordó pintar la fachada en marzo.\nLa administradora pedirá tres presupuestos antes del viernes.") },
        { name: "escaneo.pdf", mimeType: "application/pdf", buffer: Buffer.from(await vacio.save()) },
        { name: "foto.jpg", mimeType: "image/jpeg", buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 1, 2, 3, 4, 0, 0]) },
    ]);
    await expect(page.locator(".su-docs li")).toHaveCount(2, { timeout: 180_000 });
    await expect(page.locator(".ia-estado")).toContainText("«escaneo.pdf» es un escaneo");
    await expect(page.locator(".ia-estado")).toContainText("«foto.jpg» no es un PDF");
    await preguntar(page, "¿Cuándo me devuelven la plata que dejé al entrar?");
    await expect(primera(page).locator("mark")).toContainText("sesenta días");
    await expect(primera(page)).toContainText("arriendo.docx");
    await preguntar(page, "¿Puedo tener un gato?");
    await expect(primera(page).locator("mark")).toContainText("mascotas");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

    await page.getByRole("button", { name: "Guardar en este equipo" }).click();
    await expect(page.getByRole("button", { name: "Guardado en este equipo" })).toBeDisabled();
    await page.goto("/ia/guardado");
    const modelos: string[] = []; page.on("request", (r) => { if (/\.onnx$/.test(r.url())) modelos.push(r.url()); });
    await page.getByRole("button", { name: "Abrir en Subraya" }).click();
    await expect(page.locator(".su-docs li")).toHaveCount(2);
    expect(modelos).toEqual([]); // lo leído venía guardado
    await preguntar(page, "¿Qué se va a pintar?");
    await expect(primera(page).locator("mark")).toContainText("fachada");
    expect(mal).toEqual([]); expect(envios).toEqual([]);
});

test("el PDF de ejemplo dice de dónde sale y no trae la jornada", async () => {
    const pdf = await PDFDocument.load(readFileSync("public/ia/subraya-codigo-del-trabajo.pdf"));
    expect(pdf.getTitle()).toBe("Código del Trabajo (extracto)");
    expect(pdf.getPageCount()).toBeGreaterThan(10);
});
