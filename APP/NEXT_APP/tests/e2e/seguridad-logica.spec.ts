import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { cargarServidor } from "./servidor-de-prueba";
import { expect, test } from "@playwright/test";
import { CABECERA_RUTA, bloqueaApiSinMfa, rutaDePeticion } from "../../src/lib/auth/ruta-peticion";
import { CUENTA, POR_ORIGEN, clavesDeIntento, debeBloquearCuenta } from "../../src/lib/auth/politica-ingreso";
import { nombresDeConsulta, soloOrigen } from "../../src/lib/telemetria-segura";
import { ALFABETO_CODIGO, LARGO_CODIGO, codigoDeCliente, crearCodigoCompartir, huellaCompartir, limpiarCodigoCompartir } from "../../src/lib/codigos-acceso";
import { jsonParaScript } from "../../src/lib/json-en-script";

/** Auditoría del 20-12-2026. Cada prueba fija una falla encontrada en el código: si vuelve, se pone roja. */
const SRC = join(process.cwd(), "src");
const leer = (ruta: string) => readFileSync(join(SRC, ruta), "utf8");
function archivos(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        if (e.name === "generated" || e.name === "node_modules") return [];
        const p = join(dir, e.name);
        return e.isDirectory() ? archivos(p) : /\.(ts|tsx|js|css)$/.test(e.name) ? [p] : [];
    });
}

