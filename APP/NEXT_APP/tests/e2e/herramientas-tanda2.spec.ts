import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

/** Tanda 2 (19-11-2026): funciones nuevas de las herramientas. Sin red externa (DNS solo valida la entrada). */
test.setTimeout(90_000);

async function png(page: Page, nombre = "prueba.png", ancho = 320, alto = 240) {
    const b64 = await page.evaluate(([w, h]) => {
        const c = document.createElement("canvas");
        c.width = w; c.height = h;
        const x = c.getContext("2d")!;
        x.fillStyle = "#1c7866"; x.fillRect(0, 0, w, h);
        x.fillStyle = "#edbd89"; x.fillRect(w / 4, h / 4, w / 2, h / 2);
        return c.toDataURL("image/png").split(",")[1];
    }, [ancho, alto]);
    return { name: nombre, mimeType: "image/png", buffer: Buffer.from(b64, "base64") };
}

test("regex: grupos con nombre, reemplazo y coincidencias vacías sin colgarse", async ({ page }) => {
    await page.goto("/herramientas/regex");
    await page.getByLabel("Expresión regular").fill("(?<anio>\\d{4})-(\\d{2})");
    await page.getByLabel("Texto de prueba").fill("2024-05 y 1999-12");
    await expect(page.locator("body")).toContainText("2 coincidencias");
    await expect(page.locator("body")).toContainText("«anio»");
    await page.locator("summary", { hasText: "Buscar y reemplazar" }).click();
    await page.getByLabel("Reemplazar con").fill("$2/$<anio> [$&]");
    await expect(page.getByRole("region", { name: "Texto con los reemplazos" })).toContainText("05/2024 [2024-05] y 12/1999 [1999-12]");
    await page.getByLabel("Expresión regular").fill("x*");
    await page.getByLabel("Texto de prueba").fill("abc");
    await expect(page.locator("body")).toContainText("4 coincidencias");
});

test("jwt: verifica la firma HS256 con el secreto correcto y la rechaza con otro", async ({ page }) => {
    await page.goto("/herramientas/jwt");
    const token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c";
    // Abre con un token de ejemplo (28-11): se borra primero, lo que además espera a que la página responda.
    await page.getByRole("button", { name: "Borrar", exact: true }).click();
    await expect(page.getByLabel(/Pega tu token JWT/)).toHaveValue("");
    await page.getByLabel(/Pega tu token JWT/).fill(token);
    await page.getByLabel("Secreto compartido").fill("your-256-bit-secret");
    await page.getByRole("button", { name: "Verificar firma" }).click();
    await expect(page.locator("body")).toContainText("Firma válida");
    await page.getByLabel("Secreto compartido").fill("otro-secreto");
    await page.getByRole("button", { name: "Verificar firma" }).click();
    await expect(page.locator("body")).toContainText("Firma no válida");
});

test("json: avisa enteros que pierden precisión y claves repetidas; error con línea y columna", async ({ page }) => {
    await page.goto("/herramientas/json");
    const entrada = page.getByLabel("Entrada JSON");
    await entrada.fill('{"id": 12345678901234567890, "a": 1, "a": 2}');
    const avisos = page.getByRole("list", { name: "Avisos sobre el JSON" });
    await expect(avisos).toContainText("12345678901234567890");
    await expect(avisos).toContainText("clave repetida");
    await entrada.fill('{"a": 1,}');
    await expect(page.locator("body")).toContainText("Línea 1, columna 8");
});

test("subredes: VLSM asigna de mayor a menor y muestra el espacio libre", async ({ page }) => {
    await page.goto("/herramientas/subredes");
    await page.getByRole("button", { name: "Repartir por equipos" }).click();
    await expect(page.getByRole("heading", { name: "Planificar subredes (VLSM)" })).toBeVisible();
    await expect(page.locator("body")).toContainText("192.168.10.0/25");
    await expect(page.locator("body")).toContainText("Espacio libre: 192.168.10.228/30, 192.168.10.232/29, 192.168.10.240/28");
    await page.getByLabel("Red base (CIDR)").fill("10.0.0.0/25");
    await expect(page.locator("body")).toContainText("No caben");
});

