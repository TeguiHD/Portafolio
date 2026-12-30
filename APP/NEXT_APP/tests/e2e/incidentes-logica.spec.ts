import { expect, test } from "@playwright/test";
import { NextRequest } from "next/server.js";
import { cargarServidor, redisFalso } from "./servidor-de-prueba";

/**
 * Cada sondeo a una ruta trampa deja un registro. Una sola dirección mandaba miles al día con 23 KB cada uno, y con eso se llenaba el disco de la base.
 */
type Fila = { type: string; ipHash: string; path?: string; userAgent?: string; resolved?: boolean; details?: Record<string, unknown> };
const SECRETO = "secreto-de-prueba";

async function montar() {
    const filas: Fila[] = [], redis = redisFalso();
    const { POST } = await cargarServidor<{ POST(q: NextRequest): Promise<Response> }>("src/app/api/admin/security/incidents/route.ts", {
        "@/lib/auth": { auth: async () => null }, "@/lib/permission-check": { hasPermission: async () => false }, "@/generated/prisma/client": { SecuritySeverity: {} },
        "@/lib/prisma": { prisma: { securityIncident: { create: async ({ data }: { data: Fila }) => { filas.push(data); return { id: "x", ...data }; } } } },
        "@/lib/redis": redis.modulo,
    });
    const mandar = (cuerpo: object, secreto = SECRETO) => POST(new NextRequest("http://sitio/api/admin/security/incidents", { method: "POST", headers: { "x-internal-secret": secreto }, body: JSON.stringify(cuerpo) }));
    return { filas, redis, mandar };
}
const sondeo = (ipHash: string, type = "honeypot") => ({ type, severity: "LOW", ipHash, path: "/wp-login.php", userAgent: "Mozilla/5.0", details: { method: "GET" } });
test.beforeAll(() => { process.env.INTERNAL_API_SECRET = SECRETO; });

test("un sondeo corriente se guarda entero y ya cerrado", async () => {
    const { filas, mandar } = await montar();
    expect((await mandar(sondeo("a"))).status).toBe(201);
    expect(filas).toMatchObject([{ type: "honeypot", path: "/wp-login.php", userAgent: "Mozilla/5.0", resolved: true, details: { method: "GET" } }]);
    expect((await mandar(sondeo("a"), "otro")).status).toBe(401); expect(filas).toHaveLength(1);
});

test("las cabeceras largas se cortan, vengan en el campo que vengan", async () => {
    const { filas, mandar } = await montar(), largo = "x".repeat(8000);
    await mandar({ ...sondeo("a"), path: `/${largo}`, userAgent: largo, details: { userAgent: largo, origin: largo, acceptLanguage: largo, city: largo, asn: largo, extra: { reason: largo } } });
    expect(filas).toHaveLength(1); expect(JSON.stringify(filas[0]).length).toBeLessThan(3000);
});

test("una dirección que insiste guarda 30 por hora, y las que llegan después se siguen viendo", async () => {
    const { filas, mandar } = await montar(), estados = new Set<number>();
    for (let i = 0; i < 3500; i++) estados.add((await mandar(sondeo("insiste"))).status);
    expect(filas).toHaveLength(30); expect([...estados], "lo que no se guarda no es un error").toEqual([201, 200]);
    for (let i = 0; i < 20; i++) await mandar(sondeo(`otra-${i}`));
    expect(filas.filter((f) => f.ipHash.startsWith("otra-"))).toHaveLength(20);
    // Cada tipo cuenta aparte: los sondeos no tapan algo grave de la misma dirección.
    await mandar(sondeo("insiste", "blocked_url")); expect(filas.at(-1)).toMatchObject({ type: "blocked_url", ipHash: "insiste" });
});

/** Los sondeos pasan por el proxy de verdad, y lo que él manda llega a la ruta de verdad. */
async function porElProxy(direcciones: string[]) {
    const { filas, mandar } = await montar(), { proxy } = await cargarServidor<{ proxy(q: NextRequest): Promise<Response> }>("src/proxy.ts"), real = globalThis.fetch, dicho = [console.log, console.warn, console.error] as const, avisos: Promise<unknown>[] = [];
    globalThis.fetch = ((_: string, o: RequestInit) => { const r = mandar(JSON.parse(String(o.body)) as object); avisos.push(r); return r; }) as typeof fetch; console.log = console.warn = console.error = () => undefined;
    try { for (const ip of direcciones) await proxy(new NextRequest("https://devnico.cl/wp-login.php", { headers: { "cf-connecting-ip": ip, "user-agent": "Mozilla/5.0" } })); await Promise.all(avisos); }
    finally { globalThis.fetch = real; [console.log, console.warn, console.error] = dicho; }
    return filas;
}

test("quien cambia de dirección en cada pedido cuenta como una sola red, y no gasta lo de las demás", async () => {
    // El final de la dirección, y también las 256 redes /64 que le pueden dar a una casa.
    const suyas = Array.from({ length: 400 }, (_, i) => (i % 2 ? `2001:db8:1:2::${(i + 16).toString(16)}` : `2001:db8:1:${(i % 256).toString(16)}::1`)), ajenas = Array.from({ length: 20 }, (_, i) => `198.51.100.${i + 1}`);
    const filas = await porElProxy([...suyas, ...ajenas]);
    expect(filas).toHaveLength(50); expect(new Set(filas.map((f) => f.ipHash)).size, "cada una queda con la suya").toBe(50); expect(filas[29]).not.toHaveProperty("origen");
});

test("entre todas, 3.000 al día de cada tipo", async () => {
    const { filas, mandar } = await montar();
    for (let i = 0; i < 3200; i++) await mandar(sondeo(`d-${i}`));
    expect(filas).toHaveLength(3000);
});

test("sin Redis no se guarda nada y se contesta al momento", async () => {
    const { filas, redis, mandar } = await montar(); redis.estado.caido = true;
    const r = await Promise.race([mandar(sondeo("a")), new Promise<null>((listo) => setTimeout(() => listo(null), 1500))]);
    expect(r?.status).toBe(200); expect(filas).toHaveLength(0);
});

test("sin Redis y con el registro sin contestar, el sitio sigue respondiendo", async () => {
    const real = globalThis.fetch, dicho = [console.log, console.warn, console.error] as const; let avisos = 0;
    const { proxy } = await cargarServidor<{ proxy(q: NextRequest): Promise<Response> }>("src/proxy.ts");
    globalThis.fetch = (() => { avisos++; return new Promise(() => undefined); }) as typeof fetch; console.log = console.warn = console.error = () => undefined;
    try {
        const pedir = (ruta: string) => Promise.race([proxy(new NextRequest(`https://devnico.cl${ruta}`, { headers: { "cf-connecting-ip": "203.0.113.9", "user-agent": "Mozilla/5.0" } })), new Promise<null>((listo) => setTimeout(() => listo(null), 4000))]);
        expect((await pedir("/wp-login.php"))?.status).toBe(404); expect(avisos).toBe(1);
        expect((await pedir("/sobre-mi"))?.status).toBe(200);
    } finally { globalThis.fetch = real; [console.log, console.warn, console.error] = dicho; }
});
