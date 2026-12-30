import { expect, test, type Page } from "@playwright/test";
import jsQR from "jsqr";
import JSZip from "jszip";
import { readFile } from "node:fs/promises";

/** Lo nuevo del QR: varios desde una lista, leer uno ajeno, la revisión de lectura, la línea de abajo y copiar la imagen. */
const bajar = (page: Page) => page.getByRole("button", { name: "Descargar PNG", exact: true });

async function escanear(page: Page, png: Buffer) {
    const { datos, w, h } = await page.evaluate(async (b64) => {
        const mapa = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: "image/png" }));
        const lienzo = new OffscreenCanvas(mapa.width, mapa.height), cx = lienzo.getContext("2d")!;
        cx.drawImage(mapa, 0, 0);
        return { datos: Array.from(cx.getImageData(0, 0, mapa.width, mapa.height).data), w: mapa.width, h: mapa.height };
    }, png.toString("base64"));
    return { texto: jsQR(new Uint8ClampedArray(datos), w, h)?.data, w, h };
}
/** Un PNG con un QR de verdad, hecho por la propia herramienta. */
async function pngDe(page: Page, enlace: string) {
    await page.goto("/herramientas/qr");
    await page.getByLabel("Enlace", { exact: true }).fill(enlace);
    await expect(bajar(page)).toBeEnabled();
    await page.getByText("Opciones de exportación", { exact: true }).click();
    await page.getByLabel("Resolución PNG", { exact: true }).selectOption("256");
    await expect(bajar(page)).toBeEnabled();
    const espera = page.waitForEvent("download");
    await bajar(page).click();
    return readFile(await (await espera).path());
}

test("varios: una lista sale en un ZIP, cada código con su nombre y su enlace", async ({ page }) => {
    await page.goto("/herramientas/qr");
    await page.getByRole("button", { name: "Crear varios" }).click();
    await page.getByLabel(/Uno por línea/).fill("Mesa 1; tulocal.cl/carta?mesa=1\nMesa 2\thttps://tulocal.cl/carta?mesa=2\n\nMesa 2; tulocal.cl/otra");
    const boton = page.getByRole("button", { name: "Los 3 en PNG" });
    await expect(boton).toBeEnabled();
    await page.getByRole("list", { name: "Códigos de la lista" }).getByRole("button").nth(1).click();
    await expect(page.getByRole("heading", { name: "Mesa 2", exact: true })).toBeVisible();
    await page.getByText("Opciones de exportación", { exact: true }).click();
    await page.getByLabel("Resolución PNG", { exact: true }).selectOption("512");
    await expect(boton).toBeEnabled();
    const espera = page.waitForEvent("download");
    await boton.click();
    const zip = await JSZip.loadAsync(await readFile(await (await espera).path()));
    expect(Object.keys(zip.files)).toEqual(["Mesa-1.png", "Mesa-2.png", "Mesa-2-2.png"]);
    const uno = await escanear(page, await zip.file("Mesa-1.png")!.async("nodebuffer"));
    expect(uno.texto).toBe("https://tulocal.cl/carta?mesa=1");
    expect(uno.h).toBeGreaterThan(uno.w); // la franja con el nombre
    expect((await escanear(page, await zip.file("Mesa-2-2.png")!.async("nodebuffer"))).texto).toBe("https://tulocal.cl/otra");
    await expect(page.getByRole("status").filter({ hasText: "3 códigos en un ZIP" })).toBeVisible();
});