test("subredes: divide en partes iguales, acepta la máscara escrita y dice si una IP está dentro", async ({ page }) => {
    await page.goto("/herramientas/subredes?red=10.20.0.0/22");
    await expect(page.locator(".md-grande")).toHaveText("1.022");
    await page.getByLabel(/^¿Esta IP está dentro\?/).fill("10.20.3.9");
    await expect(page.getByText("Sí, está dentro de 10.20.0.0/22.")).toBeVisible();
    await page.getByLabel(/^¿Esta IP está dentro\?/).fill("10.20.4.1");
    await expect(page.getByText("No, queda fuera de 10.20.0.0/22.")).toBeVisible();
    await page.getByLabel(/^Dirección IP/).fill("192.168.5.0 255.255.255.0");
    await expect(page.getByLabel("Prefijo CIDR")).toHaveValue("24");
    await page.getByRole("button", { name: "Dividirla" }).click();
    await page.getByLabel("Dividir en redes de prefijo").fill("26");
    await expect(page.locator(".md-grande")).toHaveText("4");
    await expect(page.getByRole("region", { name: "Partes de 192.168.5.0/24" }).getByRole("row")).toHaveCount(5);
    await page.getByRole("button", { name: "Ejemplo IPv6" }).click();
    await expect(page.locator(".md-grande")).toHaveText("65.536");
    await expect(page.getByText("Se muestran las primeras 256.")).toBeVisible();
});

test("claves: frase de palabras con entropía calculada sobre la lista real", async ({ page }) => {
    await page.goto("/herramientas/claves");
    await page.getByRole("button", { name: /Frase de palabras/ }).click();
    await expect(page.locator("body")).toContainText("72 bits");
    await page.getByLabel(/Agregar un número/).uncheck();
    await expect(page.locator("body")).toContainText("63 bits");
});

test("claves: copia diez distintas, se puede ocultar y el tiempo cambia con el ataque", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/herramientas/claves");
    await page.getByRole("button", { name: "Copiar 10 distintas" }).click();
    await expect(page.getByRole("button", { name: "10 copiadas" })).toBeVisible();
    const lista = (await page.evaluate(() => navigator.clipboard.readText())).split("\n");
    expect(new Set(lista).size).toBe(10);
    for (const c of lista) expect(c).toHaveLength(20);
    await page.getByRole("button", { name: "Ocultar" }).first().click();
    await expect(page.locator("#clave-generada")).toHaveText("•".repeat(20));
    const antes = await page.locator(".cv-tiempo").innerText();
    await page.getByLabel("Cuánto tarda en caer").selectOption("cuantico");
    await expect(page.locator(".cv-tiempo")).not.toHaveText(antes);
    for (const g of ["Minúsculas a-z", "Mayúsculas A-Z", "Números 0-9", /^Símbolos/]) await page.getByRole("button", { name: g }).click();
    await expect(page.getByText("Elige al menos un grupo de caracteres.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Generar otra", exact: true })).toBeDisabled();
});

test("claves: revisar una filtrada manda solo 5 caracteres de su huella, y dice qué hacer", async ({ page }) => {
    const pedidos: string[] = [];
    await page.route("https://api.pwnedpasswords.com/**", (r) => { pedidos.push(r.request().url()); return r.fulfill({ body: "1E4C9B93F3F0682250B6CF8331B7EE68FD8:10434004", headers: { "access-control-allow-origin": "*" } }); });
    await page.goto("/herramientas/claves");
    const campo = page.getByLabel("Contraseña que quieres revisar"), revisar = page.getByRole("button", { name: "Revisar", exact: true });
    await campo.fill("password");
    expect(pedidos, "escribir no consulta").toEqual([]);
    await revisar.click();
    await expect(page.getByText("Está filtrada: aparece 10.434.004 veces.")).toBeVisible();
    expect(pedidos).toEqual(["https://api.pwnedpasswords.com/range/5BAA6"]);
    await campo.fill("otra cosa muy larga");
    await expect(page.getByText("Está filtrada")).toHaveCount(0);
    await revisar.click();
    await expect(page.getByText("No aparece en las filtraciones conocidas.")).toBeVisible();
    await page.unroute("https://api.pwnedpasswords.com/**");
    await page.route("https://api.pwnedpasswords.com/**", (r) => r.abort());
    await campo.press("Enter");
    await expect(page.getByText("No se pudo consultar el servicio.")).toBeVisible();
});

test("unidades: lee la conversión desde la URL con coma decimal", async ({ page }) => {
    await page.goto("/herramientas/unidades?magnitud=velocidad&de=kmh&a=ms&valor=3,6");
    await expect(page.locator("body")).toContainText("Equivalencias de 3,6");
});

