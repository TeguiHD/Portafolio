import { expect, test, type Page } from "@playwright/test";
import { CASOS } from "../../src/modules/juegos/turno/casos";

/** «Turno de noche» en la página. Los comandos y los cinco casos se prueban en turno-logica.spec.ts. */
const campo = (page: Page) => page.getByRole("textbox", { name: /Comando/ });
const manda = async (page: Page, orden: string) => { await campo(page).fill(orden); await campo(page).press("Enter"); };
/** El comando que da la última pista de un caso: lo que va después de los dos puntos. */
const remedio = (i: number) => CASOS[i]!.pistas[2].slice(CASOS[i]!.pistas[2].indexOf(": ") + 2);

test("el primer llamado se resuelve escribiendo, y queda anotado", async ({ page }) => {
    const errores: string[] = []; page.on("pageerror", (e) => errores.push(e.message));
    await page.goto("/juegos/turno-de-noche"); await page.getByRole("button", { name: "Empezar el turno" }).click();
    await expect(page.locator("[data-llena]:popover-open")).toHaveCount(1);
    await expect(page.locator(".tn-llama")).toContainText("Paula, coordinación"); await expect(page.locator(".tn-web")).toContainText("1.384 avisos sin enviar");
    await manda(page, "sudo systemctl start cron");
    await expect(page.locator(".tn-falta")).toContainText("sigue deshabilitado"); await expect(page.locator(".tn")).toHaveAttribute("data-fase", "caso");
    await manda(page, "sudo systemctl enable cron");
    await expect(page.getByRole("heading", { name: /^Resuelto en/ })).toBeFocused(); await expect(page.locator(".tn-fin")).toContainText("2 comandos y ninguna pista"); await expect(page.locator(".tn-web")).toContainText("Los avisos salieron");
    await page.reload(); await expect(page.getByRole("button", { name: /Los correos que no llegan Resuelto en/ })).toBeVisible(); await expect(page.getByRole("button", { name: "Seguir el turno" })).toBeVisible();
    expect(errores).toEqual([]);
});

test("se juega tocando lo que propone la consola, sin teclado, en un teléfono", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 }); await page.goto("/juegos/turno-de-noche#jugar"); await page.getByRole("button", { name: "Empezar el turno" }).click();
    const toca = async (n: string) => { await page.locator(".tn-ayudas").getByRole("button", { name: n, exact: true }).click(); };
    for (const n of ["sudo", "systemctl", "enable --now", "cron"]) await toca(n); await expect(campo(page)).toHaveValue("sudo systemctl enable --now cron"); await page.getByRole("button", { name: "Enviar" }).click();
    await expect(page.getByRole("heading", { name: /^Resuelto en/ })).toBeVisible();
    // La consola se ve entera sin desplazar, con el campo y los botones.
    await page.getByRole("button", { name: "Repetir este" }).click(); const c = (await page.locator(".tn-consola").boundingBox())!; expect(c.y + c.height).toBeLessThanOrEqual(844); expect(await page.locator(".tn").evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
});

test("Tab completa lo escrito, y con el campo vacío sale de él; la flecha trae lo anterior", async ({ page }) => {
    await page.goto("/juegos/turno-de-noche"); await page.getByRole("button", { name: /Error al conectar/ }).click(); await expect(page.locator(".tn-web")).toContainText("Error al conectar con la base de datos");
    await campo(page).fill("cat /var/log/ng"); await campo(page).press("Tab"); await expect(campo(page)).toHaveValue("cat /var/log/nginx/"); await expect(campo(page)).toBeFocused();
    await manda(page, "df -h"); await expect(page.locator(".tn-rollo")).toContainText("100%"); await campo(page).press("ArrowUp"); await expect(campo(page)).toHaveValue("df -h");
    await campo(page).fill(""); await campo(page).press("Tab"); await expect(campo(page)).not.toBeFocused();
});

test("borrar el sistema termina el caso, y se empieza de nuevo", async ({ page }) => {
    await page.goto("/juegos/turno-de-noche"); await page.getByRole("button", { name: /Prohibido/ }).click();
    // Como en un Linux de hoy: la raíz sola la rechaza, y con el asterisco no.
    await manda(page, "sudo rm -rf /"); await expect(page.locator(".tn-rollo")).toContainText("es peligroso"); await expect(page.locator(".tn")).toHaveAttribute("data-fase", "caso");
    await manda(page, "sudo rm -rf /*"); await expect(page.getByRole("heading", { name: "Esto no tenía vuelta" })).toBeFocused(); await expect(campo(page)).toHaveCount(0);
    await page.getByRole("button", { name: "Empezar de nuevo" }).click(); await expect(page.locator(".tn-web")).toContainText("403 Prohibido"); await expect(campo(page)).toBeEditable();
});

test("con las pistas se llega al final de los cinco, y ahí está el enlace a los servicios", async ({ page }) => {
    await page.goto("/juegos/turno-de-noche"); await page.getByRole("button", { name: "Empezar el turno" }).click();
    for (let i = 0; i < CASOS.length; i++) {
        await expect(page.locator(".tn-llama")).toContainText(CASOS[i]!.llama);
        for (const n of ["Una pista", "Otra pista", "Otra pista"]) await page.getByRole("button", { name: n }).click();
        await expect(page.locator(".tn-pistas > p")).toHaveText([...CASOS[i]!.pistas]); await manda(page, remedio(i)); await expect(page.getByRole("heading", { name: /^Resuelto en/ })).toBeVisible();
        if (i < CASOS.length - 1) await page.getByRole("button", { name: "Contestar el siguiente" }).click();
    }
    await expect(page.locator(".tn-fin").getByRole("link", { name: "esto es parte de lo que hago" })).toHaveAttribute("href", "/servicios");
});

test("la sala en 3D aparece y no estorba a quien usa lector de pantalla", async ({ page }) => {
    await page.goto("/juegos/turno-de-noche"); await expect(page.locator(".tn-sala canvas")).toHaveAttribute("data-vivo", "", { timeout: 20_000 }); await expect(page.locator(".tn-sala canvas")).toHaveAttribute("aria-hidden", "true");
});
