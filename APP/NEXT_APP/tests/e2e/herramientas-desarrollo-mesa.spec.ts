import { createHmac } from "node:crypto";
import { expect, test } from "@playwright/test";

/**
 * Plan 2 del rediseño (28-11): JSON, Base64, JWT y binario en la mesa de dos lados, cada una abriendo con un ejemplo
 * cargado (docs/superpowers/plans/2026-11-28-mesa-texto-desarrollo.md).
 */
test.describe("mesa: área de texto", () => {
    test("la entrada de la mesa es un área de texto monoespaciada", async ({ page }) => {
        await page.goto("/herramientas/json");
        const area = page.locator(".md-entrada textarea.md-texto");
        await expect(area).toBeVisible();
        expect(await area.evaluate((e) => getComputedStyle(e).fontFamily.toLowerCase())).toContain("mono");
    });
});

test.describe("mesa: JSON", () => {
    test("abre con el ejemplo formateado y la línea de estado; Borrar y Volver al ejemplo", async ({ page }) => {
        await page.goto("/herramientas/json");
        await expect(page.getByLabel("Resultado JSON")).toContainText('"sitio": "nicoholas.dev"');
        await expect(page.getByRole("status").filter({ hasText: "JSON válido" })).toBeVisible();
        await expect(page.locator(".md-estado")).toContainText("claves");
        await page.getByRole("button", { name: "Borrar", exact: true }).click();
        await expect(page.getByRole("textbox", { name: "Entrada JSON" })).toHaveValue("");
        await page.getByRole("button", { name: "Volver al ejemplo" }).click();
        await expect(page.getByLabel("Resultado JSON")).toContainText("nicoholas.dev");
    });
    test("todos los botones tienen nombre visible y la vista Árbol sobrevive a volver al ejemplo", async ({ page }) => {
        await page.goto("/herramientas/json");
        await expect(page.locator(".md")).toBeVisible();
        const sinTexto = await page.locator(".md button").evaluateAll((bs) => bs.filter((b) => !(b as HTMLElement).innerText.trim()).length);
        expect(sinTexto).toBe(0);
        await page.getByRole("button", { name: "Árbol" }).click();
        await page.getByRole("button", { name: "Borrar", exact: true }).click();
        await page.getByRole("button", { name: "Volver al ejemplo" }).click();
        await expect(page.locator(".md-resultado")).toContainText("sitio");
    });
    test("un JSON grande sigue mostrando el resultado mientras se analiza", async ({ page }) => {
        await page.goto("/herramientas/json");
        await expect(page.locator(".md")).toBeVisible();
        const grande = JSON.stringify(Array.from({ length: 40000 }, (_, i) => ({ i, nombre: `fila ${i}` })));
        await page.getByRole("textbox", { name: "Entrada JSON" }).fill(grande);
        await expect(page.getByRole("status").filter({ hasText: "JSON válido" })).toBeVisible({ timeout: 20000 });
        await expect(page.getByLabel("Resultado JSON")).toContainText('"nombre": "fila 0"');
    });
});

test.describe("mesa: Base64", () => {
    test("abre codificando un ejemplo; desde imagen, Volver al ejemplo regresa al texto", async ({ page }) => {
        await page.goto("/herramientas/base64");
        const entrada = page.getByRole("textbox", { name: "Entrada", exact: true });
        await expect(entrada).not.toHaveValue("");
        await expect(page.getByRole("textbox", { name: "Resultado", exact: true })).toHaveValue(Buffer.from(await entrada.inputValue()).toString("base64"));
        await page.getByRole("button", { name: "Imagen a Base64" }).click();
        await page.getByRole("button", { name: "Volver al ejemplo" }).click();
        await expect(page.getByRole("button", { name: "Texto", exact: true })).toHaveAttribute("aria-pressed", "true");
        await expect(entrada).not.toHaveValue("");
    });
});