test("unidades: una frase elige las unidades y al salir del campo queda el número", async ({ page }) => {
    await page.goto("/herramientas/unidades");
    const valor = page.locator("#unidades-valor"), salida = page.locator("output[for=unidades-valor]");
    await valor.fill("180 cm a pies");
    await expect(salida).toHaveText("5,90551181102 ft");
    await expect(valor).toHaveValue("180 cm a pies"); // mientras se escribe, el texto no se toca
    await valor.press("Enter");
    await expect(valor).toHaveValue("180");
    await expect(page.getByLabel("De", { exact: true })).toHaveValue("cm");
    await page.getByRole("button", { name: "Intercambiar unidades" }).click();
    await expect(salida).toHaveText("5.486,4 cm");
    await page.getByRole("button", { name: "Temperatura" }).click();
    await valor.fill("-300");
    await expect(page.getByRole("status").filter({ hasText: "cero absoluto" })).toBeVisible();
    await valor.fill("doce");
    await expect(page.getByRole("status").filter({ hasText: "No es un número" })).toBeVisible();
    await expect(page).toHaveURL(/magnitud=temperatura/);
    await page.getByRole("button", { name: "Volver al ejemplo" }).click();
    await expect(salida).toHaveText("0,621371192237 mi");
    await expect(page).toHaveURL(/unidades$/);
});

test("esteganografía: el detector encuentra invisibles y respeta los emojis compuestos", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/herramientas/esteganografia");
    await page.getByRole("button", { name: /Detectar/ }).click();
    await page.getByRole("button", { name: "Probar con un ejemplo" }).click();
    await expect(page.locator("body")).toContainText("Hay 10 caracteres invisibles en 2 lugares.");
    await expect(page.locator("body")).toContainText("Texto escondido: «secreto»");
});

test("aleatorio: con «reducir movimiento» sortea 3 ganadores distintos al tiro", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/herramientas/aleatorio");
    await page.locator("#aleatorio-lista").fill("Ana\nBeto\nCata\nDani\nEli");
    await page.getByLabel("Cantidad de ganadores").fill("3");
    await page.getByRole("button", { name: "Girar ruleta" }).click();
    await expect(page.locator("body")).toContainText("3 ganadores, en orden");
    const nombres = await page.locator("ol li").allInnerTexts();
    const ganadores = nombres.map((t) => t.replace(/^\d+\.\s*/, "").trim()).filter((t) => ["Ana", "Beto", "Cata", "Dani", "Eli"].includes(t));
    expect(new Set(ganadores).size).toBe(3);
});

test("aleatorio: el acta trae la lista, y quien sale se puede quitar para el sorteo siguiente", async ({ page }) => {
    await page.goto("/herramientas/aleatorio");
    await page.locator("#aleatorio-lista").fill("Ana\nBeto\nCata\nAna");
    await expect(page.getByText("Hay 1 nombre repetido")).toBeVisible();
    await page.getByLabel("Contar una sola vez los nombres repetidos").check();
    await expect(page.getByText("Lista de participantes (3)")).toBeVisible();
    await page.getByRole("button", { name: "Sortear sin animación" }).click();
    const ganador = await page.locator(".so-nombre").innerText();
    expect(["Ana", "Beto", "Cata"]).toContain(ganador);
    const descarga = page.waitForEvent("download");
    await page.getByRole("button", { name: "Descargar acta" }).click();
    const texto = readFileSync((await (await descarga).path())!, "utf8");
    expect(texto).toContain(`Ganador\n1. ${ganador}`);
    expect(texto).toContain("Participantes (3)\n1. Ana\n2. Beto\n3. Cata");
    await page.getByRole("button", { name: "Quitar de la lista" }).click();
    await expect(page.getByText("Lista de participantes (2)")).toBeVisible();
    await expect(page.locator("#aleatorio-lista")).not.toHaveValue(new RegExp(ganador));
});

test("aleatorio: grupos por cantidad o por tamaño, y números sin repetir en un rango", async ({ page }) => {
    await page.goto("/herramientas/aleatorio");
    await page.locator("#aleatorio-lista").fill("Ana, Beto, Cata, Dani, Eli, Fran, Gabi");
    await page.getByRole("button", { name: "Grupos", exact: true }).click();
    await page.getByRole("button", { name: "Personas por grupo" }).click();
    await expect(page.getByText("Salen 3 grupos de 2 o 3 personas.")).toBeVisible();
    await page.getByRole("button", { name: "Repartir en grupos" }).click();
    const grupos = await page.locator(".so-grupos p").allInnerTexts();
    expect(grupos.flatMap((g) => g.split(", ")).sort()).toEqual(["Ana", "Beto", "Cata", "Dani", "Eli", "Fran", "Gabi"]);
    await page.getByLabel("Cuántas personas en cada uno").fill("9");
    await expect(page.getByText("Necesitas al menos 2 participantes.")).toHaveCount(0);
    await page.getByRole("button", { name: "Números", exact: true }).click();
    await page.getByLabel("Hasta").fill("5");
    await page.getByLabel("Cuántos números").fill("9");
    await expect(page.getByText("Salen todos.")).toBeVisible();
    await page.getByRole("button", { name: "Sacar 5 números" }).click();
    expect((await page.locator(".so-numeros span").allInnerTexts()).sort()).toEqual(["1", "2", "3", "4", "5"]);
});

