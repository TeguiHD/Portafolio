import { expect, test, type Page } from "@playwright/test";
import { PDFDocument } from "@cantoo/pdf-lib";
import JSZip from "jszip";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { entrar, ventanaDe } from "./escritorio-ayudas";

const RUTA = "/herramientas/editar-word", W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const TIPO = "application/vnd.openxmlformats-officedocument.wordprocessingml", DE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const MIME = `${TIPO}.document`;
const parrafo = (t: string, extra = "") => `<w:p>${extra}<w:r><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`;

/** Un Word chico armado a mano, con encabezado, un estilo propio y una parte que el editor no conoce. */
async function word(cuerpo: string, o: { partes?: Record<string, string | Buffer>; relaciones?: string; tipos?: string } = {}) {
    const z = new JSZip(), X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    z.file("[Content_Types].xml", `${X}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="${TIPO}.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${TIPO}.styles+xml"/><Override PartName="/word/header1.xml" ContentType="${TIPO}.header+xml"/>${o.tipos ?? ""}</Types>`);
    z.file("_rels/.rels", `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${DE}/officeDocument" Target="word/document.xml"/></Relationships>`);
    z.file("word/_rels/document.xml.rels", `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${DE}/styles" Target="styles.xml"/><Relationship Id="rId2" Type="${DE}/header" Target="header1.xml"/><Relationship Id="rId3" Type="${DE}/customXml" Target="../customXml/item1.xml"/>${o.relaciones ?? ""}</Relationships>`);
    z.file("word/styles.xml", `${X}<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="22"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Cargo"><w:name w:val="Cargo"/><w:basedOn w:val="Normal"/><w:rPr><w:i/></w:rPr></w:style></w:styles>`);
    z.file("word/header1.xml", `${X}<w:hdr ${W}>${parrafo("Junta de vecinos N.º 12")}</w:hdr>`);
    z.file("customXml/item1.xml", "<ficha><folio>8841</folio></ficha>");
    z.file("word/document.xml", `${X}<w:document ${W}><w:body>${cuerpo}<w:sectPr><w:headerReference w:type="default" r:id="rId2"/><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1417" w:right="1417" w:bottom="1417" w:left="1417" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`);
    for (const [n, d] of Object.entries(o.partes ?? {})) z.file(n, d);
    return { name: "acta.docx", mimeType: MIME, buffer: await z.generateAsync({ type: "nodebuffer" }) };
}
const ACTA = `${parrafo("Acta de la reunión")}${parrafo("Asisten 14 personas.", '<w:pPr><w:pStyle w:val="Cargo"/></w:pPr>')}${parrafo("Se aprueba el arreglo de la multicancha.")}`;
const documento = async (b: Buffer) => (await JSZip.loadAsync(b)).file("word/document.xml")!.async("string");
const textoDe = (xml: string) => [...xml.matchAll(/<w:p[ >].*?<\/w:p>/gs)].map((p) => [...p[0].matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((t) => t[1]).join("")).join("\n");

const hoja = (p: Page) => p.getByRole("textbox", { name: "Texto del documento" }), estado = (p: Page) => p.locator(".wd-estado"), mesa = (p: Page) => p.getByRole("region", { name: "Editor de Word" });
async function abrir(page: Page, archivo: Awaited<ReturnType<typeof word>>) {
    await page.locator("#wd-archivo").setInputFiles(archivo);
    await expect(page.locator(".canvas-page").first()).toBeVisible({ timeout: 20_000 });
}
async function bajar(page: Page, hacer: () => Promise<void>) {
    const espera = page.waitForEvent("download"); await hacer(); const d = await espera;
    return { nombre: d.suggestedFilename(), bytes: await readFile((await d.path())!) };
}
const opcion = async (page: Page, n: string) => { await page.getByRole("button", { name: "Más opciones" }).click(); await page.getByRole("button", { name: n, exact: true }).click(); };

/** Sin las ventanas del sistema para elegir y guardar: en una prueba nadie las contesta. La que escribe en el mismo archivo tiene la suya. */
const sinVentanas = (page: Page) => page.addInitScript(() => { for (const n of ["showSaveFilePicker", "showOpenFilePicker"]) Object.defineProperty(window, n, { value: undefined, configurable: true, writable: true }); });
test.beforeEach(async ({ page }, info) => {
    page.on("console", (m) => { if (m.type() === "error" && /Content Security Policy|violates/.test(m.text())) throw new Error(`CSP: ${m.text()}`); });
    page.on("pageerror", (e) => { throw e; });
    if (!info.title.includes("mismo archivo")) await sinVentanas(page);
});

test("lo que se escribe queda en el archivo y todo lo demás sigue igual, byte por byte", async ({ page }) => {
    const png = await sharp({ create: { width: 40, height: 20, channels: 3, background: "#c33" } }).png().toBuffer();
    const original = await word(ACTA, { partes: { "word/media/timbre.png": png }, relaciones: `<Relationship Id="rId9" Type="${DE}/image" Target="media/timbre.png"/>` });
    await page.goto(RUTA); await abrir(page, original);
    await expect(estado(page)).toHaveText(""); await expect(page.getByLabel("Nombre del documento")).toHaveValue("acta");
    await hoja(page).focus(); await page.keyboard.press("Control+End"); await page.keyboard.type("\nLa señora Muñoz trae café: ¡qué rico!");
    await expect(estado(page)).toHaveText("Sin guardar");
    const r = await bajar(page, () => page.getByRole("button", { name: "Guardar", exact: true }).click());
    expect(r.nombre).toBe("acta.docx"); await expect(estado(page)).toHaveText(/^Guardado a las /);
    const antes = await JSZip.loadAsync(original.buffer), despues = await JSZip.loadAsync(r.bytes), partes = (z: JSZip) => Object.keys(z.files).filter((n) => !z.files[n]!.dir).sort();
    expect(partes(despues)).toEqual(partes(antes));
    for (const n of partes(antes).filter((x) => x !== "word/document.xml")) expect(Buffer.compare(await antes.file(n)!.async("nodebuffer"), await despues.file(n)!.async("nodebuffer")), n).toBe(0);
    expect(textoDe(await documento(r.bytes))).toBe("Acta de la reunión\nAsisten 14 personas.\nSe aprueba el arreglo de la multicancha.\nLa señora Muñoz trae café: ¡qué rico!");
});

test("donde el navegador deja, guarda en el mismo archivo que se abrió", async ({ page }) => {
    const a = await word(ACTA); await page.goto(RUTA);
    test.skip(!(await page.evaluate(() => "showOpenFilePicker" in window && "getDirectory" in (navigator.storage ?? {}))), "Este navegador no deja escribir en un archivo.");
    // Un archivo de verdad, pero del espacio propio de la página: se maneja igual que uno del disco.
    await page.evaluate(async (b64) => {
        const h = await (await navigator.storage.getDirectory()).getFileHandle("acta.docx", { create: true }), s = await h.createWritable(); await s.write(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))); await s.close();
        Object.assign(window, { showOpenFilePicker: async () => [h], showSaveFilePicker: async () => { throw new Error("no hacía falta preguntar"); } });
    }, a.buffer.toString("base64"));
    await page.getByText("Elegir un Word").click(); await expect(page.locator(".canvas-page").first()).toBeVisible({ timeout: 20_000 });
    await hoja(page).focus(); await page.keyboard.press("Control+Home"); await page.keyboard.type("Borrador. "); await page.keyboard.press("Control+s");
    await expect(page.getByText("Guardado en acta.docx.")).toBeVisible(); await expect(estado(page)).toHaveText(/^Guardado a las /);
    const queda = await page.evaluate(async () => { const b = new Uint8Array(await (await (await (await navigator.storage.getDirectory()).getFileHandle("acta.docx")).getFile()).arrayBuffer()); let s = ""; for (const x of b) s += String.fromCharCode(x); return btoa(s); });
    expect(textoDe(await documento(Buffer.from(queda, "base64"))).split("\n")[0]).toBe("Borrador. Acta de la reunión");
});

