import { expect, test } from "@playwright/test";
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

    test("la carpeta Juegos trae los cuatro, con íconos propios y distintos que se ven en ambos temas", async ({ page }) => {
        await entrar(page);
        await page.getByRole("listbox", { name: "Íconos del escritorio" }).getByRole("option", { name: "Juegos" }).dblclick();
        const lista = ventanaDe(page, "juegos").getByRole("listbox", { name: "Juegos" });
        await expect(lista.getByRole("option")).toHaveText(["Gato", "Cuatro en línea", "Ajedrez", "Hypersomnia"].map((n) => new RegExp(n)));
        for (const tema of ["oscuro", "claro"]) {
            await page.evaluate((t) => document.documentElement.setAttribute("data-tema", t), tema);
            const dibujos = await lista.getByRole("option").evaluateAll((os) => os.map((o) => {
                const svg = o.querySelector("svg")!;
                const r = svg.getBoundingClientRect();
                return { html: svg.innerHTML.replace(/id="[^"]+"|url\(#[^)]+\)/g, ""), ancho: r.width };
            }));
            expect(dibujos.every((d) => d.ancho >= 24), tema).toBe(true);
            expect(new Set(dibujos.map((d) => d.html)).size, tema).toBe(4);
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
});