test.describe("mesa: JWT", () => {
    test("abre con un token de ejemplo vigente, legible y verificable con su secreto", async ({ page }) => {
        await page.goto("/herramientas/jwt");
        const token = await page.getByLabel("Pega tu token JWT:").inputValue();
        const [h, p, f] = token.split(".");
        expect(createHmac("sha256", "secreto-de-ejemplo").update(`${h}.${p}`).digest("base64url")).toBe(f);
        expect(JSON.parse(Buffer.from(p!, "base64url").toString())).toMatchObject({ name: "Ana Pérez", exp: 4102444800 });
        await expect(page.locator(".md-resultado")).toContainText("Ana Pérez");
        await expect(page.locator(".md-resultado")).not.toContainText(/expirado/i);
        await page.getByLabel("Secreto compartido").fill("secreto-de-ejemplo");
        await page.getByRole("button", { name: "Verificar firma" }).click();
        await expect(page.locator("body")).toContainText("Firma válida");
    });
});

test.describe("mesa: binario", () => {
    test("abre traduciendo «Hola» y vuelve al ejemplo después de cambiar de dirección", async ({ page }) => {
        await page.goto("/herramientas/binario");
        await expect(page.locator(".md-resultado")).toContainText("01001000 01101111 01101100 01100001");
        await page.getByRole("button", { name: "Binario → Texto" }).click();
        await page.getByRole("button", { name: "Volver al ejemplo" }).click();
        await expect(page.locator(".md-resultado")).toContainText("01001000");
    });
});

test.describe("mesa: desarrollo, bordes", () => {
    test("a 320 px ninguna de las cuatro se sale por el lado", async ({ browser }) => {
        const ctx = await browser.newContext({ viewport: { width: 320, height: 700 } });
        const page = await ctx.newPage();
        for (const s of ["json", "base64", "jwt", "binario"]) {
            await page.goto(`/herramientas/${s}`);
            await expect(page.locator(".md")).toBeVisible();
            const fuera = await page.locator(".md *").evaluateAll((els) => els.filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1); }).length);
            expect(fuera, s).toBe(0);
        }
        await ctx.close();
    });
});