test.describe("sin navegador: el bloqueo de la API sin segundo factor", () => {
    test("la ruta sale solo de la cabecera que pone el proxy, no de las que escribe el visitante", () => {
        const falsas = new Headers({
            referer: "https://devnico.cl/admin/profile", "next-url": "/admin/profile", "x-invoke-path": "/api/profile",
            "x-matched-path": "/api/profile", "x-next-pathname": "/api/auth/session", [CABECERA_RUTA]: "/api/finance/accounts",
        });
        expect(rutaDePeticion(falsas)).toBe("/api/finance/accounts");
        falsas.delete(CABECERA_RUTA);
        expect(rutaDePeticion(falsas)).toBeNull();
    });

    test("sin segundo factor solo pasan las páginas, el perfil y el propio ingreso", () => {
        for (const r of ["/admin", "/admin/profile", "/api/auth/session", "/api/auth/mfa/setup", "/api/profile"]) expect(bloqueaApiSinMfa(r, false), r).toBe(false);
        for (const r of ["/api/finance/accounts", "/api/admin/users", "/api/clients/share", "/api/profile/otra", "/api/authx"]) expect(bloqueaApiSinMfa(r, false), r).toBe(true);
        // Formas distintas de escribir la misma ruta.
        for (const r of ["/%61pi/finance/accounts", "//api/finance/accounts", "/API/finance/accounts", "/api/auth/../finance/accounts", "/api/%zz"]) expect(bloqueaApiSinMfa(r, false), r).toBe(true);
        // Si el proxy no dijo la ruta, se cierra.
        expect(bloqueaApiSinMfa(null, false)).toBe(true);
        for (const r of ["/api/finance/accounts", null]) expect(bloqueaApiSinMfa(r, true)).toBe(false);
    });

    test("el proxy pisa la cabecera en cada petición y el acceso no mira ninguna otra", () => {
        expect(leer("proxy.ts")).toMatch(/requestHeaders\.set\(CABECERA_RUTA, pathname\)/);
        expect(leer("lib/auth.ts")).not.toMatch(/x-invoke-path|x-matched-path|x-next-pathname|get\(["']referer["']\)/);
    });
});

test.describe("sin navegador: intentos de ingreso", () => {
    test("el tope corto es por correo y origen: un extraño no deja fuera al dueño", () => {
        const dueno = clavesDeIntento("huella-correo", "200.1.2.3"), extrano = clavesDeIntento("huella-correo", "203.0.113.9");
        expect(dueno.porOrigen).not.toBe(extrano.porOrigen);
        expect(dueno.cuenta).toBe(extrano.cuenta);
        expect(POR_ORIGEN.intentos).toBe(5);
        expect(CUENTA.intentos).toBeGreaterThanOrEqual(POR_ORIGEN.intentos * 5);
        // Una IPv6 cuenta por su /64: cambiar el final no da intentos nuevos.
        expect(clavesDeIntento("h", "2001:db8:1:2::1").porOrigen).toBe(clavesDeIntento("h", "2001:db8:1:2:ffff::9").porOrigen);
    });

    test("la cuenta se pausa recién con el tope de toda la cuenta", () => {
        expect(debeBloquearCuenta(POR_ORIGEN.intentos)).toBe(false);
        expect(debeBloquearCuenta(CUENTA.intentos)).toBe(true);
    });

    test("el ingreso compara siempre una clave y no cuenta por qué falló", () => {
        const fuente = leer("lib/auth.ts");
        expect(fuente).not.toMatch(/throw new Error\([`"'](Account (locked|suspended)|Login blocked|Too many|Access denied)/);
        expect(fuente).toMatch(/verificarRelleno\(/);
    });
});

test.describe("sin navegador: códigos que se entregan a personas", () => {
    test("el código de un cliente nuevo sale del generador criptográfico y mide 10", () => {
        const vistos = new Set(Array.from({ length: 500 }, codigoDeCliente));
        expect(vistos.size).toBe(500);
        expect(LARGO_CODIGO).toBe(10);
        for (const c of vistos) expect(c).toMatch(new RegExp(`^[${ALFABETO_CODIGO}]{${LARGO_CODIGO}}$`));
    });

    test("nada que reparta claves usa Math.random", () => {
        for (const f of ["modules/admin/clients/actions.ts", "services/sharing-service.ts", "services/quotation-access.ts", "lib/secure-token.ts", "lib/mfa.ts", "lib/codigos-acceso.ts"]) expect(leer(f), f).not.toContain("Math.random");
    });

    test("el código para compartir un cliente sobrevive a como lo muestra el panel", () => {
        for (let i = 0; i < 300; i++) {
            const { codigo, visible } = crearCodigoCompartir();
            expect(visible).toMatch(/^([a-f0-9]{8}-){7}[a-f0-9]{8}$/);
            expect(limpiarCodigoCompartir(` ${visible.toUpperCase()} \n`)).toBe(codigo);
            expect(huellaCompartir(limpiarCodigoCompartir(visible))).toBe(huellaCompartir(codigo));
        }
        expect(huellaCompartir("a")).not.toBe(huellaCompartir("b"));
    });
});

test.describe("sin navegador: lo que queda en los registros", () => {
    test("de la dirección se guardan los nombres de los parámetros, no lo que traían", () => {
        expect(nombresDeConsulta("?email=ana%40correo.cl&token=abc&email=x")).toBe("email,token");
        expect(nombresDeConsulta("")).toBeUndefined();
        expect(nombresDeConsulta(`?${"a".repeat(400)}=1`)!.length).toBeLessThanOrEqual(200);
    });

    test("del sitio de origen se guarda el origen", () => {
        expect(soloOrigen("https://devnico.cl/amigo-secreto/entrar?k=secreto#x")).toBe("https://devnico.cl");
        expect(soloOrigen("cualquier cosa")).toBeUndefined();
        expect(soloOrigen(null)).toBeUndefined();
    });

    test("la herramienta de regex no guarda lo que escribió la persona", () => {
        const fuente = leer("app/api/tools/regex-ai/route.ts");
        expect(fuente).not.toMatch(/prompt: prompt\.slice|regex: regex\.slice|regex: result\.regex \|\| null/);
    });
});

test("sin navegador: un JSON dentro de <script> no puede cerrarlo", () => {
    const salida = jsonParaScript({ t: "</script><script>alert(1)</script><!--", u: "\u2028\u2029", n: 1 });
    expect(salida).not.toMatch(/[<>\u2028\u2029]/);
    expect(JSON.parse(salida)).toEqual({ t: "</script><script>alert(1)</script><!--", u: "\u2028\u2029", n: 1 });
    expect(leer("components/seo/JsonLd.tsx")).toContain("jsonParaScript(block)");
});

test.describe("sin navegador: rutas de la API", () => {
    const API = join(SRC, "app/api");
    const rutas = archivos(API).filter((f) => f.endsWith("route.ts"));
    const resto = archivos(SRC).filter((f) => !f.startsWith(API)).map((f) => readFileSync(f, "utf8")).join("\n") + readFileSync(join(SRC, "../public/sw.js"), "utf8");

    test("ninguna queda publicada sin que la app la use", () => {
        // /api/health la consulta Docker. Las de Auth.js las llama su propia librería.
        const externas = new Set(["/api/health", "/api/auth/[...nextauth]"]);
        // Nombres que solo aparecen en listas de reglas, no en una llamada.
        const sinUso = rutas.map((f) => `/${relative(join(SRC, "app"), f).replace(/\/route\.ts$/, "")}`).filter((r) => {
            if (externas.has(r)) return false;
            const base = r.replace(/\/\[[^\]]+\].*$/, "");
            const patron = r.includes("[") ? `${base}/` : base;
            return !new RegExp(`${patron.replace(/[/.]/g, "\\$&")}${r.includes("[") ? "" : "(?=[\"'`?])"}`).test(resto);
        });
        expect(sinUso).toEqual([]);
    });

    test("ninguna lee el cuerpo dos veces (secureApiEndpoint ya lo leyó)", () => {
        expect(rutas.filter((f) => { const t = readFileSync(f, "utf8"); return t.includes("secureApiEndpoint(") && t.includes("request.json()"); }).map((f) => relative(SRC, f))).toEqual([]);
    });
});

test("sin navegador: el dominio viejo no tiene permisos (vence y lo puede registrar cualquiera)", () => {
    for (const f of archivos(SRC)) expect(readFileSync(f, "utf8"), relative(SRC, f)).not.toContain("nicoholas.dev");
});

test("sin navegador: los archivos de despliegue del repositorio no traen claves por defecto", () => {
    for (const f of ["../../DOCKER/docker-compose.yml"]) {
        const t = readFileSync(join(SRC, "..", f), "utf8");
        expect(t, f).not.toMatch(/(PASSWORD|SECRET|KEY|TOKEN)[A-Z_]*:-[^}\s]{6,}\}/);
    }
});

test("sin navegador: buscar una oferta de trabajo no sigue redirecciones a ciegas", () => {
    expect(leer("services/job-scraper.ts")).not.toContain('redirect: "follow"');
});

test("el registro del servidor nunca escribe la dirección completa de quien visita", async () => {
    const dicho: string[] = [], real = [console.log, console.warn, console.error] as const, nada = async () => undefined;
    const { logSecurityEvent } = await cargarServidor<{ logSecurityEvent(e: object): void }>("src/lib/security-logger.ts", {
        "@/lib/autonomous-defense": { evaluateAndEnforce: nada }, "@/lib/threat-scoring": { computeThreatScore: async () => ({ score: 0 }), hashIp: (x: string) => `huella-${x.length}`, incrementSignal: nada }, "@/lib/read-secret": { readSecret: () => "secreto-de-prueba" },
    });
    console.log = console.warn = console.error = (...x: unknown[]) => { dicho.push(x.map(String).join(" ")); };
    try { for (const severity of ["LOW", "MEDIUM", "HIGH", "CRITICAL"]) logSecurityEvent({ severity, category: "RATE_LIMITING", action: "contacto", outcome: "BLOCKED", ipAddress: "203.0.113.77", userAgent: "Mozilla/5.0", resource: "/contacto" }); }
    finally { [console.log, console.warn, console.error] = real; }
    expect(dicho.filter((l) => l.includes("[SECURITY]"))).toHaveLength(4); expect(dicho.join("\n")).not.toContain("203.0.113.77"); expect(dicho.join("\n")).toContain("ipAddressHash");
});
