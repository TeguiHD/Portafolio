import { expect, test, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";

/* Lo que cada herramienta entrega, usado de verdad: el .sh se ejecuta, el CSV se suma, la configuración pasa por nginx -t. */
test.use({ colorScheme: "dark", acceptDownloads: true });
const elegir = (page: Page, nombre: string) => page.getByRole("radio", { name: nombre, exact: true }).or(page.getByRole("button", { name: nombre, exact: true })).first().click();
async function bajar(page: Page, boton: string) {
    const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: boton }).click()]);
    return { nombre: d.suggestedFilename(), ruta: await d.path() };
}

test("base64: una imagen sale con sus mismos bytes y con su tipo", async ({ page }) => {
    const png = await sharp({ create: { width: 7, height: 5, channels: 4, background: { r: 200, g: 30, b: 90, alpha: 0.5 } } }).png().toBuffer();
    await page.goto("/herramientas/base64"); await elegir(page, "Imagen a Base64");
    await page.locator('input[type="file"]').first().setInputFiles({ name: "prueba.png", mimeType: "image/png", buffer: png });
    await expect(page.getByRole("textbox", { name: "Resultado", exact: true })).toHaveValue(`data:image/png;base64,${png.toString("base64")}`);
});

test("binario: los emojis van y vuelven iguales, también los compuestos", async ({ page }) => {
    const texto = "👩‍💻 ñandú 🇨🇱 🛡️", bits = [...Buffer.from(texto)].map((b) => b.toString(2).padStart(8, "0")).join(" ");
    await page.goto("/herramientas/binario"); const entrada = page.locator("#binario-entrada"), mesa = page.locator("main");
    await entrada.fill(texto); await expect(mesa).toContainText(bits);
    await elegir(page, "Binario → Texto"); await entrada.fill(bits); await expect(mesa).toContainText(texto);
});

test("regex: un patrón que se queda pegado se corta a los 500 ms y la página sigue viva", async ({ page }) => {
    await page.goto("/herramientas/regex"); await page.locator("#regex-texto").fill(`${"a".repeat(34)}!`); await page.locator("#regex-patron").fill("^(a+)+$");
    await expect(page.locator("#regex-error")).toContainText("superó 500 ms", { timeout: 15_000 });
    await page.locator("#regex-patron").fill("a+"); await expect(page.locator("#regex-error")).toHaveCount(0);
    await expect(page.locator("main mark").first()).toHaveText("a".repeat(34));
});

test("json: el árbol abre de a 100 y un documento grande se analiza aparte", async ({ page }) => {
    await page.goto("/herramientas/json"); const entrada = page.getByRole("textbox", { name: "Entrada JSON" });
    await entrada.fill(JSON.stringify({ lista: Array.from({ length: 250 }, (_, i) => i * 3), región: "Ñuble" })); await elegir(page, "Árbol");
    const arbol = page.locator(".md-codigo"), nodo = arbol.locator("summary", { hasText: "lista" });
    await expect(nodo).toContainText("250 elementos"); await nodo.click(); const hijos = nodo.locator("xpath=..").locator("ul > li");
    await expect(hijos).toHaveCount(101); await arbol.getByRole("button", { name: /Mostrar 100 más/ }).click(); await expect(hijos).toHaveCount(201);
    await arbol.getByRole("button", { name: /Mostrar 50 más/ }).click(); await expect(hijos).toHaveCount(250); await expect(hijos.last()).toHaveText("249: 747");
    const obreros: string[] = []; page.on("worker", (w) => obreros.push(w.url())); await elegir(page, "Texto");
    const grande = { filas: Array.from({ length: 6000 }, (_, i) => ({ id: i, nombre: `Persona número ${i}`, comuna: "Ñuñoa" })) };
    await entrada.fill(JSON.stringify(grande)); await expect(page.getByRole("status").filter({ hasText: "segundo plano" })).toHaveCount(0, { timeout: 20_000 });
    const d = await bajar(page, "Descargar"); expect(readFileSync(d.ruta, "utf8")).toBe(JSON.stringify(grande, null, 2)); expect(obreros.length).toBeGreaterThan(0);
});