test("lo que no es un Word se explica, y uno dañado no rompe la página", async ({ page }) => {
    await page.goto(RUTA); const aviso = page.locator(".do-aviso");
    const poner = (name: string, buffer: Buffer) => page.locator("#wd-archivo").setInputFiles({ name, mimeType: "application/octet-stream", buffer });
    await poner("a.docx", Buffer.from("%PDF-1.7 …")); await expect(aviso).toContainText("Eso es un PDF");
    await poner("a.doc", Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0])); await expect(aviso).toContainText("Word con contraseña");
    await poner("a.docx", Buffer.from("hola")); await expect(aviso).toHaveText("Ese archivo no es un Word.");
    const sano = (await word(ACTA)).buffer; await poner("cortado.docx", sano.subarray(0, Math.floor(sano.length * 0.6))); await expect(aviso).toHaveText("El archivo está dañado y no se pudo abrir.");
    const otro = new JSZip(); otro.file("xl/workbook.xml", "<workbook/>"); await poner("planilla.docx", await otro.generateAsync({ type: "nodebuffer" })); await expect(aviso).toHaveText("Ese archivo no es un Word.");
    await expect(mesa(page)).toHaveCount(0); await page.getByRole("button", { name: "Empezar en blanco" }).click(); await expect(mesa(page)).toBeVisible();
});