test("enlaces: sin número sirve para compartir, muestra el formato de WhatsApp y entrega QR y botón", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/herramientas/enlaces");
    const enlace = page.getByLabel("Enlace generado");
    await expect(enlace).toContainText("https://wa.me/?text=Hola");
    await expect(page.locator(".en-globo strong")).toHaveText("esta semana");
    await page.getByLabel(/^Número de teléfono/).fill("12");
    await expect(page.getByText("Ese número no parece un teléfono")).toHaveCount(0); // mientras se escribe no reta
    await page.getByLabel(/^Número de teléfono/).blur();
    await expect(page.getByText("Ese número no parece un teléfono")).toBeVisible();
    await page.getByLabel(/^Número de teléfono/).fill("9 1234 5678");
    await expect(enlace).toContainText("https://wa.me/56912345678?text=");
    await page.getByText("Código QR", { exact: true }).click();
    await expect(page.getByRole("img", { name: "Código QR del enlace" })).toBeVisible();
    await page.getByText("Botón para tu página").click();
    await page.getByLabel("Texto del botón").fill("Habla con <Ana>");
    await page.getByRole("button", { name: "Copiar HTML" }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("Habla con &lt;Ana&gt;</a>");
    await page.getByRole("button", { name: "Cómo llegar" }).click();
    await page.getByLabel(/^Adónde/).fill("Plaza de Armas, Santiago");
    await expect(page.getByRole("link", { name: "Waze" })).toHaveAttribute("href", "https://waze.com/ul?q=Plaza%20de%20Armas%2C%20Santiago&navigate=yes");
});

test("qr: avisa cuando el evento termina antes de empezar", async ({ page }) => {
    await page.goto("/herramientas/qr?tipo=event");
    await page.getByLabel("Título *").fill("Reunión");
    await page.getByLabel("Inicio *").fill("2026-11-19T14:30");
    await page.getByLabel("Término").fill("2026-11-19T10:00");
    await expect(page.getByRole("alert").filter({ hasText: "El evento termina antes de empezar" })).toBeVisible();
});

test("imágenes: el recuadro entrega blob: y comprimir llega a un peso objetivo o lo dice", async ({ page }) => {
    await page.goto("/herramientas/comprimir-imagen");
    await page.getByLabel("Seleccionar imagen", { exact: true }).setInputFiles(await png(page));
    await expect(page.getByRole("button", { name: "Descargar", exact: true })).toBeEnabled();
    expect(await page.evaluate(() => document.querySelector(".mesa-lienzo img")?.getAttribute("src") ?? "")).toMatch(/^blob:/);
    await page.getByLabel("Peso objetivo (KB)").fill("1");
    await expect(page.locator("body")).toContainText(/el objetivo era 1 KB|No se pudo llegar a 1 KB/);
});

test("imágenes: lote de 3 con descarga en ZIP", async ({ page }) => {
    await page.goto("/herramientas/convertir-imagen");
    const a = await png(page, "uno.png"), b = await png(page, "dos.png", 200, 100), c = await png(page, "uno.png", 100, 100);
    await page.getByLabel("Seleccionar imagen", { exact: true }).setInputFiles([a, b, c]);
    await expect(page.getByRole("list", { name: "Imágenes del lote" }).getByRole("listitem")).toHaveCount(3);
    await expect(page.getByLabel("Avance del lote")).toHaveAttribute("value", "3", { timeout: 30_000 });
    const descarga = page.waitForEvent("download");
    await page.getByRole("button", { name: "Descargar todo (ZIP)" }).click();
    expect((await descarga).suggestedFilename()).toMatch(/\.zip$/);
});

test("dns: la API rechaza tipos que no existen sin consultar nada", async ({ request }) => {
    const r = await request.get("/api/tools/dns?domain=ejemplo.cl&type=zzz");
    expect(r.status()).toBe(400);
});

