import { expect, test } from "@playwright/test";
import { JUEGOS } from "../../src/lib/juegos";
import { barra, entrar, quieta, ventanaDe } from "./escritorio-ayudas";

/**
 * Los juegos en el modo escritorio. OpenTTD y Freedoom salieron (16-12-2026): un enlace viejo que los pida abre el
 * escritorio sin ventana y sin errores, y la carpeta Juegos sigue en su lugar. Gato, Cuatro en línea y Ajedrez se abren
 * como apps propias (sin iframe); Hypersomnia, en un iframe aislado.
 */
test.use({ serviceWorkers: "block" });

test.describe("juegos en el modo escritorio", () => {
    test("un enlace viejo a OpenTTD abre el escritorio sin ventana ni errores", async ({ page }) => {
        const errores: string[] = [];
        page.on("pageerror", (e) => errores.push(e.message));
        // Con los service workers bloqueados por la prueba, el registro de la PWA avisa en consola: no es de esto.
        page.on("console", (m) => { if (m.type() === "error" && !m.text().startsWith("SW registration failed")) errores.push(m.text()); });
        // Las visitas se anotan en la base, que en las pruebas locales puede no estar: eso no es de esta página.
        await page.route("**/api/analytics", (r) => r.fulfill({ status: 204 }));
        await entrar(page, "/escritorio?abrir=juegos/openttd");
        await page.waitForTimeout(500);
        await expect(page.locator(".es-ventana")).toHaveCount(0);
        expect(errores).toEqual([]);
    });

    test("el ícono Juegos del escritorio abre su carpeta, sin OpenTTD ni Freedoom", async ({ page }) => {
        await entrar(page);
        await page.getByRole("listbox", { name: "Íconos del escritorio" }).getByRole("option", { name: "Juegos" }).dblclick();
        const carpeta = ventanaDe(page, "juegos");
        await expect(carpeta).toBeVisible();
        await expect(carpeta.getByText(/OpenTTD|Freedoom/)).toHaveCount(0);
    });

    test("la carpeta Juegos los trae todos, con íconos propios y distintos que se ven en ambos temas", async ({ page }) => {
        await entrar(page);
        await page.getByRole("listbox", { name: "Íconos del escritorio" }).getByRole("option", { name: "Juegos" }).dblclick();
        const lista = ventanaDe(page, "juegos").getByRole("listbox", { name: "Juegos" });
        // Exacto: los íconos son trazos, así que nada de su dibujo se cuela en el texto de la etiqueta.
        await expect(lista.getByRole("option")).toHaveText(JUEGOS.map((j) => j.nombre));
        for (const tema of ["oscuro", "claro"]) {
            await page.evaluate((t) => document.documentElement.setAttribute("data-tema", t), tema);
            const dibujos = await lista.getByRole("option").evaluateAll((os) => os.map((o) => {
                const svg = o.querySelector("svg")!;
                const r = svg.getBoundingClientRect();
                return { html: svg.innerHTML.replace(/id="[^"]+"|url\(#[^)]+\)/g, ""), ancho: r.width };
            }));
            expect(dibujos.every((d) => d.ancho >= 24), tema).toBe(true);
            expect(new Set(dibujos.map((d) => d.html)).size, tema).toBe(JUEGOS.length);
        }
    });

    test("el escritorio tiene accesos a Ajedrez e Hypersomnia, y el inicio recomienda Ajedrez en vez de Noticias", async ({ page }) => {
        await entrar(page);
        const iconos = page.getByRole("listbox", { name: "Íconos del escritorio" }).getByRole("option");
        await expect(iconos).toHaveCount(13);
        await expect(iconos.nth(11)).toHaveText("Ajedrez");
        await expect(iconos.nth(12)).toHaveText("Hypersomnia");
        await barra(page).getByRole("button", { name: "Inicio", exact: true }).click();
        const recomendado = page.locator("#es-inicio .es-recomendado");
        await expect(recomendado.getByText("Ajedrez", { exact: true })).toBeVisible();
        await expect(recomendado.getByText("Noticias", { exact: true })).toHaveCount(0);
    });

    test("si lo reciente son solo OpenTTD y Freedoom, el inicio recomienda las sugeridas", async ({ page }) => {
        await page.addInitScript(() => {
            try {
                localStorage.setItem("escritorio:recientes2", JSON.stringify([{ id: "juegos/openttd", cuando: Date.now() - 60_000 }, { id: "juegos/freedoom", cuando: Date.now() - 120_000 }]));
            } catch { /* sin almacenamiento */ }
        });
        await entrar(page);
        await barra(page).getByRole("button", { name: "Inicio", exact: true }).click();
        await expect(page.locator("#es-inicio .es-recomendado").getByText("Ajedrez", { exact: true })).toBeVisible();
    });

    test("doble clic en Gato abre una ventana propia, sin iframe, que se juega con el teclado", async ({ page }) => {
        await entrar(page);
        await page.getByRole("listbox", { name: "Íconos del escritorio" }).getByRole("option", { name: "Juegos" }).dblclick();
        await ventanaDe(page, "juegos").getByRole("listbox", { name: "Juegos" }).getByRole("option", { name: "Gato" }).dblclick();
        const v = ventanaDe(page, "juegos/gato");
        await expect(v).toBeVisible();
        await expect(v.locator("iframe")).toHaveCount(0);
        const tablero = v.getByRole("grid", { name: "Tablero del gato" });
        await tablero.getByRole("button", { name: /^Fila 1, columna 1/ }).focus();
        await page.keyboard.press("ArrowRight");
        await page.keyboard.press("Enter");
        await expect(tablero.getByRole("button", { name: /^Fila 1, columna 2: X/ })).toBeVisible();
    });

    test("minimizada mientras el bot piensa, al restaurarla ya está su jugada", async ({ page }) => {
        await entrar(page, "/escritorio?abrir=juegos/gato");
        const v = ventanaDe(page, "juegos/gato");
        await quieta(v);
        await v.getByRole("button", { name: /^Fila 2, columna 2: vacía/ }).click();
        await v.getByRole("button", { name: "Minimizar" }).click();
        await expect(v).toBeHidden();
        await page.waitForTimeout(1200);
        await barra(page).getByRole("button", { name: "Gato", exact: true }).click();
        await expect(v).toBeVisible();
        await expect(v.getByRole("button", { name: /: O/ })).toHaveCount(1);
        await expect(v.locator(".pt-estado")).toHaveText(/Te toca/);
    });

    test("?abrir=juegos/ajedrez abre el ajedrez; en una ventana de 640 × 480 el tablero cabe o la ventana se desplaza", async ({ page }) => {
        await entrar(page, "/escritorio?abrir=juegos/ajedrez");
        const v = ventanaDe(page, "juegos/ajedrez");
        await expect(v).toBeVisible();
        await expect(v.getByRole("button", { name: /^Empezar \(descarga/ })).toBeVisible();
        await quieta(v);
        // Se achica arrastrando la esquina de abajo a la derecha hasta 640 × 480.
        const caja = (await v.boundingBox())!;
        const esquina = (await v.locator('.es-borde[data-b="se"]').boundingBox())!;
        await page.mouse.move(esquina.x + esquina.width / 2, esquina.y + esquina.height / 2);
        await page.mouse.down();
        await page.mouse.move(caja.x + 640, caja.y + 480, { steps: 10 });
        await page.mouse.up();
        const r = (await v.boundingBox())!;
        expect(Math.abs(r.width - 640)).toBeLessThanOrEqual(24);
        expect(Math.abs(r.height - 480)).toBeLessThanOrEqual(24);
        const m = await v.evaluate((el) => {
            const cuerpo = el.querySelector(".es-cuerpo")!.getBoundingClientRect();
            const t = el.querySelector(".aj")!.getBoundingClientRect();
            const pt = el.querySelector<HTMLElement>(".pt")!;
            return { cabe: t.top >= cuerpo.top - 1 && t.bottom <= cuerpo.bottom + 1 && t.left >= cuerpo.left - 1 && t.right <= cuerpo.right + 1, desplaza: pt.scrollHeight > pt.clientHeight && getComputedStyle(pt).overflowY === "auto", lado: t.width };
        });
        expect(m.cabe || m.desplaza).toBe(true);
        expect(m.lado).toBeGreaterThanOrEqual(280);
    });

    test("si el bot gana con la ventana minimizada, el escritorio sigue usable y el final se ve al restaurarla", async ({ page }) => {
        // X en 0 y 8, O en 4 y 2: si la persona no tapa el 6, el bot gana ahí.
        await page.addInitScript(() => {
            try {
                localStorage.setItem("juegos:gato:partida", JSON.stringify({ v: 1, partida: { modo: "clasico", nivel: "imbatible", primero: "X", jugadas: [0, 4, 8, 2] }, ajustes: { modo: "clasico", nivel: "imbatible", empieza: "persona" } }));
            } catch { /* sin almacenamiento */ }
        });
        await entrar(page, "/escritorio?abrir=juegos/gato");
        const v = ventanaDe(page, "juegos/gato");
        await quieta(v);
        await v.getByRole("button", { name: /^Fila 1, columna 2: vacía/ }).click();
        await v.getByRole("button", { name: "Minimizar" }).click();
        await expect(v).toBeHidden();
        await page.waitForTimeout(1200);
        expect(await page.evaluate(() => document.querySelector("dialog:modal") === null), "ningún diálogo modal escondido tapa el escritorio").toBe(true);
        await barra(page).getByRole("button", { name: "Inicio", exact: true }).click({ timeout: 3000 });
        await expect(page.locator("#es-inicio")).toBeVisible();
        await page.keyboard.press("Escape");
        await barra(page).getByRole("button", { name: "Gato", exact: true }).click({ timeout: 3000 });
        await expect(v).toBeVisible();
        await expect(v.locator("dialog.pt-fin")).toBeVisible();
        await expect(v.locator("dialog.pt-fin h2")).toHaveText("Ganó el bot");
    });

    test("si el final sale justo mientras la ventana se minimiza, no deja el escritorio bloqueado y se ve al volver", async ({ page }) => {
        await page.addInitScript(() => {
            try {
                localStorage.setItem("juegos:gato:partida", JSON.stringify({ v: 1, partida: { modo: "clasico", nivel: "imbatible", primero: "X", jugadas: [0, 4, 8, 2] }, ajustes: { modo: "clasico", nivel: "imbatible", empieza: "persona" } }));
            } catch { /* sin almacenamiento */ }
            // La ventana parte a minimizarse en el mismo instante en que se abre el final: su salida dura unos 200 ms.
            const abrir = HTMLDialogElement.prototype.showModal;
            HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
                abrir.call(this);
                if (!this.matches(".pt-fin")) return;
                HTMLDialogElement.prototype.showModal = abrir;
                this.closest(".es-ventana")!.querySelector<HTMLButtonElement>('button[aria-label="Minimizar"]')!.click();
            };
        });
        await entrar(page, "/escritorio?abrir=juegos/gato");
        const v = ventanaDe(page, "juegos/gato");
        await quieta(v);
        await v.getByRole("button", { name: /^Fila 1, columna 2: vacía/ }).click();
        await expect(v).toBeHidden();
        await expect.poll(() => page.evaluate(() => document.querySelector("dialog:modal") === null), { message: "ningún diálogo modal escondido tapa el escritorio" }).toBe(true);
        const tarea = barra(page).getByRole("button", { name: "Gato", exact: true });
        await tarea.click({ timeout: 3000 });
        await expect(v.locator("dialog.pt-fin h2")).toHaveText("Ganó el bot");
        await expect(v.locator("dialog.pt-fin")).toBeVisible();
        // Cerrado por la persona, no vuelve a aparecer cada vez que la ventana va y viene.
        await page.keyboard.press("Escape");
        await expect(v.locator("dialog.pt-fin")).toBeHidden();
        await tarea.click({ timeout: 3000 });
        await expect(v).toBeHidden();
        await tarea.click({ timeout: 3000 });
        await expect(v).toBeVisible();
        await quieta(v);
        await expect(v.locator("dialog.pt-fin")).toBeHidden();
    });

    test("en el celular el tablero cabe a lo ancho de la ventana, sin desplazarse de lado", async ({ browser }) => {
        const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: "block" });
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("escritorio:visto", "1"); localStorage.setItem("escritorio:bienvenida", "1"); sessionStorage.setItem("escritorio:dentro", "1"); } catch { /* sin almacenamiento */ } });
        for (const juego of ["gato", "cuatro-en-linea", "ajedrez"]) {
            await page.goto(`/escritorio?abrir=juegos/${juego}`);
            const v = ventanaDe(page, `juegos/${juego}`);
            await expect(v.locator(".pt-tablero")).toBeVisible();
            const m = await v.evaluate((el) => {
                const pt = el.querySelector<HTMLElement>(".pt")!;
                return { ancho: pt.scrollWidth, visible: pt.clientWidth, lado: el.querySelector(".pt-tablero")!.getBoundingClientRect().width };
            });
            expect(m.ancho, juego).toBeLessThanOrEqual(m.visible);
            expect(m.lado, juego).toBeGreaterThanOrEqual(280);
        }
        await ctx.close();
    });

    test("en un aparato táctil, Hypersomnia no se descarga en la ventana y ofrece abrirlo aparte", async ({ browser }) => {
        const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: "block" });
        const page = await ctx.newPage();
        const pedidos: string[] = [];
        page.on("request", (r) => { if (r.url().includes("hypersomnia.io")) pedidos.push(r.url()); });
        await page.addInitScript(() => { try { localStorage.setItem("escritorio:visto", "1"); localStorage.setItem("escritorio:bienvenida", "1"); sessionStorage.setItem("escritorio:dentro", "1"); } catch { /* sin almacenamiento */ } });
        await page.goto("/escritorio?abrir=juegos/hypersomnia");
        const v = ventanaDe(page, "juegos/hypersomnia");
        await expect(v).toBeVisible();
        await expect(v.getByText(/se juega con teclado y mouse/)).toBeVisible();
        await expect(v.getByRole("link", { name: "Abrirlo igual en una pestaña" })).toHaveAttribute("href", "https://play.hypersomnia.io/");
        await expect(v.locator("iframe")).toHaveCount(0);
        await expect(v.locator(".es-cargando")).toHaveCount(0);
        await page.waitForTimeout(500);
        expect(pedidos).toEqual([]);
        await ctx.close();
    });
});

test("en una ventana, las cartas miden lo que les toca de la mesa", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 900 });
    await page.goto("/escritorio?abrir=juegos/solitario"); await page.locator(".so-naipe").nth(51).waitFor();
    const [mesa, carta] = await page.evaluate(() => [".so-mesa", ".so-naipe"].map((s) => document.querySelector<HTMLElement>(s)!.offsetWidth)); expect(carta! / mesa!).toBeGreaterThan(0.1); expect(carta! / mesa!).toBeLessThan(0.14);
});