test("lo que no se alcanzó a guardar se recupera, cada documento por su lado", async ({ page }) => {
    // Borrar tarda medio segundo, como en un equipo lento: quien descarta y recarga enseguida no puede ver volver el documento.
    await page.addInitScript(() => { const borra = IDBObjectStore.prototype.delete; IDBObjectStore.prototype.delete = function (k) { const hasta = performance.now() + 500, sigue = () => { if (performance.now() < hasta) this.get(k as IDBValidKey).onsuccess = sigue; }; sigue(); return borra.call(this, k); }; });
    await page.goto(RUTA); await abrir(page, await word(ACTA)); await hoja(page).focus(); await page.keyboard.press("Control+End"); await page.keyboard.type(" Sin guardar.");
    await page.getByRole("button", { name: "Cerrar el documento" }).click(); await expect(mesa(page)).toHaveCount(0);
    await page.getByRole("button", { name: "Empezar en blanco" }).click(); await hoja(page).focus(); await page.keyboard.type("Otro documento"); await page.waitForTimeout(3400);
    page.on("dialog", (d) => void d.accept()); await page.reload();
    const filas = page.getByRole("list", { name: "Sin guardar" }).getByRole("listitem"); await expect(filas).toHaveCount(2); await expect(filas.first()).toContainText("Documento"); await expect(filas.last()).toContainText("acta");
    await page.getByRole("button", { name: "Seguir con acta" }).click(); await expect(page.locator(".canvas-page").first()).toBeVisible({ timeout: 20_000 }); await expect(estado(page)).toHaveText("Sin guardar");
    const r = await bajar(page, () => page.getByRole("button", { name: "Guardar", exact: true }).click()); expect(textoDe(await documento(r.bytes))).toContain("multicancha. Sin guardar.");
    await page.getByRole("button", { name: "Cerrar el documento" }).click(); await expect(filas).toHaveCount(1); await expect(filas).toContainText("Documento");
    await page.getByRole("button", { name: "Descartar Documento" }).click(); await expect(filas).toHaveCount(0); await page.reload(); await expect(filas).toHaveCount(0);
});

test("«Atrás» cierra el documento sin salir de la página ni perder lo escrito", async ({ page }) => {
    await page.goto(RUTA); await page.getByRole("button", { name: "Empezar en blanco" }).click(); await hoja(page).focus(); await page.keyboard.type("Hola"); await expect(estado(page)).toHaveText("Sin guardar");
    await page.goBack(); await expect(mesa(page)).toHaveCount(0); expect(new URL(page.url()).pathname).toBe(RUTA); await expect(page.getByRole("list", { name: "Sin guardar" })).toBeVisible();
    // Y al cerrar con su botón no queda un «Atrás» de más.
    const antes = await page.evaluate(() => history.length); await page.getByRole("button", { name: "Seguir con Documento" }).click(); await expect(mesa(page)).toBeVisible(); await page.getByRole("button", { name: "Cerrar el documento" }).click(); await expect(mesa(page)).toHaveCount(0);
    expect(await page.evaluate(() => history.length)).toBeLessThanOrEqual(antes + 1);
});

/** El navegador se queda sin espacio cuando `sinEspacio` es verdadero: lo que se escribe en su base se deshace. */
const conDiscoLleno = (page: Page) => page.addInitScript(() => {
    Object.assign(window, { sinEspacio: true }); const pone = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...a: [unknown, IDBValidKey?]) { const r = pone.apply(this, a); if ((window as unknown as { sinEspacio: boolean }).sinEspacio) this.transaction.abort(); return r; };
});
/** Deja filas en la base de la página, como si vinieran de otras visitas. */
const sembrar = (page: Page, caja: "borradores" | "pase", filas: { id: string; nombre: string; cuando: number; texto?: string }[]) => page.evaluate(async ([c, f]) => {
    const b = await new Promise<IDBDatabase>((si, no) => { const p = indexedDB.open("devnico-word", 1); p.onupgradeneeded = () => { p.result.createObjectStore("borradores", { keyPath: "id" }); p.result.createObjectStore("pase"); }; p.onsuccess = () => si(p.result); p.onerror = () => no(p.error); });
    await new Promise<void>((si, no) => { const t = b.transaction(c, "readwrite"), o = t.objectStore(c); for (const x of f) { if (c === "pase") o.put(x, x.id); else o.put({ ...x, blob: new Blob(["x"]) }); } t.oncomplete = () => si(); t.onerror = () => no(t.error); }); b.close();
}, [caja, filas] as const);

test("si no quedó copia en el navegador, ni la flecha ni «Atrás» cierran sin preguntar", async ({ page }) => {
    await conDiscoLleno(page); await page.goto(RUTA); await page.getByRole("button", { name: "Empezar en blanco" }).click(); await hoja(page).focus(); await page.keyboard.type("Una hora de trabajo");
    await expect(page.getByText("No quedó una copia en este navegador. Guarda el archivo para no perder lo que escribes.")).toBeVisible({ timeout: 6000 });
    const pregunta = page.getByText("No quedó una copia en este navegador. Si cierras, pierdes lo que escribiste."), flecha = page.getByRole("button", { name: "Cerrar el documento" });
    await flecha.dblclick(); await expect(pregunta).toBeVisible(); await flecha.click(); await expect(mesa(page)).toBeVisible(); await expect(page.getByRole("button", { name: "Cerrar el aviso" })).toBeFocused();
    await page.keyboard.press("Enter"); await expect(pregunta).toBeHidden(); await expect(hoja(page)).toBeFocused();
    await page.goBack(); await expect(pregunta).toBeVisible(); await expect(hoja(page)).toHaveValue("Una hora de trabajo"); expect(new URL(page.url()).pathname).toBe(RUTA);
    // Con el archivo guardado ya no hay nada que preguntar.
    await bajar(page, () => page.getByRole("button", { name: "Guardar", exact: true }).click()); await expect(estado(page)).toHaveText(/^Guardado a las /); await flecha.click(); await expect(mesa(page)).toHaveCount(0);
    await page.getByRole("button", { name: "Empezar en blanco" }).click(); await hoja(page).focus(); await page.keyboard.type("Esto no importa"); await flecha.click(); await page.getByRole("button", { name: "Cerrar sin guardar" }).click(); await expect(mesa(page)).toHaveCount(0); await expect(page.getByRole("list", { name: "Sin guardar" })).toHaveCount(0);
});

