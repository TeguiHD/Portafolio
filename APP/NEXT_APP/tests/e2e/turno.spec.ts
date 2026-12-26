import { expect, test, type Page } from "@playwright/test";
import { CASOS } from "../../src/modules/juegos/turno/casos";
import { GUIAS } from "../../src/modules/juegos/turno/guia";

/** «Turno de noche» en la página. Los comandos, los ocho casos y cada paso de la guía se prueban en turno-logica.spec.ts. */
const campo = (page: Page) => page.getByRole("textbox", { name: /Comando/ });
const manda = async (page: Page, orden: string) => { await campo(page).fill(orden); await campo(page).press("Enter"); };
/** El comando que da la última pista de un caso: lo que va después de los dos puntos. */
const remedio = (i: number) => CASOS[i]!.pistas[2].slice(CASOS[i]!.pistas[2].indexOf(": ") + 2);

const abre = async (page: Page, ruta = "/juegos/turno-de-noche") => { await page.goto(ruta); await expect(page.getByRole("radio", { name: /Con guía/ })).toBeChecked(); };
/** Para jugar escribiendo hay que pedirlo: lo de siempre es con guía. */
const porMiCuenta = async (page: Page) => { await expect(async () => { await page.getByRole("radio", { name: /Por mi cuenta/ }).check(); await page.waitForTimeout(150); await expect(page.getByRole("radio", { name: /Por mi cuenta/ })).toBeChecked({ timeout: 100 }); }).toPass(); };
/** Un paso de la guía: elige lo que sirve y sigue. */
async function paso(page: Page, caso: (typeof CASOS)[number], n: number) {
    const p = GUIAS[caso.id][n]!, buena = p.opciones.find((o) => o.orden)!, guia = page.locator(".tn-guia");
    await expect(guia).toHaveAttribute("data-paso", String(n + 1)); await expect(guia).toContainText(p.pregunta);
    await guia.getByRole("button", { name: buena.dice, exact: true }).click();
    await expect(page.locator(".tn-rollo")).toContainText(buena.orden!); await expect(guia).toContainText(p.lee); await expect(guia.locator("dt")).toHaveText(p.partes.map(([c]) => c));
    await guia.getByRole("button", { name: n === GUIAS[caso.id].length - 1 ? "Ver qué había pasado" : "Seguir" }).click();
}

test("con guía se resuelven los ocho sin escribir nada, y queda anotado", async ({ page }) => {
    test.setTimeout(120_000); const errores: string[] = []; page.on("pageerror", (e) => errores.push(e.message));
    await abre(page); await page.getByRole("button", { name: "Contestar el primero" }).click(); await expect(campo(page)).toHaveCount(0);
    for (let i = 0; i < CASOS.length; i++) {
        const c = CASOS[i]!; await expect(page.locator(".tn-llama")).toContainText(c.llama);
        for (let n = 0; n < GUIAS[c.id].length; n++) await paso(page, c, n);
        await expect(page.getByRole("heading", { name: "Resuelto con guía" })).toBeFocused(); await expect(page.locator(".tn-fin")).toContainText(c.paso);
        if (i < CASOS.length - 1) await page.getByRole("button", { name: "Contestar el siguiente" }).click();
    }
    await expect(page.locator(".tn-fin").getByRole("link", { name: "esto es parte de lo que hago" })).toHaveAttribute("href", "/servicios");
    await page.reload(); await expect(page.getByText("Resuelto con guía")).toHaveCount(CASOS.length); await expect(page.getByRole("button", { name: "Empezar de nuevo" })).toBeVisible();
    expect(errores).toEqual([]);
});

test("una opción que no sirve explica por qué y deja elegir otra; después se puede repetir sin guía", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 }); await abre(page); await page.getByRole("button", { name: "Contestar el primero" }).click();
    const c = CASOS[0]!, mala = GUIAS[c.id][0]!.opciones.find((o) => !o.orden)!, guia = page.locator(".tn-guia"), boton = guia.getByRole("button", { name: mala.dice });
    await boton.click(); await expect(guia).toContainText(mala.porque!); await expect(boton).toHaveAttribute("aria-disabled", "true"); await expect(guia).toHaveAttribute("data-paso", "1");
    expect(await page.locator(".tn").evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
    for (let n = 0; n < GUIAS[c.id].length; n++) await paso(page, c, n);
    await page.getByRole("button", { name: "Repetirlo sin guía" }).click(); await expect(campo(page)).toBeVisible(); await expect(guia).toHaveCount(0);
    await manda(page, "sudo systemctl enable --now cron"); await expect(page.getByRole("heading", { name: /^Resuelto en/ })).toBeVisible();
    // Resolverlo sin guía vale más: reemplaza la marca.
    await page.reload(); await expect(page.getByRole("button", { name: /Los correos que no llegan Resuelto en/ })).toBeVisible();
});