test("dns: resumen en palabras, y cuántos resolvedores ya tienen el valor nuevo", async ({ page }) => {
    const nodo = (id: string, v: string) => ({ id, name: id, ip: "1.1.1.1", status: "success", records: [{ value: v, ttl: 300 }], durationMs: 9 });
    await page.route("**/api/tools/dns?**", (r) => {
        const q = new URL(r.request().url()).searchParams;
        if (q.get("modo") === "resumen") return r.fulfill({ json: { modo: "resumen", domain: q.get("domain"), resolver: "Cloudflare", noExiste: false, inversa: null, registros: { A: [{ value: "1.2.3.4", ttl: 300 }], AAAA: [], CNAME: [], MX: [{ value: "1 aspmx.l.google.com", ttl: null }], NS: [{ value: "ada.ns.cloudflare.com", ttl: null }], TXT: [], CAA: [], SOA: null } } });
        return r.fulfill({ json: { modo: "registros", domain: q.get("domain"), reverseOf: null, type: q.get("type"), summary: { successfulResolvers: 3, consistentAnswers: false }, nodes: [nodo("a", "1.2.3.4"), nodo("b", "5.6.7.8"), nodo("c", "5.6.7.8")] } });
    });
    await page.goto("/herramientas/dns?dominio=ejemplo.cl");
    await expect(page.getByText("El DNS lo administra Cloudflare")).toBeVisible();
    await expect(page.getByText("El correo lo recibe Google Workspace.")).toBeVisible();
    await expect(page.getByText("se guarda 5 min")).toBeVisible();
    await page.getByRole("button", { name: "Propagación" }).click();
    await expect(page.locator(".dn-cifra")).toHaveText("Aún no coinciden");
    await page.getByLabel(/^Valor nuevo que esperas/).fill("5.6.7.8");
    await expect(page.locator(".dn-cifra")).toHaveText("2 de 3");
    await expect(page.getByLabel("Volver a revisar cada minuto hasta que llegue a todos")).toBeVisible();
    await page.getByRole("button", { name: "Consultar", exact: true }).click();
    await expect(page).toHaveURL(/dominio=ejemplo\.cl&ver=registros&tipo=A/);
});

test("regex: con el worker lento en llegar (red lenta) no se confunde con un retroceso catastrófico", async ({ page, context }) => {
    // Cada script tarda 1,5 s: más que el plazo de 500 ms. Va antes de abrir porque el worker se crea al cargar, con el ejemplo.
    await context.route("**/_next/static/**/*.js", async (route) => { await new Promise((r) => setTimeout(r, 1500)); await route.continue(); });
    await page.goto("/herramientas/regex");
    await page.getByLabel("Expresión regular").fill("(\\d{4})");
    await page.getByLabel("Texto de prueba").fill("año 2024");
    await expect(page.locator("body")).toContainText("1 coincidencia", { timeout: 15_000 });
    await expect(page.locator("body")).not.toContainText("superó 500 ms");
});

test("aleatorio: con 3 ganadores la ruleta gira 3 veces, uno por giro, y «Terminar ya» completa el sorteo", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/herramientas/aleatorio");
    await page.locator("#aleatorio-lista").fill("Ana\nBeto\nCata\nDani\nEli");
    await page.getByLabel("Cantidad de ganadores").fill("3");
    await expect(page.locator("#aleatorio-ganadores-ayuda")).toContainText("gira 3 veces");
    await page.getByRole("button", { name: "Girar ruleta" }).click();
    await expect(page.getByRole("button", { name: "Girando 1 de 3…" })).toBeVisible();
    // Termina el primer giro: sale el 1.º y la ruleta vuelve a girar por el 2.º.
    await expect(page.locator("body")).toContainText("Ganadores, en orden: 1 de 3", { timeout: 15_000 });
    await expect(page.getByRole("button", { name: "Girando 2 de 3…" })).toBeVisible({ timeout: 5_000 });
    await page.getByRole("button", { name: "Terminar ya" }).click();
    await expect(page.locator("body")).toContainText("3 ganadores, en orden");
    const nombres = await page.locator("ol li").allInnerTexts();
    const ganadores = nombres.map((t) => t.replace(/^\d+\.\s*/, "").trim()).filter((t) => ["Ana", "Beto", "Cata", "Dani", "Eli"].includes(t));
    expect(new Set(ganadores).size).toBe(3);
    await expect(page.getByRole("button", { name: "Girar ruleta" })).toBeEnabled();
});
