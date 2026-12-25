import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { HAY_ADMIN, codigo, sesionDelPanel } from "./panel-entrada";

/**
 * El texto de un apunte reservado solo sale por donde se comprueba la identidad (abrirlo, sus versiones, bajar todo). Guardar un
 * cambio cualquiera no puede ser otra puerta: con fijarlo bastaba para que la respuesta lo trajera descifrado.
 */
test.skip(!HAY_ADMIN, "necesita el administrador de prueba");
test.describe.configure({ mode: "serial" }); // comparten la sesión, y la última la envejece
const sql = (consulta: string) => execFileSync("podman", ["exec", "pg-prueba", "psql", "-U", "postgres", "-d", "prueba", "-Atc", consulta], { encoding: "utf8" }).trim();

test("guardar un cambio en un apunte reservado no devuelve su texto", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: await sesionDelPanel(browser) })).newPage();
    await page.goto("/admin/apuntes");
    const secreto = `secreto-${Date.now().toString(36)}`;
    const pedir = (metodo: string, ruta: string, cuerpo?: object) => page.evaluate(async ([m, r, c]) => {
        const x = await fetch(`/api/admin/apuntes${r}`, { method: m, headers: { "Content-Type": "application/json" }, body: c });
        return { estado: x.status, texto: await x.text() };
    }, [metodo, ruta, cuerpo ? JSON.stringify(cuerpo) : undefined] as const);

    const nuevo = JSON.parse((await pedir("POST", "", { escrito: `Prueba de reservado\n${secreto}` })).texto).apunte as { id: string; revision: number };
    try {
        const cambios = [{ reservado: true }, { fijado: true }, { titulo: "Otro título" }, { texto: `${secreto} y algo más` }, { fijado: false }];
        let revision = nuevo.revision;
        for (const c of cambios) {
            const r = await pedir("PATCH", `/${nuevo.id}`, { ...c, revision });
            expect(r.estado, JSON.stringify(c)).toBe(200);
            expect(r.texto, `la respuesta a ${Object.keys(c)[0]}`).not.toContain(secreto);
            revision = JSON.parse(r.texto).apunte.revision;
        }
        // La revisión que no calza la dice, pero nada más.
        const vieja = await pedir("PATCH", `/${nuevo.id}`, { fijado: true, revision: 1 });
        expect(vieja.estado).toBe(409); expect(vieja.texto).not.toContain(secreto);
        // En la lista y en el buscador tampoco está.
        expect((await pedir("GET", `?q=${secreto}`)).texto).not.toContain(nuevo.id);
        // Con la identidad confirmada (la sesión es de recién) se abre entero: guardar no lo estropeó.
        expect(JSON.parse((await pedir("GET", `/${nuevo.id}`)).texto).apunte.texto).toBe(`${secreto} y algo más`);
    } finally { await pedir("DELETE", `/${nuevo.id}`); }
});

test("al reservar y dejar de reservar, las versiones van y vuelven enteras, aunque su texto parezca cifrado", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: await sesionDelPanel(browser) })).newPage();
    await page.goto("/admin/apuntes");
    const pedir = (metodo: string, ruta: string, cuerpo?: object) => page.evaluate(async ([m, r, c]) => {
        const x = await fetch(`/api/admin/apuntes${r}`, { method: m, headers: { "Content-Type": "application/json" }, body: c });
        return { estado: x.status, d: await x.json() };
    }, [metodo, ruta, cuerpo ? JSON.stringify(cuerpo) : undefined] as const);
    const uno = `c1:uno-${Date.now().toString(36)}`, id = (await pedir("POST", "", { escrito: "Prueba de versiones" })).d.apunte.id as string;
    try {
        let revision = (await pedir("GET", `/${id}`)).d.apunte.revision as number;
        const guardar = async (c: object) => { const r = await pedir("PATCH", `/${id}`, { ...c, revision }); expect(r.estado, JSON.stringify(c)).toBe(200); revision = r.d.apunte.revision; };
        const versiones = async () => ((await pedir("GET", `/${id}/versiones`)).d.versiones as { texto: string }[]).map((v) => v.texto);
        await guardar({ texto: uno }); await guardar({ texto: "dos", conservar: true });
        expect(await versiones()).toContain(uno);
        await guardar({ reservado: true, texto: "tres", conservar: true }); // reservar y cambiar a la vez
        expect(await versiones()).toEqual(expect.arrayContaining([uno, "dos"]));
        await guardar({ reservado: false });
        expect(await versiones()).toEqual(expect.arrayContaining([uno, "dos"]));
        expect((await pedir("GET", `/${id}`)).d.apunte.texto).toBe("tres");
    } finally { await pedir("DELETE", `/${id}`); }
});