/** Lo que encontró la revisión del plan 2 (28-11): cada arreglo con su prueba. */
test.describe("mesa: desarrollo, revisión", () => {
    test("JWT en otra zona horaria: las fechas no rompen la hidratación", async ({ browser }) => {
        const ctx = await browser.newContext({ timezoneId: "Asia/Tokyo" });
        const page = await ctx.newPage();
        const errores: string[] = [];
        page.on("console", (m) => { if (m.type() === "error" && /hydrat|did not match|server rendered|React error #4(18|23|25)/i.test(m.text())) errores.push(m.text()); });
        page.on("pageerror", (e) => { if (/hydrat|did not match|React error #4(18|23|25)/i.test(e.message)) errores.push(e.message); });
        await page.goto("/herramientas/jwt");
        await expect(page.locator(".md-resultado")).toContainText("Ana Pérez");
        await expect(page.getByText(/exp \(expira\)/)).toBeVisible();
        await page.waitForTimeout(800);
        expect(errores).toEqual([]);
        await ctx.close();
    });
    test("JWT: la página dice con qué secreto se firmó el ejemplo", async ({ page }) => {
        await page.goto("/herramientas/jwt");
        await expect(page.locator(".md-entrada")).toContainText("secreto-de-ejemplo");
    });
    test("JSON: mientras se analiza un JSON grande, el resultado anterior sigue a la vista", async ({ page }) => {
        await page.goto("/herramientas/json");
        await expect(page.getByLabel("Resultado JSON")).toContainText("nicoholas.dev");
        const grande = JSON.stringify(Array.from({ length: 120000 }, (_, i) => ({ i, nombre: `fila ${i}` })));
        await page.getByRole("textbox", { name: "Entrada JSON" }).fill(grande);
        await expect(page.getByRole("status").filter({ hasText: "Analizando en segundo plano" })).toBeVisible();
        await expect(page.getByLabel("Resultado JSON")).toBeVisible({ timeout: 200 });
    });
    test("cada una anuncia un resumen de su resultado al abrir", async ({ page }) => {
        for (const s of ["json", "base64", "jwt", "binario"]) {
            await page.goto(`/herramientas/${s}`);
            await expect(page.locator(".md")).toBeVisible();
            const textos = await page.locator(".md-resultado [aria-live], .md-resultado [role=status]").allInnerTexts();
            expect(textos.some((t) => t.trim().length > 0), s).toBe(true);
        }
    });
});

test.describe("mesa: JSON, colores", () => {
    for (const tema of ["oscuro", "claro"] as const) {
        test(`en tema ${tema} cada color del resaltado se lee sobre el fondo (contraste ≥ 4,5)`, async ({ page }) => {
            await page.addInitScript((t) => { try { localStorage.setItem("tema", t); } catch { /* sin almacenamiento */ } }, tema);
            await page.goto("/herramientas/json");
            await expect(page.locator("html")).toHaveAttribute("data-tema", tema);
            await expect(page.getByLabel("Resultado JSON")).toContainText("nicoholas.dev");
            const minimo = await page.getByLabel("Resultado JSON").locator("span").evaluateAll((spans) => {
                const lin = (v: number) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
                const rgb = (c: string) => { const x = document.createElement("canvas").getContext("2d")!; x.fillStyle = c; x.fillRect(0, 0, 1, 1); return Array.from(x.getImageData(0, 0, 1, 1).data.slice(0, 3)); };
                const lum = (c: string) => { const [r, g, b] = rgb(c); return 0.2126 * lin(r!) + 0.7152 * lin(g!) + 0.0722 * lin(b!); };
                const fondo = lum(getComputedStyle(document.documentElement).getPropertyValue("--fondo").trim());
                return Math.min(...spans.filter((s) => s.textContent!.trim()).map((s) => { const l = lum(getComputedStyle(s).color); return (Math.max(l, fondo) + 0.05) / (Math.min(l, fondo) + 0.05); }));
            });
            expect(minimo).toBeGreaterThanOrEqual(4.5);
        });
    }
});

/**
 * Plan 3 del rediseño (09-12): banner ASCII, Nginx, esteganografía con emojis y regex en la mesa de dos lados
 * (docs/superpowers/plans/2026-12-09-mesa-regex-banner-nginx-esteganografia.md). El reverse shell quedó fuera.
 */
const PLAN_3 = ["banner-ascii", "nginx", "esteganografia", "regex"];

test.describe("mesa: banner ASCII", () => {
    test("abre con HELLO dibujado; Borrar y Volver al ejemplo", async ({ page }) => {
        await page.goto("/herramientas/banner-ascii");
        const vista = page.locator(".md-resultado pre");
        await expect(vista).toContainText("_");
        await expect(page.locator(".md-estado > span").first()).toHaveText(/navegador/);
        await page.getByRole("button", { name: "Borrar", exact: true }).click();
        await expect(page.getByRole("textbox", { name: "Texto", exact: true })).toHaveValue("");
        await page.getByRole("button", { name: "Volver al ejemplo" }).click();
        await expect(page.getByRole("textbox", { name: "Texto", exact: true })).toHaveValue("HELLO");
    });
    test("el aviso de caracteres sin dibujo se va al volver al ejemplo", async ({ page }) => {
        await page.goto("/herramientas/banner-ascii");
        await page.getByRole("textbox", { name: "Texto", exact: true }).fill("¿ñ?");
        await expect(page.locator("#banner-faltan")).toContainText("«¿» «?»");
        await page.getByRole("button", { name: "Volver al ejemplo" }).click();
        await expect(page.locator("#banner-faltan")).toBeEmpty();
    });
    test("el aviso de caracteres sin dibujo ya está en la página, vacío, antes de hacer falta", async ({ page }) => {
        // Una región viva que nace con su texto no se anuncia en varios lectores de pantalla: tiene que existir desde antes.
        await page.goto("/herramientas/banner-ascii");
        const aviso = page.locator("#banner-faltan");
        await expect(aviso).toHaveAttribute("role", "status");
        await expect(aviso).toBeEmpty();
        expect(await aviso.evaluate((e) => e.getBoundingClientRect().height)).toBe(0);
    });
});

test.describe("mesa: Nginx", () => {
    test("los interruptores son del vocabulario de la mesa y miden al menos 44 px", async ({ page }) => {
        await page.goto("/herramientas/nginx");
        // Una casilla nativa con papel de interruptor: se maneja con el teclado y toda la fila (44 px) se puede tocar.
        const fila = page.locator("label.md-interruptor", { hasText: "Habilitar SSL" });
        const ssl = fila.getByRole("switch", { name: "Habilitar SSL" });
        await expect(ssl).not.toBeChecked();
        expect(await fila.evaluate((e) => e.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
        await ssl.focus();
        await page.keyboard.press("Space");
        await expect(ssl).toBeChecked();
        await fila.getByText("Habilitar SSL").click();
        await expect(ssl).not.toBeChecked();
    });
    test("en contraste forzado el interruptor usa colores del sistema y se distingue encendido de apagado", async ({ page }) => {
        await page.emulateMedia({ forcedColors: "active" });
        await page.goto("/herramientas/nginx");
        const apagado = page.getByRole("switch", { name: "Habilitar SSL" }), encendido = page.getByRole("switch", { name: "Compresión Gzip" });
        const pinta = (l: typeof apagado) => l.evaluate((e) => { const c = getComputedStyle(e); return [c.forcedColorAdjust, c.backgroundColor, getComputedStyle(e, "::before").backgroundColor]; });
        const [a, b] = [await pinta(apagado), await pinta(encendido)];
        expect(a[0]).toBe("none");
        expect(b[1]).not.toBe(a[1]);
        expect(b[2]).not.toBe(b[1]);
    });
    test("abre con la configuración del ejemplo y Volver al ejemplo la restaura", async ({ page }) => {
        await page.goto("/herramientas/nginx");
        const salida = page.locator(".md-resultado").getByRole("region", { name: "Configuración generada" });
        await expect(salida).toContainText("server_name example.com");
        await page.getByLabel("Dominio").fill("mi-sitio.cl");
        await expect(salida).toContainText("mi-sitio.cl");
        await page.getByRole("button", { name: "Volver al ejemplo" }).click();
        await expect(salida).toContainText("server_name example.com");
    });
    test("el proxy sobrevive al cambio de servidor y el archivo sigue al modo", async ({ page }) => {
        await page.goto("/herramientas/nginx");
        await page.getByRole("switch", { name: "Reverse Proxy" }).click();
        await page.getByRole("button", { name: ".htaccess", exact: true }).click();
        await expect(page.locator(".md-estado")).toContainText(".htaccess");
        const bajar = async () => (await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Descargar", exact: true }).click()]))[0].suggestedFilename();
        // Chrome no deja bajar nombres que empiezan con punto: lo guarda como «htaccess.txt» (la página lo avisa).
        expect(await bajar()).toMatch(/^\.?htaccess(\.txt)?$/);
        await expect(page.locator(".md-resultado")).toContainText("renómbralo a «.htaccess»");
        await page.getByRole("button", { name: "Nginx", exact: true }).click();
        expect(await bajar()).toBe("nginx.conf");
        await expect(page.getByRole("switch", { name: "Reverse Proxy" })).toBeChecked();
        await expect(page.locator(".md-estado")).toContainText("nginx.conf");
    });
});

test.describe("mesa: esteganografía", () => {
    test("Detectar dice que los invisibles de un emoji compuesto son parte del emoji", async ({ page }) => {
        await page.goto("/herramientas/esteganografia");
        await page.getByRole("group", { name: "Modo" }).getByRole("button", { name: "Detectar" }).click();
        await page.getByRole("button", { name: "Probar con un ejemplo" }).click();
        await expect(page.locator(".md-resultado")).toContainText("Son parte del emoji, no un mensaje oculto.");
    });
    test("abre con un mensaje ya oculto en el portador", async ({ page }) => {
        await page.goto("/herramientas/esteganografia");
        await expect(page.getByRole("textbox", { name: /Mensaje Secreto/ })).toHaveValue("Nos vemos a las 8");
        await expect(page.locator(".md-resultado")).toContainText("Resultado (copia y comparte)");
        await expect(page.locator(".md-estado > span").first()).toHaveText(/navegador/);
    });
    test("el error de Decodificar no sigue a la vista en Codificar; Detectar lleva el texto a Decodificar", async ({ page }) => {
        await page.goto("/herramientas/esteganografia");
        const modo = page.getByRole("group", { name: "Modo" });
        // El texto que la propia herramienta produjo con el ejemplo: es lo que Detectar reconoce como mensaje suyo.
        const hecho = await page.getByRole("textbox", { name: "Resultado (copia y comparte)" }).inputValue();
        await modo.getByRole("button", { name: "Decodificar" }).click();
        await page.getByRole("textbox", { name: /Texto con Mensaje Oculto/ }).fill("hola");
        await page.getByRole("button", { name: /Revelar Mensaje/ }).click();
        await expect(page.locator(".md-resultado").getByRole("alert")).toContainText("No se encontró ningún mensaje oculto");
        await modo.getByRole("button", { name: "Codificar", exact: true }).click();
        await expect(page.locator(".md").getByRole("alert")).toHaveCount(0);
        await modo.getByRole("button", { name: "Detectar" }).click();
        await page.getByRole("textbox", { name: "Texto a revisar" }).fill(hecho);
        await page.getByRole("button", { name: "Abrirlo en Decodificar" }).click();
        await expect(page.getByRole("textbox", { name: /Texto con Mensaje Oculto/ })).toHaveValue(hecho);
        await page.getByRole("button", { name: /Revelar Mensaje/ }).click();
        await expect(page.getByRole("region", { name: "Mensaje Descubierto" })).toHaveText("Nos vemos a las 8");
    });
});

test.describe("mesa: regex", () => {
    test("abre con el ejemplo de correos y sus dos coincidencias", async ({ page }) => {
        await page.goto("/herramientas/regex");
        await expect(page.getByLabel("Expresión regular")).toHaveValue("[\\w.+-]+@[\\w-]+\\.[\\w.]+");
        await expect(page.locator(".md-resultado")).toContainText("2 coincidencias");
        await page.getByRole("button", { name: "Borrar", exact: true }).click();
        await expect(page.getByLabel("Texto de prueba")).toHaveValue("");
        // Sin esto, el «2 coincidencias» de después podría ser el de antes de borrar (el resultado tarda 150 ms en irse).
        await expect(page.locator(".md-resultado")).not.toContainText("2 coincidencias");
        await page.getByRole("button", { name: "Volver al ejemplo" }).click();
        await expect(page.locator(".md-resultado")).toContainText("2 coincidencias");
    });
    test("un patrón inválido avisa y no deja coincidencias viejas a la vista", async ({ page }) => {
        await page.goto("/herramientas/regex");
        await expect(page.locator(".md-resultado")).toContainText("2 coincidencias");
        await page.getByLabel("Expresión regular").fill("(abc");
        const aviso = page.locator(".md-resultado").getByRole("alert");
        await expect(aviso).toBeVisible();
        await expect(page.locator(".md-resultado")).not.toContainText("2 coincidencias");
        // En el celular el aviso queda lejos del campo: el campo mismo se marca (borde del color del error) y lo lleva en su descripción.
        const campo = page.getByLabel("Expresión regular");
        await expect(campo).toHaveAttribute("aria-invalid", "true");
        expect(await campo.evaluate((e) => getComputedStyle(e).borderTopColor)).toBe(await aviso.evaluate((e) => getComputedStyle(e).color));
        const texto = (await aviso.innerText()).trim();
        expect((await campo.evaluate((e) => (e.getAttribute("aria-describedby") ?? "").split(" ").map((id) => document.getElementById(id)?.textContent ?? "").join(" ")))).toContain(texto);
    });
    test("el resumen que se anuncia lleva la cuenta, y el tiempo va en la línea de estado", async ({ page }) => {
        await page.goto("/herramientas/regex");
        await expect(page.locator(".md-estado")).toContainText(" ms");
        await expect(page.locator("#regex-resumen")).toHaveText("2 coincidencias.");
        await expect(page.locator("#regex-resumen")).toHaveAttribute("aria-live", "polite");
    });
    test("Volver al ejemplo deja todo como al abrir: sin aviso de error y sin lo escrito para la IA", async ({ page }) => {
        await page.goto("/herramientas/regex");
        await page.getByLabel("Describe lo que quieres buscar").fill("correos de Chile");
        await page.getByLabel("Expresión regular").fill("(abc");
        await expect(page.locator(".md-resultado").getByRole("alert")).toBeVisible();
        await page.getByRole("button", { name: "Volver al ejemplo" }).click();
        // Sin esperar al worker: el aviso se va en el mismo clic (antes duraba hasta que respondía).
        expect(await page.locator(".md [role=alert]").count()).toBe(0);
        expect(await page.locator(".md-resultado").innerText()).toContain("2 coincidencias");
        await expect(page.getByLabel("Describe lo que quieres buscar")).toHaveValue("");
        await expect(page.getByLabel("Expresión regular")).toHaveAttribute("aria-invalid", "false");
    });
    test("la barra que abre el patrón tiene ancho fijo: el campo no se corre cuando llega la fuente monoespaciada", async ({ page }) => {
        // Medido en producción el 10-12: Lighthouse daba CLS 0,046 en #regex-patron (la «/» cambiaba de ancho con la fuente).
        await page.goto("/herramientas/regex");
        expect(await page.locator(".md-regex > span").first().evaluate((e) => e.getBoundingClientRect().width)).toBe(12);
        const antes = await page.locator("#regex-patron").evaluate((e) => e.getBoundingClientRect().left);
        await page.evaluate(() => { document.querySelector<HTMLElement>(".md-regex > span")!.style.fontFamily = "serif"; });
        expect(await page.locator("#regex-patron").evaluate((e) => e.getBoundingClientRect().left)).toBe(antes);
    });
    test("lo que empuja a sus vecinos no usa la fuente monoespaciada que llega tarde", async ({ page }) => {
        // JetBrains Mono carga después del primer pintado (swap, sin precarga): donde su ancho mueve a otros (las letras de
        // las banderas, las barras del patrón) va la monoespaciada del sistema o la del texto. Medido: CLS 0,029 en un botón.
        await page.goto("/herramientas/regex");
        const familias = await page.locator(".md-selector code, .md-regex > span").evaluateAll((es) => es.map((e) => getComputedStyle(e).fontFamily));
        expect(familias.length).toBeGreaterThanOrEqual(7);
        for (const f of familias) expect(f).not.toMatch(/JetBrains/i);
    });
    test("los títulos de la chuleta cuelgan de «Cómo usar el probador»", async ({ page }) => {
        await page.goto("/herramientas/regex");
        const orden = await page.locator(".md-debajo :is(h2, h3)").evaluateAll((hs) => hs.map((h) => `${h.tagName}:${h.textContent}`));
        expect(orden[0]).toBe("H2:Cómo usar el probador");
        expect(orden.slice(1).every((t) => t.startsWith("H3:"))).toBe(true);
    });
    test("la chuleta ocupa el ancho de la página, no la columna de texto", async ({ page }) => {
        await page.goto("/herramientas/regex");
        await page.locator("summary", { hasText: "Chuleta de regex" }).click();
        expect(await page.locator(".md-chuleta").evaluate((e) => e.getBoundingClientRect().width)).toBeGreaterThan(800);
    });
    test("el resumen no usa «•» ni «·» como separador", async ({ page }) => {
        await page.goto("/herramientas/regex");
        await expect(page.locator(".md-resultado")).toContainText("2 coincidencias");
        expect(await page.locator(".md").innerText()).not.toMatch(/[•·]/);
    });
});

test.describe("mesa: plan 3, cierre", () => {
    test("a 320 px ninguna de las cuatro se sale por el lado", async ({ browser }) => {
        const ctx = await browser.newContext({ viewport: { width: 320, height: 700 } });
        const page = await ctx.newPage();
        for (const s of PLAN_3) {
            await page.goto(`/herramientas/${s}`);
            await expect(page.locator(".md")).toBeVisible();
            // html y body recortan el desborde (scrollWidth del documento nunca lo ve): se mira cada elemento. Lo que va dentro de
            // algo que desliza o recorta a propósito (el banner, la configuración) no cuenta; y en las filas de botones, además,
            // ninguno puede asomar fuera de su marco.
            const fuera = await page.evaluate(() => {
                const ancho = document.documentElement.clientWidth;
                const malos: string[] = [];
                for (const raiz of document.querySelectorAll<HTMLElement>(".md, .md-debajo")) for (const e of raiz.querySelectorAll<HTMLElement>("*")) {
                    const r = e.getBoundingClientRect();
                    if (!r.width || !r.height) continue;
                    let contenido = false;
                    for (let a = e.parentElement; a && a !== raiz.parentElement; a = a.parentElement) if (getComputedStyle(a).overflowX !== "visible") { contenido = true; break; }
                    const cs = getComputedStyle(e);
                    if (contenido || cs.clipPath !== "none" || cs.position === "fixed") continue;
                    const marco = e.parentElement!.matches(".md-selector, .md-fila-acciones, .md-acciones, .md-regex") ? e.parentElement!.getBoundingClientRect() : null;
                    if (r.right > ancho + 0.5 || r.left < -0.5 || (marco && (r.right > marco.right + 0.5 || r.left < marco.left - 0.5))) malos.push(`${e.tagName.toLowerCase()}.${e.className} «${(e.textContent ?? "").trim().slice(0, 24)}»`);
                }
                return malos;
            });
            expect(fuera, s).toEqual([]);
        }
        await ctx.close();
    });
    test("dentro del escritorio las cuatro se ven como un programa del PC", async ({ page }) => {
        for (const s of PLAN_3) {
            // La ruta de la app solo vive dentro de una ventana (suelta, manda a la herramienta del sitio): se abre en un marco.
            await page.goto("/robots.txt");
            await page.evaluate((ruta) => { const m = document.createElement("iframe"); m.src = ruta; m.style.cssText = "width:1000px;height:700px"; document.body.replaceChildren(m); }, `/escritorio/app/${s}`);
            const dentro = page.frameLocator("iframe");
            await expect(dentro.locator(".app-herramienta"), s).toHaveAttribute("data-aspecto", "pc");
            await expect(dentro.locator(".md"), s).toBeVisible();
            await expect(dentro.getByRole("heading", { level: 1 }), s).toBeHidden();
            await expect(dentro.locator(".md-estado"), s).toBeVisible();
        }
    });
    test("todos los botones de las cuatro tienen nombre visible y cada una anuncia su resultado", async ({ page }) => {
        for (const s of PLAN_3) {
            await page.goto(`/herramientas/${s}`);
            await expect(page.locator(".md")).toBeVisible();
            const sinTexto = await page.locator(".md button").evaluateAll((bs) => bs.filter((b) => !(b as HTMLElement).innerText.trim()).length);
            expect(sinTexto, s).toBe(0);
            const textos = await page.locator(".md-resultado [aria-live], .md-resultado [role=status]").allInnerTexts();
            expect(textos.some((t) => t.trim().length > 0), s).toBe(true);
        }
    });
});