test("cuando vuelve a haber espacio, el aviso se va y se cierra como siempre", async ({ page }) => {
    await conDiscoLleno(page); await page.goto(RUTA); await page.getByRole("button", { name: "Empezar en blanco" }).click(); await hoja(page).focus(); await page.keyboard.type("Hola"); await expect(page.locator(".wd-aviso p")).toBeVisible({ timeout: 6000 });
    await page.evaluate(() => Object.assign(window, { sinEspacio: false })); await page.keyboard.type(" y chao"); await expect(page.locator(".wd-aviso p")).toHaveCount(0, { timeout: 6000 }); await page.getByRole("button", { name: "Cerrar el documento" }).click(); await expect(page.getByRole("button", { name: "Seguir con Documento" })).toBeVisible();
});

test("lo que se escribe mientras se guarda no impide guardar, y queda como sin guardar", async ({ page }) => {
    // Comprimir demora casi un segundo, como en un documento largo.
    await page.addInitScript(() => { const manda = Worker.prototype.postMessage; Worker.prototype.postMessage = function (this: Worker, ...a: unknown[]) { setTimeout(() => (manda as (...x: unknown[]) => void).apply(this, a), 800); }; });
    await page.goto(RUTA); await page.getByRole("button", { name: "Empezar en blanco" }).click(); await hoja(page).focus(); await page.keyboard.type("Lo que va");
    const r = await bajar(page, async () => { await page.keyboard.press("Control+s"); await page.keyboard.type(" y lo que no"); });
    expect(textoDe(await documento(r.bytes))).toBe("Lo que va"); await expect(estado(page)).toHaveText("Sin guardar"); await expect(page.getByText(/El archivo no quedó igual/)).toHaveCount(0); await expect(hoja(page)).toHaveValue("Lo que va y lo que no");
});

test("ningún documento sin guardar se borra solo, y con muchos la página sigue a mano", async ({ page }) => {
    await page.goto(RUTA); await expect(page.locator(".do-zona")).toBeVisible(); await sembrar(page, "borradores", Array.from({ length: 12 }, (_, i) => ({ id: `d${i + 1}`, nombre: `Carta ${i + 1}`, cuando: Date.UTC(2026, 11, i + 1) }))); await page.reload();
    await page.getByRole("button", { name: "Empezar en blanco" }).click(); await hoja(page).focus(); await page.keyboard.type("La número trece"); await page.getByRole("button", { name: "Cerrar el documento" }).click();
    const filas = page.locator(".wd-sigue"), aLaVista = page.getByRole("list", { name: "Sin guardar" }).getByRole("listitem"); await expect(filas).toHaveCount(13); await expect(aLaVista).toHaveCount(3); await expect(aLaVista.first()).toContainText("Documento");
    await page.getByText("Otros 10 sin guardar").click(); await expect(page.getByRole("button", { name: "Seguir con Carta 1", exact: true })).toBeVisible();
    // Un doble clic descarta uno, no también el que sube a su lugar.
    const boton = page.getByRole("button", { name: "Descartar Documento" }); await page.waitForTimeout(900); await boton.scrollIntoViewIfNeeded(); await page.waitForTimeout(700);
    const c = (await boton.boundingBox())!, x = c.x + c.width / 2, y = c.y + c.height / 2; await page.mouse.click(x, y); await page.waitForTimeout(200); await page.mouse.click(x, y); await page.waitForTimeout(400);
    await expect(filas).toHaveCount(12); await expect(aLaVista.first()).toContainText("Carta 12"); await page.reload(); await expect(filas).toHaveCount(12);
});

test.describe("sin el programa que guarda páginas, que pide los archivos por su cuenta y no deja cortarlos", () => {
    test.use({ serviceWorkers: "block" });
    test("el texto que manda otra herramienta no se pierde si se corta la red", async ({ page }) => {
        let corta = true; await page.route(/word-[0-9a-f]+\/p-[A-Z0-9]+\.js/, (r) => (corta ? r.abort("internetdisconnected") : r.fallback()));
        await page.goto(RUTA); await expect(page.locator(".do-zona")).toBeVisible(); await sembrar(page, "pase", [{ id: "t1", nombre: "boleta", texto: "Total: $12.500, corregido a mano", cuando: Date.now() }]); await page.goto("about:blank");
        await page.goto(`${RUTA}#texto`); await expect(page.locator(".do-aviso")).toHaveText("No se pudo cargar el editor. Revisa tu conexión y prueba otra vez."); const seguir = page.getByRole("button", { name: "Seguir con boleta" }); await expect(seguir).toBeVisible();
        // Recargar sin red tampoco lo gasta, y al volver la red se abre desde la misma lista.
        await page.reload(); await expect(page.locator(".do-aviso")).toContainText("No se pudo cargar el editor."); corta = false; await seguir.click(); await expect(hoja(page)).toHaveValue("Total: $12.500, corregido a mano"); expect(new URL(page.url()).hash).toBe("");
        await page.getByRole("button", { name: "Cerrar el documento" }).click(); await expect(mesa(page)).toHaveCount(0); await expect(page.locator(".wd-sigue")).toHaveCount(1); await page.reload(); await expect(seguir).toBeVisible(); await expect(mesa(page)).toHaveCount(0);
    });
});

