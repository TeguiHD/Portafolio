import { expect, test, type Page } from "@playwright/test";
import { barra, entrar, ventanaDe } from "./escritorio-ayudas";

/**
 * Los juegos como apps del modo escritorio: viven en otro origen (juegos.devnico.cl), dentro de un iframe aislado que
 * no puede tocar las sesiones de devnico.cl. Las pruebas no bajan el juego: responden una página vacía en su lugar.
 */
test.use({ serviceWorkers: "block" });

const ORIGEN = "https://juegos.devnico.cl";
const SANDBOX = "allow-scripts allow-same-origin allow-pointer-lock allow-popups allow-popups-to-escape-sandbox allow-downloads";

async function sinDescargarJuegos(page: Page) {
    await page.route(`${ORIGEN}/**`, (r) => r.fulfill({ contentType: "text/html", body: "<!doctype html><title>juego</title><p>juego</p>" }));
}

test.describe("juegos en el modo escritorio", () => {
    test("OpenTTD se abre desde la carpeta Juegos del Explorador, aislado en su iframe", async ({ page }) => {
        const errores: string[] = [];
        page.on("pageerror", (e) => errores.push(e.message));
        await sinDescargarJuegos(page);
        await entrar(page);
        await barra(page).getByRole("button", { name: "Explorador de archivos", exact: true }).click();
        const ex = ventanaDe(page, "explorador");
        await ex.getByRole("navigation", { name: "Carpetas" }).getByRole("button", { name: "Juegos" }).click();
        const lista = ex.getByRole("listbox", { name: "Juegos" });
        await expect(lista.getByRole("option")).toHaveText(["OpenTTD", "Freedoom"]);
        await lista.getByRole("option", { name: "OpenTTD" }).dblclick();

        const marco = ventanaDe(page, "juegos/openttd").locator("iframe");
        await expect(marco).toHaveAttribute("src", `${ORIGEN}/openttd/`);
        await expect(marco).toHaveAttribute("sandbox", SANDBOX);
        await expect(marco).toHaveAttribute("allow", "fullscreen; gamepad; autoplay");
        // La CSP deja cargarlo, y leer un documento de otro origen al cargar no rompe nada.
        await expect(marco.contentFrame().locator("p")).toHaveText("juego");
        expect(errores).toEqual([]);
    });

    test("el ícono Juegos del escritorio abre su carpeta", async ({ page }) => {
        await entrar(page);
        await page.getByRole("listbox", { name: "Íconos del escritorio" }).getByRole("option", { name: "Juegos" }).dblclick();
        await expect(ventanaDe(page, "juegos").getByRole("listbox", { name: "Juegos" }).getByRole("option")).toHaveText(["OpenTTD", "Freedoom"]);
    });

    test("los dos juegos también son accesos directos del escritorio", async ({ page }) => {
        await sinDescargarJuegos(page);
        await entrar(page);
        await page.getByRole("listbox", { name: "Íconos del escritorio" }).getByRole("option", { name: "Freedoom" }).dblclick();
        await expect(ventanaDe(page, "juegos/freedoom").locator("iframe")).toHaveAttribute("src", `${ORIGEN}/freedoom/`);
    });

    test("la primera vez, el inicio recomienda Freedoom", async ({ page }) => {
        await entrar(page);
        await barra(page).getByRole("button", { name: "Inicio", exact: true }).click();
        await expect(page.getByRole("dialog", { name: "Inicio" }).locator(".es-recomendado .es-fila b")).toContainText(["Freedoom"]);
    });

    test("/escritorio deja enmarcar los juegos y les delega pantalla completa, mando y sonido", async ({ request }) => {
        const r = await request.get("/escritorio");
        expect(r.headers()["content-security-policy"]).toContain(`frame-src 'self' ${ORIGEN}`);
        const permisos = r.headers()["permissions-policy"];
        expect(permisos).toContain(`fullscreen=(self "${ORIGEN}")`);
        expect(permisos).toContain(`gamepad=(self "${ORIGEN}")`);
        expect(permisos).toContain(`autoplay=(self "${ORIGEN}")`);
        expect(permisos).toContain("geolocation=(self)");
    });

    // La navegación interna de Next conserva la política del primer documento: cualquier página puede terminar
    // mostrando un juego, así que todas delegan lo mismo (y solo a juegos.devnico.cl).
    test("todas las páginas delegan a los juegos lo mismo, y solo a ellos", async ({ request }) => {
        for (const ruta of ["/", "/blog", "/juegos"]) {
            const r = await request.get(ruta);
            expect(r.headers()["content-security-policy"], ruta).toContain(`frame-src 'self' ${ORIGEN}`);
            const permisos = r.headers()["permissions-policy"];
            for (const f of ["fullscreen", "gamepad", "autoplay"]) expect(permisos, ruta).toContain(`${f}=(self "${ORIGEN}")`);
            expect(permisos.match(/https?:\/\/[^"\s)]+/g)?.every((o) => o === ORIGEN), ruta).toBe(true);
        }
    });

    test("«Abrir en una pestaña» lleva a la página del juego en el sitio", async ({ page, context }) => {
        await sinDescargarJuegos(page);
        await entrar(page, "/escritorio?abrir=juegos/openttd");
        const v = ventanaDe(page, "juegos/openttd");
        await v.getByRole("button", { name: /^Opciones de OpenTTD/ }).click();
        const [pestana] = await Promise.all([context.waitForEvent("page"), page.getByRole("menuitem", { name: "Abrir en una pestaña" }).click()]);
        await pestana.waitForURL(/\/juegos\/openttd$/);
    });
});
