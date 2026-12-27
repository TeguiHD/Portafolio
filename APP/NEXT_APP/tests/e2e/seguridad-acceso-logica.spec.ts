import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { expect, test } from "@playwright/test";
import { bloqueaPorClaveTemporal } from "../../src/lib/auth/ruta-peticion";
import { confirmaAlEntrar, duracionSesionMs, largoMinimo, problemaClave } from "../../src/lib/auth/nivel";
import { marcaDeCodigo, paseVigente } from "../../src/lib/pase-cotizacion";
import { readSecret } from "../../src/lib/leer-secreto";
import { generateAccessToken } from "../../src/lib/secure-token";

/** Los dos pasos son opcionales (26-12-2026): lo que se afloja por un lado se compensa por otro, y eso queda fijo aquí. */
const SRC = join(process.cwd(), "src"), HORA = 3_600_000;
function archivos(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const p = join(dir, e.name);
        return e.name === "generated" ? [] : e.isDirectory() ? archivos(p) : /\.tsx?$/.test(e.name) ? [p] : [];
    });
}

test("entrar solo con la clave dura menos y no cuenta como haber confirmado quién es", () => {
    expect(duracionSesionMs("clave")).toBe(24 * HORA);
    expect(duracionSesionMs("dos_pasos")).toBe(7 * 24 * HORA);
    expect(duracionSesionMs("llave")).toBe(7 * 24 * HORA);
    expect(["clave", "dos_pasos", "llave"].map((i) => confirmaAlEntrar(i))).toEqual([false, true, true]);
    // Un valor que no se conoce se trata como el más débil.
    expect([confirmaAlEntrar("otro"), duracionSesionMs("otro")]).toEqual([false, 24 * HORA]);
});

test("sin dos pasos la clave es más larga, y ninguna repite la anterior ni lleva el correo", () => {
    expect([largoMinimo(false), largoMinimo(true)]).toEqual([15, 12]);
    const con = (nueva: string, dosPasos = false) => problemaClave(nueva, { actual: "la-de-siempre-2026", correo: "maria.perez@ejemplo.cl", dosPasos });
    expect(con("catorce-letras")).toMatch(/15 caracteres/);
    expect(con("catorce-letras", true)).toBeNull();
    expect(con("caballo pila grapa correcto")).toBeNull();
    expect(con("la-de-siempre-2026")).toMatch(/misma/);
    expect(con("Maria.Perez y su perro")).toMatch(/correo/);
    expect(con("aaaaaaaaaaaaaaaaaaaa")).toMatch(/repite/);
    expect(con("x".repeat(201))).toMatch(/larga/);
});

test("con una clave temporal solo se puede cambiarla", () => {
    for (const [ruta, accion] of [["/api/finance/accounts", false], ["/%61pi/admin/users", false], ["/admin/jobs", true], [null, false], [null, true]] as const) expect(bloqueaPorClaveTemporal(ruta, accion), `${ruta} ${accion}`).toBe(true);
    for (const [ruta, accion] of [["/api/auth/change-password", false], ["/api/auth/session", false], ["/cambiar-clave", false], ["/cambiar-clave", true], ["/admin", false]] as const) expect(bloqueaPorClaveTemporal(ruta, accion), `${ruta} ${accion}`).toBe(false);
});

/** Los que miran la cuenta para otra cosa: elegir qué se pide al confirmar, y no dejar que se exija sin tenerlos. */
const MIRAN = ["app/admin/profile/client.tsx", "app/api/admin/identidad/route.ts", "app/api/admin/security/dos-pasos/route.ts"];
test("si exigir los dos pasos se decide en un solo lugar", () => {
    const sueltos = archivos(SRC).filter((p) => /mfaEnabled\s*!==\s*true|!\s*\w+(\.\w+)*\.mfaEnabled\b/.test(readFileSync(p, "utf8"))).map((p) => relative(SRC, p)).filter((p) => !MIRAN.includes(p));
    expect(sueltos, "usa faltaDosPasos() de lib/politica-acceso.server").toEqual([]);
});

test("cambiar el código de una cotización corta los pases que se dieron con el anterior", () => {
    process.env.ENCRYPTION_KEY ||= "clave-solo-para-esta-prueba-0123456789";
    const q = { id: "q1", accessCode: "$argon2id$uno", client: { accessCode: null } }, pase = generateAccessToken("q1", "cliente", "web", 3600, marcaDeCodigo("$argon2id$uno"));
    expect(paseVigente(pase, q, "cliente", "web")).toBe(true);
    expect(paseVigente(pase, { ...q, accessCode: "$argon2id$dos" }, "cliente", "web")).toBe(false);
    expect(paseVigente(pase, { ...q, id: "q2" }, "cliente", "web")).toBe(false);
    expect(paseVigente(generateAccessToken("q1", "cliente", "web", 3600), q, "cliente", "web")).toBe(false);
    expect(paseVigente(`${pase}x`, q, "cliente", "web")).toBe(false);
    expect(paseVigente(undefined, q, "cliente", "web")).toBe(false);
});

test("una clave que faltaba y aparece después se lee: el vacío no se guarda", () => {
    delete process.env.CLAVE_DE_ESTA_PRUEBA;
    expect(readSecret("clave-de-esta-prueba")).toBe("");
    process.env.CLAVE_DE_ESTA_PRUEBA = "ya está";
    expect(readSecret("clave-de-esta-prueba")).toBe("ya está");
});