test("nada sale del equipo, ni aunque el documento lo pida", async ({ page, baseURL }) => {
    const afuera: string[] = []; page.on("request", (r) => { if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== new URL(baseURL!).origin) afuera.push(r.url()); });
    const envios: string[] = []; page.on("request", (r) => { if (r.method() !== "GET" && (r.postData() ?? "").length > 2000) envios.push(r.url()); });
    const foto = `<w:p><w:r><w:drawing><wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><wp:extent cx="900000" cy="900000"/><wp:docPr id="1" name="x"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="1" name="x"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:link="rId8"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="900000" cy="900000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
    const r = await page.goto(RUTA), politica = r!.headers()["content-security-policy"] ?? ""; expect(politica).toMatch(/connect-src 'self' blob:;/); expect(politica).toMatch(/img-src 'self' data: blob:;/);
    await abrir(page, await word(`${ACTA}${foto}`, { relaciones: `<Relationship Id="rId8" Type="${DE}/image" Target="https://ejemplo.invalid/seguimiento.png" TargetMode="External"/>` }));
    await expect(page.locator(".canvas-page").first()).toBeVisible(); await page.waitForTimeout(1500);
    expect(afuera).toEqual([]); expect(envios).toEqual([]);
});

test("un documento con partes que no sabe cambiar se abre solo para leer, y lo dice", async ({ page }) => {
    await page.goto(RUTA); await abrir(page, await word(`${ACTA}<w:p><w:r><w:pict><v:rect xmlns:v="urn:schemas-microsoft-com:vml" style="width:90pt;height:30pt"/></w:pict></w:r></w:p>`));
    await expect(estado(page)).toHaveText("Solo lectura"); await expect(page.getByText(/se abrió solo para leer, copiar e imprimir/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Guardar", exact: true })).toHaveCount(0); await expect(page.getByRole("button", { name: "Negrita" })).toHaveCount(0);
    // Se puede buscar, pero no se ofrece cambiar nada.
    await hoja(page).focus(); await page.keyboard.press("Control+f"); await page.getByLabel("Buscar", { exact: true }).fill("reunión"); await expect(page.locator(".wd-cuenta")).toHaveText("1 de 1"); await expect(page.getByRole("button", { name: "Reemplazar", exact: true })).toHaveCount(0); await page.keyboard.press("Escape");
    const r = await bajar(page, () => page.getByRole("button", { name: "PDF", exact: true }).click()); expect((await PDFDocument.load(r.bytes)).getPageCount()).toBe(1);
});

test("la raya horizontal y la tabla de Pandoc se dibujan, se editan alrededor y vuelven al archivo tal como venían", async ({ page }) => {
    const rect = '<v:rect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" style="width:0;height:1.5pt" o:hralign="center" o:hrstd="t" o:hr="t"/>', celda = (t: string) => `<w:tc><w:tcPr/>${parrafo(t)}</w:tc>`;
    const primera = '<w:tblStylePr w:type="firstRow"><w:tblPr><w:jc w:val="left"/><w:tblInd w:w="0" w:type="dxa"/></w:tblPr><w:trPr><w:jc w:val="left"/></w:trPr><w:tcPr><w:vAlign w:val="bottom"/></w:tcPr></w:tblStylePr>';
    const estilos = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${W}><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="table" w:default="1" w:styleId="Table"><w:name w:val="Table"/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/></w:tblPr>${primera}</w:style></w:styles>`;
    const tabla = `<w:tbl><w:tblPr><w:tblStyle w:val="Table"/><w:tblW w:type="pct" w:w="5000"/><w:tblLook w:firstRow="1" w:lastRow="0" w:firstColumn="0" w:lastColumn="0" w:noHBand="0" w:noVBand="0" w:val="0020"/><w:jc w:val="start"/></w:tblPr><w:tblGrid><w:gridCol w:w="4703"/><w:gridCol w:w="4703"/></w:tblGrid><w:tr>${celda("Fecha")}${celda("Monto")}</w:tr></w:tbl>`;
    await page.goto(RUTA); await abrir(page, await word(`${parrafo("Antes")}<w:p><w:r><w:pict>${rect}</w:pict></w:r></w:p>${tabla}${parrafo("Después")}`, { partes: { "word/styles.xml": estilos } }));
    await expect(estado(page)).toHaveText("");
    // La raya va de margen a margen: 9.406 de los 12.240 que mide la hoja.
    await expect.poll(() => page.evaluate(() => {
        const c = document.querySelector<HTMLCanvasElement>(".canvas-page canvas, canvas.canvas-page")!, d = c.getContext("2d")!.getImageData(0, 0, c.width, Math.round(c.height / 3)).data;
        let mejor = 0;
        for (let y = 0; y < Math.round(c.height / 3); y++) { let n = 0; for (let x = 0; x < c.width; x++) { const i = (y * c.width + x) * 4; if (d[i] === 160 && d[i + 1] === 160 && d[i + 2] === 160) n++; } mejor = Math.max(mejor, n / c.width); }
        return Math.round(mejor * 100);
    })).toBe(77);
    await hoja(page).focus(); await page.keyboard.press("Control+Home"); await page.keyboard.type("Justo "); await expect(estado(page)).toHaveText("Sin guardar");
    const r = await bajar(page, () => page.getByRole("button", { name: "Guardar", exact: true }).click()), xml = await documento(r.bytes);
    expect(textoDe(xml)).toBe("Justo Antes\n\nFecha\nMonto\nDespués"); expect(xml.match(/<w:pict[ >].*?<\/w:pict>/gs)).toHaveLength(1);
    for (const trozo of ['style="width:0;height:1.5pt"', 'o:hralign="center"', 'o:hrstd="t"', 'o:hr="t"']) expect(xml).toContain(trozo);
    expect(await (await JSZip.loadAsync(r.bytes)).file("word/styles.xml")!.async("string")).toBe(estilos);
});