test("el primer llamado se resuelve escribiendo, y queda anotado", async ({ page }) => {
    const errores: string[] = []; page.on("pageerror", (e) => errores.push(e.message));
    await abre(page); await porMiCuenta(page); await page.getByRole("button", { name: "Contestar el primero" }).click();
    await expect(page.locator("[data-llena]:popover-open")).toHaveCount(1);
    await expect(page.locator(".tn-llama")).toContainText("Paula, coordinación"); await expect(page.locator(".tn-web")).toContainText("1.384 avisos sin enviar");
    await manda(page, "sudo systemctl start cron");
    await expect(page.locator(".tn-falta")).toContainText("sigue deshabilitado"); await expect(page.locator(".tn")).toHaveAttribute("data-fase", "caso");
    await manda(page, "sudo systemctl enable cron");
    await expect(page.getByRole("heading", { name: /^Resuelto en/ })).toBeFocused(); await expect(page.locator(".tn-fin")).toContainText("2 comandos y ninguna pista"); await expect(page.locator(".tn-web")).toContainText("Los avisos salieron");
    await page.reload(); await expect(page.getByRole("button", { name: /Los correos que no llegan Resuelto en/ })).toBeVisible(); await expect(page.getByRole("button", { name: "Contestar el siguiente" })).toBeVisible(); await expect(page.getByRole("radio", { name: /Por mi cuenta/ })).toBeChecked();
    expect(errores).toEqual([]);
});

test("se juega tocando lo que propone la consola, sin teclado, en un teléfono", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 }); await abre(page, "/juegos/turno-de-noche#jugar"); await porMiCuenta(page); await page.getByRole("button", { name: "Contestar el primero" }).click();
    const toca = async (n: string) => { await page.locator(".tn-ayudas").getByRole("button", { name: n, exact: true }).click(); };
    for (const n of ["sudo", "systemctl", "enable --now", "cron"]) await toca(n); await expect(campo(page)).toHaveValue("sudo systemctl enable --now cron"); await page.getByRole("button", { name: "Enviar" }).click();
    await expect(page.getByRole("heading", { name: /^Resuelto en/ })).toBeVisible();
    // La consola se ve entera sin desplazar, con el campo y los botones.
    await page.getByRole("button", { name: "Repetir este" }).click(); const c = (await page.locator(".tn-consola").boundingBox())!; expect(c.y + c.height).toBeLessThanOrEqual(844); expect(await page.locator(".tn").evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
});

test("Tab completa lo escrito, y con el campo vacío sale de él; la flecha trae lo anterior", async ({ page }) => {
    await abre(page); await porMiCuenta(page); await page.getByRole("button", { name: /Error al conectar/ }).click(); await expect(page.locator(".tn-web")).toContainText("Error al conectar con la base de datos");
    await campo(page).fill("cat /var/log/ng"); await campo(page).press("Tab"); await expect(campo(page)).toHaveValue("cat /var/log/nginx/"); await expect(campo(page)).toBeFocused();
    await manda(page, "df -h"); await expect(page.locator(".tn-rollo")).toContainText("100%"); await campo(page).press("ArrowUp"); await expect(campo(page)).toHaveValue("df -h");
    await campo(page).fill(""); await campo(page).press("Tab"); await expect(campo(page)).not.toBeFocused();
});

test("borrar el sistema termina el caso, y se empieza de nuevo", async ({ page }) => {
    await abre(page); await porMiCuenta(page); await page.getByRole("button", { name: /Prohibido/ }).click();
    // Como en un Linux de hoy: la raíz sola la rechaza, y con el asterisco no.
    await manda(page, "sudo rm -rf /"); await expect(page.locator(".tn-rollo")).toContainText("es peligroso"); await expect(page.locator(".tn")).toHaveAttribute("data-fase", "caso");
    await manda(page, "sudo rm -rf /*"); await expect(page.getByRole("heading", { name: "Esto no tenía vuelta" })).toBeFocused(); await expect(campo(page)).toHaveCount(0);
    await page.getByRole("button", { name: "Empezar de nuevo" }).click(); await expect(page.locator(".tn-web")).toContainText("403 Prohibido"); await expect(campo(page)).toBeEditable();
});

test("con las pistas se llega al final de los ocho, y ahí está el enlace a los servicios", async ({ page }) => {
    test.setTimeout(90_000); await abre(page); await porMiCuenta(page); await page.getByRole("button", { name: "Contestar el primero" }).click();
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

test("los títulos no se saltan niveles: cada grupo de casos cuelga del nombre del juego", async ({ page }) => {
    await page.goto("/juegos/turno-de-noche"); await expect(page.locator(".tn-inicio h2")).toHaveCount(3);
    const niveles = await page.evaluate(() => [...document.querySelectorAll("h1, h2, h3, h4")].filter((e) => e.checkVisibility()).map((e) => Number(e.tagName[1])));
    niveles.forEach((n, i) => expect(n - (niveles[i - 1] ?? 0), `título ${i + 1} de ${niveles.join(" ")}`).toBeLessThanOrEqual(1));
});
