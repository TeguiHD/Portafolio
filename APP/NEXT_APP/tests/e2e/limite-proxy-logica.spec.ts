import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { claveLimiteProxy, esPrimerExceso, hacerLugar, reglaLimite } from "../../src/lib/limite-proxy";

/**
 * El límite del proxy contaba /api/admin con el mismo contador que toda la API (visitas, finanzas…) pero con el tope de
 * admin (50/min): a ritmo normal el panel sumaba 42 en su peor minuto, y cada pedido rechazado era una falta: tres
 * rechazos seguidos bloqueaban todo el panel 15 min (25-11-2026). Lo mismo en /api/auth: consultar la sesión (30/min)
 * gastaba el cupo de entrar (10/min) y el de pedir otra clave (3/h).
 */
const IP = "203.0.113.7";

test.describe("sin navegador: límite de pedidos del proxy", () => {
    test("cada regla tiene su propio tope y su propia ventana", () => {
        expect(reglaLimite("/api/admin/notifications")).toMatchObject({ categoria: "admin", cuenta: "admin", limite: 50, ventanaMs: 60_000 });
        expect(reglaLimite("/api/auth/llaves/entrar"), "abrir la página de acceso no gasta los intentos de entrar").toMatchObject({ categoria: "auth", cuenta: "auth-llaves", limite: 20 });
        for (const ruta of ["/api/auth/llaves", "/api/auth/llaves/alta", "/api/auth/llaves/abc"]) expect(reglaLimite(ruta), "el perfil cuenta aparte de la entrada").toMatchObject({ cuenta: "llaves-perfil", limite: 40 });
        expect(reglaLimite("/api/auth/providers"), "la lista de formas de entrar no gasta un intento").toMatchObject({ cuenta: "auth-sesion" });
        expect(reglaLimite("/api/auth/callback/llave")).toMatchObject({ categoria: "auth", cuenta: "auth", limite: 10 });
        expect(reglaLimite("/api/auth/session")).toMatchObject({ categoria: "auth", cuenta: "auth-sesion", limite: 30, ventanaMs: 60_000 });
        expect(reglaLimite("/api/auth/callback/credentials")).toMatchObject({ categoria: "auth", cuenta: "auth", limite: 10, ventanaMs: 60_000 });
        expect(reglaLimite("/api/finance/ocr/scan")).toMatchObject({ categoria: "finance", cuenta: "ocr", limite: 10 });
        expect(reglaLimite("/api/finance/accounts")).toMatchObject({ categoria: "api", cuenta: "finance", limite: 100 });
        expect(reglaLimite("/api/analytics")).toMatchObject({ categoria: "api", cuenta: "api", limite: 100 });
        for (const r of ["/api/mapa/mundo/calles/14/4976/9858.gz", "/api/mapa/base/11/610/1256"]) expect(reglaLimite(r), "pasear por el mapa no gasta el cupo del resto").toMatchObject({ categoria: "api", cuenta: "mapa-base", limite: 600 });
        for (const r of ["/api/mapa/hoy", "/api/mapa/tiempo", "/api/mapa/planeta", "/api/mapa/planeta/focos/a1b2c3d4/1-4-9.gz"]) expect(reglaLimite(r), "mover las 48 horas de tres capas cabe en un minuto, y no gasta el cupo del resto").toMatchObject({ categoria: "api", cuenta: "mapa", limite: 300 });
    });

    test("dos rutas con distinto tope o ventana nunca comparten contador", () => {
        const rutas = ["/api/admin/x", "/api/auth/session", "/api/auth/csrf", "/api/auth/signout", "/api/auth/callback/credentials",
            "/api/finance/ocr/x", "/api/finance/accounts", "/api/analytics", "/api/tools/regex-ai", "/api/mapa/mundo/calles/1/0/0.gz", "/api/mapa/base/1/0/0", "/api/mapa/tiempo", "/blog"];
        const porCuenta = new Map<string, string>();
        for (const r of rutas) {
            const g = reglaLimite(r), firma = `${g.limite}/${g.ventanaMs}`, clave = claveLimiteProxy(IP, r);
            if (porCuenta.has(clave)) expect(porCuenta.get(clave), `${r} comparte ${clave}`).toBe(firma);
            porCuenta.set(clave, firma);
        }
        expect(claveLimiteProxy(IP, "/api/admin/x")).not.toBe(claveLimiteProxy(IP, "/api/analytics"));
        expect(claveLimiteProxy(IP, "/api/auth/session")).not.toBe(claveLimiteProxy(IP, "/api/auth/callback/credentials"));
    });

    test("una falta es un minuto excedido: solo el primer pedido sobre el tope la suma", () => {
        expect(esPrimerExceso(50, 50)).toBe(false);
        expect(esPrimerExceso(51, 50)).toBe(true);
        expect(esPrimerExceso(52, 50)).toBe(false);
        expect(esPrimerExceso(200, 50)).toBe(false);
    });

    test("el proxy usa la regla y la falta por minuto (con Redis y en memoria)", () => {
        const proxy = readFileSync("src/proxy.ts", "utf8");
        expect(proxy).toContain("reglaLimite(pathname)");
        expect(proxy.match(/esPrimerExceso\(/g)?.length ?? 0).toBeGreaterThanOrEqual(2);
        expect(proxy).not.toMatch(/limit = 50\s+\/\/ 50 admin requests per minute/);
    });
});

test("sin Redis, los contadores en memoria no crecen para siempre", () => {
    const m = new Map<string, { vence: number }>(), anotar = (k: string, vence: number, ahora: number) => { if (!m.has(k)) hacerLugar(m, (c) => ahora > c.vence, 100); m.set(k, { vence }); };
    // Vencidos: se van todos y quedan los vigentes.
    for (let i = 0; i < 99; i++) anotar(`v${i}`, 10, 0); anotar("vigente", 1_000, 0); anotar("nuevo", 1_000, 50);
    expect([...m.keys()]).toEqual(["vigente", "nuevo"]);
    // Todos vigentes (miles de direcciones a la vez): salen los más antiguos y nunca pasa del tope.
    for (let i = 0; i < 5_000; i++) { anotar(`d${i}`, 1_000, 50); expect(m.size).toBeLessThanOrEqual(100); }
    expect(m.has("d4999")).toBe(true); expect(m.has("vigente")).toBe(false);
});

test("los datos de /planeta tienen su propia cuenta", () => {
    expect(reglaLimite("/api/planeta/lugar/30-27.gz")).toMatchObject({ cuenta: "planeta", limite: 300 }); expect(reglaLimite("/api/planetas").cuenta).toBe("api");
    // Las fotos de satélite cuestan mucho más que un archivo: no comparten la cuenta de 300.
    expect(reglaLimite("/api/planeta/fotos")).toMatchObject({ cuenta: "planeta-fotos", limite: 20 });
});