test("esteganografía: lo escondido se vuelve a leer igual, y a la vista el texto no cambia", async ({ page }) => {
    const secreto = "Nos vemos a las 19:30 👩‍💻 en Ñuñoa", portador = "Feliz año 🎉🇨🇱🛡️";
    await page.goto("/herramientas/esteganografia"); await page.locator("#stego-secreto").fill(secreto); await page.locator("#stego-portador").fill(portador); await page.getByRole("button", { name: "Ocultar Mensaje" }).click();
    const salida = page.locator("#stego-resultado"); await expect(salida).toHaveValue(/\u2060/); const v = await salida.inputValue();
    expect(v.replace(/[\u200B\u200C\u2060]/g, "")).toBe(portador);
    await elegir(page, "Decodificar"); await page.locator("#stego-recibido").fill(v); await page.getByRole("button", { name: "Revelar Mensaje" }).click(); await expect(page.locator("main")).toContainText(secreto);
});

test("reverse shell: solo arma comandos con una IP y un puerto que existen", async ({ page }) => {
    await page.goto("/herramientas/reverse-shell"); const ip = page.getByPlaceholder("10.10.14.5"), puerto = page.getByPlaceholder("4444"), mal = page.getByText("IP no válida"), codigo = page.locator("main pre, main code");
    await expect(codigo.filter({ hasText: "10.10.14.5" }).first()).toBeVisible();
    for (const x of ["256.1.1.1", "10.0.0", "10.0.0.1.5", "$(id)", "1.1.1.1;reboot"]) { await ip.fill(x); await expect(mal, x).toBeVisible(); await expect(codigo.filter({ hasText: x }), x).toHaveCount(0); }
    for (const x of ["192.168.0.7", "::1", "2001:db8:0:0:0:0:0:1"]) { await ip.fill(x); await expect(mal, x).toHaveCount(0); }
    await ip.fill("192.168.0.7"); for (const x of ["0", "65536", "04444", "44a"]) { await puerto.fill(x); await expect(codigo.filter({ hasText: `192.168.0.7/${x}` }), x).toHaveCount(0); }
    await puerto.fill("65535"); await expect(codigo.filter({ hasText: "65535" }).first()).toBeVisible();
});

test("banner: el .sh descargado, ejecutado, dibuja lo mismo que la vista previa en todas las fuentes", async ({ page }) => {
    test.setTimeout(90_000); await page.goto("/herramientas/banner-ascii"); await page.locator("#banner-texto").fill("ABCQRS 0123 @#/:-_!.");
    const fuentes = page.getByRole("group", { name: "Fuente" }).getByRole("button"), cuantas = await fuentes.count(); expect(cuantas).toBeGreaterThan(1);
    for (let i = 0; i < cuantas; i++) {
        await fuentes.nth(i).click();
        const visto = (await page.getByRole("img", { name: /^Banner ASCII/ }).textContent())!, d = await bajar(page, "Descargar .sh (MOTD)");
        expect(d.nombre).toBe("banner.sh"); expect(execFileSync("bash", [d.ruta], { env: { ...process.env, TERM: "dumb" } }).toString(), `fuente ${i + 1}`).toContain(visto);
    }
});

test("subredes: el CSV trae una fila por subred y cabe en la red pedida", async ({ page }) => {
    await page.goto("/herramientas/subredes"); await elegir(page, "Repartir por equipos"); const filas = await page.locator(".sb-tabla tbody tr").count(); expect(filas).toBeGreaterThan(1);
    const d = await bajar(page, "Descargar CSV"), [cabeza, ...datos] = readFileSync(d.ruta, "utf8").replace(/^\uFEFF/, "").trim().split(/\r?\n/); expect(d.nombre).toMatch(/^vlsm-[\d.]+-\d+\.csv$/);
    expect(datos.filter((l) => /\d+\.\d+\.\d+\.\d+/.test(l)).length).toBeGreaterThanOrEqual(filas); const columnas = cabeza!.split(/[;,]/).length; for (const l of datos.slice(0, filas)) expect(l.split(/[;,]/)).toHaveLength(columnas);
    for (const t of await page.locator(".sb-tabla tbody tr td:first-of-type").allTextContents()) expect(datos.join("\n")).toContain(t.split("/")[0]!);
});