test("la barra se recorre con las flechas y muestra lo que está puesto", async ({ page }) => {
    await page.goto(RUTA); await page.getByRole("button", { name: "Empezar en blanco" }).click(); await expect(mesa(page)).toBeVisible(); await hoja(page).focus();
    const negrita = page.getByRole("button", { name: /^Negrita/ }); await expect(negrita).toHaveAttribute("aria-pressed", "false"); await page.keyboard.press("Control+b"); await expect(negrita).toHaveAttribute("aria-pressed", "true");
    const barra = page.getByRole("toolbar"), enOrden = await barra.locator('[tabindex="0"]').count(); expect(enOrden).toBeLessThanOrEqual(1);
    await negrita.focus(); await page.keyboard.press("ArrowRight"); await expect(page.getByRole("button", { name: /^Cursiva/ })).toBeFocused(); await page.keyboard.press("ArrowLeft"); await expect(negrita).toBeFocused();
    await page.keyboard.press("Home"); const primero = await page.evaluate(() => document.activeElement?.getAttribute("aria-label")); expect(primero).toMatch(/^Deshacer/);
});

test("si se corta la red al cargar el editor, se dice y se puede volver a intentar", async ({ page }) => {
    let corta = true; await page.route(/word-[0-9a-f]+\/p-[A-Z0-9]+\.js/, (r) => (corta ? r.abort("internetdisconnected") : r.fallback()));
    await page.goto(RUTA); const nuevo = page.getByRole("button", { name: "Empezar en blanco" }); await nuevo.click();
    await expect(page.getByText("No se pudo cargar el editor. Revisa tu conexión y prueba otra vez.")).toBeVisible(); await expect(mesa(page)).toBeHidden();
    corta = false; await nuevo.click(); await expect(mesa(page)).toBeVisible(); await expect(hoja(page)).toBeFocused();
});

// El sitio abre su buscador con Ctrl+K y el escritorio, su menú Inicio. Escribiendo en el documento, esa tecla pone un enlace.
test("Ctrl+K pone un enlace mientras se escribe y busca herramientas en lo demás", async ({ page }) => {
    await page.goto(RUTA); await page.getByRole("button", { name: "Empezar en blanco" }).click(); await expect(mesa(page)).toBeVisible();
    const buscador = page.getByRole("dialog", { name: "Navegación de herramientas" });
    await hoja(page).focus(); await page.keyboard.press("Control+k"); await expect(page.getByLabel("Dirección")).toBeFocused(); await expect(buscador).toBeHidden(); await page.keyboard.press("Escape"); await expect(page.getByLabel("Dirección")).toBeHidden();
    await page.getByRole("button", { name: /^Negrita/ }).focus(); await page.keyboard.press("Control+k"); await expect(buscador).toBeVisible();
});
test("dentro del escritorio, Ctrl+K también es del documento", async ({ page }) => {
    await entrar(page, "/escritorio?abrir=herramientas/editar-word"); const dentro = ventanaDe(page, "herramientas/editar-word").locator("iframe").contentFrame();
    await dentro.getByRole("button", { name: "Empezar en blanco" }).click(); await dentro.getByRole("textbox", { name: "Texto del documento" }).focus(); await page.keyboard.press("Control+k");
    await expect(dentro.getByLabel("Dirección")).toBeFocused(); await expect(page.locator("#es-inicio")).toBeHidden();
});