test("leer: dice a dónde lleva un QR ajeno sin visitarlo, y lo rehace con tu diseño", async ({ page }) => {
    const png = await pngDe(page, "http://banco.cl@malo.example/entrar");
    const visitas: string[] = [];
    page.on("request", (r) => { if (r.url().includes("malo.example")) visitas.push(r.url()); });
    await page.getByRole("button", { name: "Leer uno" }).click();
    await page.getByLabel("Seleccionar imagen", { exact: true }).setInputFiles({ name: "ajeno.png", mimeType: "image/png", buffer: png });
    const mesa = page.getByRole("region", { name: "Códigos QR", exact: true });
    await expect(mesa.getByText("Un enlace", { exact: true })).toBeVisible();
    await expect(mesa.getByRole("definition").first()).toHaveText("malo.example");
    await expect(mesa).toContainText("sin cifrar");
    await expect(mesa).toContainText("el sitio de verdad es malo.example");
    await expect(mesa.getByRole("link", { name: /Abrir el enlace/ })).toHaveAttribute("rel", /noopener/);
    await page.getByRole("button", { name: "Rehacerlo con mi diseño" }).click();
    await expect(page.getByLabel("Enlace", { exact: true })).toHaveValue("http://banco.cl@malo.example/entrar");
    await expect(bajar(page)).toBeEnabled();
    expect(visitas).toEqual([]);
});

test("leer: una imagen sin código lo dice", async ({ page }) => {
    await page.goto("/herramientas/qr");
    const vacia = Buffer.from(await page.evaluate(() => { const c = document.createElement("canvas"); c.width = c.height = 80; return c.toDataURL("image/png").split(",")[1]!; }), "base64");
    await page.getByRole("button", { name: "Leer uno" }).click();
    await page.getByLabel("Seleccionar imagen", { exact: true }).setInputFiles({ name: "vacia.png", mimeType: "image/png", buffer: vacia });
    await expect(page.getByRole("status").filter({ hasText: "No encontramos un QR" })).toBeVisible();
});

test("la página escanea su propio código: avisa cuando los colores no dejan leerlo", async ({ page }) => {
    await page.goto("/herramientas/qr");
    await page.getByLabel("Enlace", { exact: true }).fill("https://devnico.cl/herramientas");
    await expect(page.getByText("Lo escaneamos aquí mismo y se lee bien")).toBeVisible();
    await page.getByRole("button", { name: "Personalizar", exact: true }).click();
    await page.getByLabel("Cuerpo hexadecimal", { exact: true }).fill("#fefefe");
    await page.getByLabel("Ojos hexadecimal", { exact: true }).fill("#fefefe");
    await expect(page.getByText("Lo escaneamos y no se pudo leer")).toBeVisible();
    await expect(page.getByText("Lo escaneamos aquí mismo y se lee bien")).toHaveCount(0);
});

test("la línea de abajo agranda la imagen sin tapar el código, y el tamaño para imprimir crece con el contenido", async ({ page }) => {
    await page.goto("/herramientas/qr");
    await page.getByLabel(/Una línea debajo/).fill("Escanea para ver la carta");
    await page.getByText("Opciones de exportación", { exact: true }).click();
    await page.getByLabel("Resolución PNG", { exact: true }).selectOption("512");
    await expect(bajar(page)).toBeEnabled();
    const espera = page.waitForEvent("download");
    await bajar(page).click();
    const { texto, w, h } = await escanear(page, await readFile(await (await espera).path()));
    expect([texto, w, h]).toEqual(["https://devnico.cl", 512, 568]);
    const pared = async () => Number((await page.locator(".qr-imprimir dl > div", { hasText: "En una pared" }).locator("dd").innerText()).replace(/\s*cm/, "").replace(",", "."));
    const antes = await pared();
    await page.getByLabel("Enlace", { exact: true }).fill(`https://devnico.cl/${"a".repeat(300)}`);
    await expect.poll(pared).toBeGreaterThan(antes);
});

test("copiar la imagen deja un PNG en el portapapeles", async ({ page, context, browserName }) => {
    test.skip(browserName !== "chromium", "leer el portapapeles solo se puede probar en Chromium");
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/herramientas/qr");
    await expect(bajar(page)).toBeEnabled();
    await page.getByRole("button", { name: "Copiar la imagen" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Imagen copiada" })).toBeVisible();
    expect(await page.evaluate(async () => (await navigator.clipboard.read())[0]!.types)).toContain("image/png");
});