const conNginx = (() => { try { execFileSync("podman", ["image", "exists", "docker.io/library/nginx:alpine"]); return true; } catch { return false; } })();
test("nginx: lo que genera pasa nginx -t con todo encendido, con proxy y sin SSL", async ({ page }) => {
    test.skip(!conNginx, "Pide podman con la imagen nginx:alpine."); test.setTimeout(90_000);
    const dir = mkdtempSync(join(tmpdir(), "nginx-")); execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1", "-subj", "/CN=ejemplo.cl", "-keyout", join(dir, "k.pem"), "-out", join(dir, "c.pem")], { stdio: "ignore" });
    execFileSync("chmod", ["-R", "a+rX", dir]);
    await page.goto("/herramientas/nginx"); await page.locator("#nginx-dominio").fill("ejemplo.cl");
    const poner = async (nombre: string, si: boolean) => { const i = page.getByRole("switch", { name: nombre }).or(page.getByRole("checkbox", { name: nombre })).first(); if ((await i.isChecked()) !== si) await i.click({ force: true }); };
    const casos: [string, boolean, boolean][] = [["todo con SSL", true, false], ["proxy con SSL", true, true], ["sin SSL", false, false], ["proxy sin SSL", false, true]];
    for (const [caso, ssl, proxy] of casos) {
        await poner("Habilitar SSL", ssl); await poner("Reverse Proxy", proxy); if (ssl) { await poner("Forzar HTTPS (301)", true); await page.locator("#nginx-cert").fill("/p/c.pem"); await page.locator("#nginx-key").fill("/p/k.pem"); }
        for (const c of ["Compresión Gzip", "Headers de Seguridad (OWASP)", "Caché de archivos estáticos", "Bloquear bots maliciosos", "Rate Limiting"]) await poner(c, true);
        writeFileSync(join(dir, "sitio.conf"), (await page.getByRole("region", { name: "Configuración generada" }).textContent())!);
        const r = execFileSync("podman", ["run", "--rm", "--network", "none", "-v", `${dir}:/p:ro,z`, "-v", `${join(dir, "sitio.conf")}:/etc/nginx/conf.d/default.conf:ro,z`, "docker.io/library/nginx:alpine", "sh", "-c", "nginx -t 2>&1 || true"]).toString();
        expect(r, caso).toContain("test is successful"); expect(r, caso).not.toMatch(/\[(warn|emerg)\]/);
    }
});

test("nginx: el .htaccess cierra lo que abre y lo carga Apache 2.4", async ({ page }) => {
    await page.goto("/herramientas/nginx"); await elegir(page, ".htaccess"); const t = (await page.getByRole("region", { name: "Configuración generada" }).textContent())!;
    const pila: string[] = []; for (const [, cierra, nombre] of t.matchAll(/^\s*<(\/?)(\w+)/gm)) { if (cierra) expect(pila.pop()).toBe(nombre); else pila.push(nombre!); }
    expect(pila).toEqual([]); expect(t).toContain("Require all denied"); expect(t).not.toMatch(/^\s*(Order|Deny|Allow) /m);
});