test("título, lista, tabla, enlace e imagen quedan como los guarda Word", async ({ page }) => {
    await page.goto(RUTA); await page.getByRole("button", { name: "Empezar en blanco" }).click(); await expect(mesa(page)).toBeVisible(); await hoja(page).focus();
    await page.keyboard.type("Presupuesto"); await page.getByLabel("Estilo del párrafo").selectOption({ label: "Título 1" }); await page.keyboard.press("Enter"); await page.keyboard.type("- pintura"); await page.keyboard.press("Enter"); await page.keyboard.type("brochas"); await page.keyboard.press("Enter"); await page.keyboard.press("Enter");
    await page.keyboard.press("Control+k"); await page.getByLabel("Dirección").fill("devnico.cl"); await page.getByLabel("Texto que se lee").fill("el sitio"); await page.getByRole("button", { name: "Poner", exact: true }).click();
    await page.keyboard.press("Enter"); await page.getByLabel("Elegir una imagen").setInputFiles({ name: "foto.webp", mimeType: "image/webp", buffer: await sharp({ create: { width: 300, height: 200, channels: 3, background: "#2a7" } }).webp().toBuffer() });
    await expect(page.locator(".canvas-image-frame")).toBeVisible(); await page.keyboard.press("ArrowRight"); await page.keyboard.press("Enter");
    await page.getByRole("button", { name: "Tabla", exact: true }).click(); await expect(page.getByRole("button", { name: "Tabla de 3 por 3. Cambia el tamaño con las flechas." })).toBeFocused(); await page.keyboard.press("Enter"); await page.keyboard.type("uno");
    const r = await bajar(page, () => page.getByRole("button", { name: "Guardar", exact: true }).click()), z = await JSZip.loadAsync(r.bytes), xml = await documento(r.bytes), rel = await z.file("word/_rels/document.xml.rels")!.async("string");
    expect(xml).toContain('<w:pStyle w:val="Heading1"/>'); expect(xml.match(/<w:numId w:val="[1-9]\d*"\/>/g)).toHaveLength(2); expect(xml).toContain("<w:tbl>"); expect(xml).toContain("<w:hyperlink "); expect(rel).toContain("https://devnico.cl");
    expect(Object.keys(z.files).filter((n) => /^word\/media\/.+\.(png|jpe?g)$/.test(n))).toHaveLength(1); expect(await z.file("word/settings.xml")!.async("string")).toContain('w:val="15"');
    // Vuelto a abrir se ve lo mismo.
    await page.getByRole("button", { name: "Cerrar el documento" }).click(); await abrir(page, { name: "vuelta.docx", mimeType: MIME, buffer: r.bytes }); await expect(estado(page)).toHaveText(""); await expect(page.getByRole("button", { name: "Guardar", exact: true })).toBeEnabled();
});

test("buscar cuenta los resultados y reemplaza todos de una vez", async ({ page }) => {
    await page.goto(RUTA); await page.getByRole("button", { name: "Empezar en blanco" }).click(); await expect(mesa(page)).toBeVisible(); await hoja(page).focus(); await page.keyboard.type("Pedro llama a Pedro y a pedro.");
    await page.keyboard.press("Control+f"); await page.keyboard.type("pedro"); await expect(page.getByLabel("Buscar", { exact: true })).toHaveValue("pedro"); const cuenta = page.locator(".wd-cuenta"); await expect(cuenta).toHaveText("1 de 3"); await page.getByLabel("Distinguir mayúsculas").check(); await expect(cuenta).toHaveText("1 de 1"); await page.getByLabel("Distinguir mayúsculas").uncheck();
    await page.getByLabel("Reemplazar por").fill("Ana"); await page.getByRole("button", { name: "Todos", exact: true }).click(); await expect(page.getByText("Se reemplazó 3 veces.")).toBeVisible(); await expect(cuenta).toHaveText("Nada"); await page.keyboard.press("Escape"); await expect(hoja(page)).toBeFocused();
    const r = await bajar(page, () => opcion(page, "Descargar una copia")); expect(textoDe(await documento(r.bytes))).toBe("Ana llama a Ana y a Ana.");
});

test("reemplazar de a uno va en orden, no repite lo que ya cambió y al final se detiene", async ({ page }) => {
    await page.goto(RUTA); await page.getByRole("button", { name: "Empezar en blanco" }).click(); await expect(mesa(page)).toBeVisible(); await hoja(page).focus(); await page.keyboard.type("Juan firma. Juan paga. Juan retira.");
    const uno = page.getByRole("button", { name: "Reemplazar", exact: true }), cuenta = page.locator(".wd-cuenta"), aviso = page.locator(".wd-aviso p");
    await page.keyboard.press("Control+Home"); await page.keyboard.press("Control+f"); await page.getByLabel("Buscar", { exact: true }).fill("Juan"); await page.getByLabel("Reemplazar por").fill("Juan Pérez"); await expect(cuenta).toHaveText("1 de 3");
    await uno.click(); await expect(hoja(page)).toHaveValue("Juan firma. Juan paga. Juan retira.");
    for (const [t, n] of [["Juan Pérez firma. Juan paga. Juan retira.", "2 de 3"], ["Juan Pérez firma. Juan Pérez paga. Juan retira.", "3 de 3"], ["Juan Pérez firma. Juan Pérez paga. Juan Pérez retira.", "3 de 3"]] as const) { await uno.click(); await expect(hoja(page)).toHaveValue(t); await expect(cuenta).toHaveText(n); }
    await expect(aviso).toHaveText("No queda nada por reemplazar."); await uno.click(); await uno.dblclick(); await page.getByRole("button", { name: "Todos", exact: true }).click(); await expect(hoja(page)).toHaveValue("Juan Pérez firma. Juan Pérez paga. Juan Pérez retira.");
});
test("buscar con un tabulador marcado no bota el editor", async ({ page }) => {
    await page.goto(RUTA); await abrir(page, await word(`<w:p><w:r><w:t>Nombre</w:t><w:tab/><w:t>Juana</w:t></w:r></w:p>`)); await hoja(page).focus(); await page.keyboard.press("Control+a"); await page.keyboard.press("Control+f");
    await expect(page.getByLabel("Buscar", { exact: true })).toHaveValue(""); await page.getByLabel("Buscar", { exact: true }).fill("Nombre\tJuana"); await expect(page.locator(".wd-cuenta")).toHaveText("Nada"); await page.getByLabel("Buscar", { exact: true }).fill("juana"); await expect(page.locator(".wd-cuenta")).toHaveText("1 de 1");
});

