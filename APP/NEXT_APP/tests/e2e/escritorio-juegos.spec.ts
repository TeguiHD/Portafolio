import { expect, test } from "@playwright/test";
import { entrar, ventanaDe } from "./escritorio-ayudas";

/**
 * Los juegos en el modo escritorio. OpenTTD y Freedoom salieron (16-12-2026): un enlace viejo que los pida abre el
 * escritorio sin ventana y sin errores, y la carpeta Juegos sigue en su lugar.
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
});