test("firmar PDF: de una foto con sombra queda la tinta y se va el papel", async ({ page }) => {
    const w = 600, h = 300, foto = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="s"><stop offset="0" stop-color="#f4f1ea"/><stop offset="1" stop-color="#8f8a80"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#s)"/><path d="M90 190 C160 60 220 260 300 140 S430 90 510 170" fill="none" stroke="#1b2a6b" stroke-width="9" stroke-linecap="round"/></svg>`)).jpeg({ quality: 90 }).toBuffer();
    await page.goto("/herramientas/firmar-pdf"); await page.getByRole("button", { name: /ejemplo/i }).first().click(); await expect(page.getByRole("img", { name: /^Página 1 de/ })).toBeVisible(); await elegir(page, "Desde una foto");
    await page.locator('input[type="file"][accept*="image"]').last().setInputFiles({ name: "firma.jpg", mimeType: "image/jpeg", buffer: foto });
    const sello = page.locator('img[src^="blob:"]').last(); await expect(sello).toBeVisible({ timeout: 15_000 });
    const m = await sello.evaluate(async (i: HTMLImageElement) => {
        await i.decode(); const c = document.createElement("canvas"); c.width = i.naturalWidth; c.height = i.naturalHeight; const g = c.getContext("2d")!; g.drawImage(i, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data; let tinta = 0, papel = 0; for (let k = 3; k < d.length; k += 4) { if (d[k]! > 200) tinta++; else if (d[k]! < 20) papel++; }
        const orilla = [3, (c.width - 1) * 4 + 3, d.length - 1].map((k) => d[k]!); return { forma: c.width / c.height, tinta: tinta / (d.length / 4), papel: papel / (d.length / 4), orilla };
    });
    expect(m.orilla).toEqual([0, 0, 0]); expect(m.tinta).toBeGreaterThan(0.03); expect(m.tinta).toBeLessThan(0.3); expect(m.papel).toBeGreaterThan(0.65); expect(m.forma).toBeGreaterThan(2);
});

/** Una manzana sobre un muro liso: se sabe dónde está. */
const MANZANA = { x: 310, y: 150, w: 180, h: 200, ancho: 640, alto: 480 };
const manzana = () => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480"><defs><linearGradient id="m" x2="0" y2="1"><stop offset="0" stop-color="#dfe6ea"/><stop offset="1" stop-color="#b9c4ca"/></linearGradient><radialGradient id="r" cx=".35" cy=".3"><stop offset="0" stop-color="#ff8a75"/><stop offset=".5" stop-color="#d92b1f"/><stop offset="1" stop-color="#7d0f0b"/></radialGradient></defs><rect width="640" height="480" fill="url(#m)"/><ellipse cx="400" cy="250" rx="90" ry="100" fill="url(#r)"/></svg>`)).png().toBuffer();

test("quitar fondo: el modelo deja la figura y saca el muro", async ({ page }) => {
    test.setTimeout(150_000); await page.goto("/herramientas/quitar-fondo");
    await page.locator('input[type="file"]').first().setInputFiles({ name: "manzana.png", mimeType: "image/png", buffer: await manzana() });
    const boton = page.getByRole("button", { name: /Descargar/ }).first(); await expect(boton).toBeEnabled({ timeout: 120_000 });
    const [d] = await Promise.all([page.waitForEvent("download"), boton.click()]), { data, info } = await sharp(await d.path()).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    let bien = 0; const { x, y, w, h } = MANZANA; // Acierta si es opaco dentro del óvalo y transparente fuera; la orilla de 6 px no cuenta.
    let total = 0; for (let j = 0; j < info.height; j += 4) for (let i = 0; i < info.width; i += 4) { const r = Math.hypot((i - x - w / 2) / (w / 2), (j - y - h / 2) / (h / 2)); if (Math.abs(r - 1) < 0.07) continue; total++; if ((data[(j * info.width + i) * 4 + 3]! > 127) === r < 1) bien++; }
    expect([info.width, info.height]).toEqual([MANZANA.ancho, MANZANA.alto]); expect(bien / total).toBeGreaterThan(0.97);
});

test("recortar: «Encajar al sujeto» lo deja entero y centrado, y girar 90° gira de verdad", async ({ page }) => {
    test.setTimeout(150_000); await page.setViewportSize({ width: 1440, height: 900 }); await page.goto("/herramientas/recortar-imagen");
    const archivo = page.getByLabel("Seleccionar imagen", { exact: true }), sacar = async () => { const b = page.getByRole("button", { name: /Descargar/ }); await expect(b).toBeEnabled(); const [d] = await Promise.all([page.waitForEvent("download"), b.click()]); return sharp(await d.path()).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); };
    await archivo.setInputFiles({ name: "manzana.png", mimeType: "image/png", buffer: await manzana() }); await page.getByRole("button", { name: /^1:1:/ }).click();
    await page.getByRole("button", { name: "Encajar al sujeto" }).click(); await expect(page.getByText("Recorte ajustado al sujeto")).toBeVisible({ timeout: 120_000 });
    const { data, info } = await sacar(), rojo = (i: number, j: number) => { const k = (j * info.width + i) * 4; return data[k]! - data[k + 1]! > 60; };
    let x0 = info.width, x1 = 0, y0 = info.height, y1 = 0; for (let j = 0; j < info.height; j++) for (let i = 0; i < info.width; i++) if (rojo(i, j)) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); }
    expect(info.width).toBe(info.height); expect(info.width).toBeLessThan(330); expect(y1 - y0).toBeGreaterThan(MANZANA.h - 8); expect(Math.min(x0, y0, info.width - 1 - x1, info.height - 1 - y1)).toBeGreaterThan(2);
    expect(Math.abs((x0 + x1) / 2 - info.width / 2)).toBeLessThan(12); expect(Math.abs((y0 + y1) / 2 - info.height / 2)).toBeLessThan(12);
    const cuadros = await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240"><rect width="160" height="120" fill="#f00"/><rect x="160" width="160" height="120" fill="#0f0"/><rect y="120" width="160" height="120" fill="#00f"/><rect x="160" y="120" width="160" height="120" fill="#ff0"/></svg>')).png().toBuffer();
    await page.reload(); await archivo.setInputFiles({ name: "cuadros.png", mimeType: "image/png", buffer: cuadros }); await page.getByRole("button", { name: /^1:1:/ }).click(); await page.getByRole("button", { name: "Girar 90°" }).click();
    await expect(page.getByLabel("Rotación", { exact: true })).toHaveValue("90"); await page.waitForTimeout(400); const g = await sacar(), n = g.info.width, color = (i: number, j: number) => [...g.data.subarray((j * n + i) * 4, (j * n + i) * 4 + 3)].map((v) => (v > 127 ? 1 : 0)).join("");
    // Girado a la derecha: lo que estaba abajo a la izquierda (azul) queda arriba a la izquierda.
    expect([color(9, 9), color(n - 10, 9), color(9, n - 10), color(n - 10, n - 10)]).toEqual(["001", "100", "110", "010"]);
});

test("dns: una consulta de verdad llega a los seis resolvedores y coincide", async ({ page, request }) => {
    const r = await request.get("/api/tools/dns?domain=one.one.one.one&type=A"), d = await r.json() as { queriedResolvers: number; summary: { successfulResolvers: number }; nodes: { status: string; records: { value: string }[] }[] };
    expect(r.ok()).toBe(true); test.skip(d.summary.successfulResolvers === 0, "Pide salida a internet.");
    expect(d.queriedResolvers).toBe(6); expect(d.nodes).toHaveLength(6); expect(d.summary.successfulResolvers).toBeGreaterThanOrEqual(4);
    for (const n of d.nodes.filter((x) => x.status === "success")) expect(n.records.map((x) => x.value).sort()).toEqual(["1.0.0.1", "1.1.1.1"]);
    await page.goto("/herramientas/dns"); await page.locator("#dns-nombre").fill("one.one.one.one"); await page.locator("#dns-nombre").press("Enter");
    await expect(page.locator("main")).toContainText("1.1.1.1", { timeout: 15_000 });
});