test("un texto que pasa del máximo no entra, y lo que ya estaba sigue ahí", async ({ page }) => {
    test.setTimeout(60_000); await page.goto(RUTA); await page.getByRole("button", { name: "Empezar en blanco" }).click(); await expect(mesa(page)).toBeVisible(); await hoja(page).focus(); await page.keyboard.type("Esto se queda.");
    await hoja(page).evaluate((e) => { const d = new DataTransfer(); d.setData("text/plain", Array.from({ length: 12_000 }, (_, i) => `Renglón ${i}`).join("\n")); e.dispatchEvent(new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true })); });
    await expect(page.getByText("Pasa de 200 páginas, el máximo que se puede trabajar aquí.")).toBeVisible({ timeout: 40_000 }); await expect(hoja(page)).toHaveValue("Esto se queda.");
    await hoja(page).focus(); await page.keyboard.type(" Y sigue."); const r = await bajar(page, () => opcion(page, "Descargar una copia")); expect(textoDe(await documento(r.bytes))).toBe("Esto se queda. Y sigue.");
});

test("el PDF sale en hoja carta y con el texto que se puede copiar", async ({ page }) => {
    await page.goto(RUTA); await page.getByRole("button", { name: "Probar con un ejemplo" }).click(); await expect(page.locator(".canvas-page").first()).toBeVisible({ timeout: 20_000 });
    const r = await bajar(page, () => opcion(page, "Descargar en PDF")); expect(r.nombre).toBe("Reunión de vecinos.pdf"); const d = await PDFDocument.load(r.bytes); expect(d.getPageCount()).toBe(1); expect([Math.round(d.getPage(0).getWidth()), Math.round(d.getPage(0).getHeight())]).toEqual([612, 792]);
    expect(r.bytes.includes("/ToUnicode")).toBe(true);
});

test("imprimir manda solo las hojas, y la página queda como estaba", async ({ page }) => {
    await page.addInitScript(() => { window.print = () => { const c = [...document.querySelectorAll(".wd-impresion canvas")]; Object.assign(window, { impreso: { hojas: c.length, titulo: document.title, regla: [...document.querySelectorAll("style")].some((s) => s.textContent?.includes("8.5in 11in")) } }); dispatchEvent(new Event("afterprint")); }; });
    await page.goto(RUTA); await page.getByRole("button", { name: "Probar con un ejemplo" }).click(); await expect(page.locator(".canvas-page").first()).toBeVisible({ timeout: 20_000 }); await opcion(page, "Imprimir");
    await expect.poll(() => page.evaluate(() => (window as unknown as { impreso?: object }).impreso)).toEqual({ hojas: 1, titulo: "Reunión de vecinos", regla: true }); await expect(page.locator(".wd-impresion")).toHaveCount(0);
});

for (const [w, h] of [[320, 640], [390, 780]] as const) test(`en un teléfono de ${w} px el texto se acomoda y la barra queda abajo`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h }); await page.goto(RUTA); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.getByRole("button", { name: "Probar con un ejemplo" }).click(); const primera = page.locator(".canvas-page").first(); await expect(primera).toBeVisible({ timeout: 20_000 });
    await expect.poll(async () => Math.round((await primera.boundingBox())!.width)).toBeLessThanOrEqual(w); const barra = (await page.getByRole("toolbar").boundingBox())!; expect(Math.round(barra.y + barra.height)).toBeLessThanOrEqual(h); expect(barra.y).toBeGreaterThan(h * 0.8);
    const guardar = (await page.getByRole("button", { name: "Guardar", exact: true }).boundingBox())!; expect(guardar.x + guardar.width).toBeLessThanOrEqual(w);
    await opcion(page, "Ver como hoja"); await expect.poll(async () => { const c = (await primera.boundingBox())!; return Math.round((c.height / c.width) * 100); }).toBe(129); await page.getByRole("button", { name: "Más opciones" }).click(); await expect(page.getByRole("button", { name: "Acomodar al ancho" })).toBeVisible();
});