test("con el panel abierto hace rato, un reservado pide el código antes de mostrarse", async ({ browser }) => {
    test.setTimeout(120_000);
    const page = await (await browser.newContext({ storageState: await sesionDelPanel(browser) })).newPage();
    await page.goto("/admin/apuntes");
    const pedir = (metodo: string, ruta: string, cuerpo?: object) => page.evaluate(async ([m, r, c]) => {
        const x = await fetch(`/api/admin/apuntes${r}`, { method: m, headers: { "Content-Type": "application/json" }, body: c });
        return { estado: x.status, texto: await x.text() };
    }, [metodo, ruta, cuerpo ? JSON.stringify(cuerpo) : undefined] as const);
    const secreto = `clave-del-wifi-${Date.now().toString(36)}`, { id, revision } = JSON.parse((await pedir("POST", "", { escrito: `Datos de la oficina\n${secreto}` })).texto).apunte as { id: string; revision: number };
    try {
        expect((await pedir("PATCH", `/${id}`, { reservado: true, revision })).estado).toBe(200);
        // La sesión pasa a tener una hora: haber entrado recién ya no cuenta como confirmación.
        sql(`UPDATE "UserSession" SET "createdAt" = "createdAt" - interval '1 hour', "confirmadaEn" = NULL WHERE "isActive"`);
        for (const [m, r, c] of [["GET", `/${id}`], ["GET", `/${id}/versiones`], ["GET", "/bajar"], ["PATCH", `/${id}`, { reservado: false, revision: revision + 1 }]] as const) {
            const x = await pedir(m, r, c); expect(x.estado, `${m} ${r}`).toBe(428); expect(x.texto).not.toContain(secreto);
        }
        const fijar = await pedir("PATCH", `/${id}`, { fijado: true, revision: revision + 1 });
        expect(fijar.estado).toBe(200); expect(fijar.texto).not.toContain(secreto);

        await page.goto(`/admin/apuntes?ver=${id}`);
        const ventana = page.getByRole("dialog", { name: "Confirma que eres tú" }), hoja = page.getByRole("region", { name: "Apunte" });
        await expect(ventana).toBeVisible(); await expect(page.locator("body")).not.toContainText(secreto);
        // Un código sirve una vez: si es el mismo con que se entró, se espera el siguiente.
        for (let i = 0; i < 2 && await ventana.isVisible(); i++) {
            await ventana.getByLabel("Código de 6 dígitos").fill(codigo(readFileSync(process.env.ADMIN_PRUEBA_TOTP!, "utf8").trim()));
            await expect(ventana.getByRole("alert").or(hoja.getByText(secreto)).first()).toBeVisible();
            if (await ventana.isVisible()) await page.waitForTimeout(30_000 - (Date.now() % 30_000) + 400);
        }
        await expect(hoja.getByText(secreto)).toBeVisible();
        expect(sql(`SELECT count(*) FROM "AuditLog" WHERE action = 'identity.confirmed' AND "createdAt" > (now() at time zone 'utc') - interval '2 minutes'`)).not.toBe("0");
    } finally { await pedir("DELETE", `/${id}`); }
});
