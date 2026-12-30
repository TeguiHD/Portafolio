import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { nombreDelPunto } from "../../src/modules/pulse/lib/lugar";
import { cargarServidor, redisFalso } from "./servidor-de-prueba";

const ruta = async (redis = redisFalso()) => cargarServidor<{ GET: (r: Request) => Promise<Response> }>("src/app/api/pulse/context/route.ts", { "@/lib/redis": redis.modulo });

/** Hasta el 29-12-2026 el nombre se pedía a una dirección que no existe y, sin nombre, se contestaba el tiempo de Santiago. */
test("la ubicación que alguien da se nombra aquí, y nunca termina en Santiago si no está cerca", () => {
    const n = (la: number, lo: number) => { const l = nombreDelPunto(la, lo); return l.pais ? `${l.nombre}, ${l.pais}` : l.nombre; };
    expect([n(-53.16, -70.92), n(-20.21, -70.15), n(-27.15, -109.43), n(-33.45, -70.67)]).toEqual(["Punta Arenas, Chile", "Iquique, Chile", "Hanga Roa, Chile", "Santiago, Chile"]);
    expect([n(40.4, -3.7), n(-34.6, -58.4)]).toEqual(["Madrid, España", "Buenos Aires, Argentina"]);
    // En medio del Pacífico no se dice el nombre de una ciudad.
    expect(n(0, -140)).toBe("Tu ubicación");
});

test("el punto se pide sin buscarle el nombre afuera", () => {
    const texto = readFileSync("src/app/api/pulse/context/route.ts", "utf8");
    expect(texto).not.toContain("/v1/reverse"); expect(texto).toMatch(/nombreDelPunto\(lat, lon\)/);
});

test("si la fuente del tiempo tarda o se cae, se entrega lo de hace un rato y no un error; lo de hace más de una hora no se da por actual", async () => {
    const { GET } = await ruta(), real = globalThis.fetch, reloj = Date.now; let cae = false, pedidos = 0, ahora = reloj();
    const pide = async () => { const r = await GET(new Request("http://sitio/api/pulse/context?city=Santiago")); return { estado: r.status, grados: r.ok ? (await r.json()).data.temperature : null, lugar: "" }; };
    Date.now = () => ahora;
    globalThis.fetch = (async () => { pedidos++; if (cae) throw new Error("sin red"); return Response.json({ timezone: "America/Santiago", current: { time: "2026-12-30T02:00", temperature_2m: 20.4, weather_code: 0, is_day: 0, wind_speed_10m: 1.3 }, daily: { time: [], weather_code: [], temperature_2m_max: [], temperature_2m_min: [], sunrise: [], sunset: [] } }); }) as typeof fetch;
    try {
        expect(await pide()).toMatchObject({ estado: 200, grados: 20.4 }); expect(pedidos, "Santiago no se busca afuera").toBe(1);
        cae = true; ahora += 11 * 60_000; expect(await pide()).toMatchObject({ estado: 200, grados: 20.4 });
        ahora += 60 * 60_000; expect((await pide()).estado).toBe(500);
        cae = false; expect(await pide()).toMatchObject({ estado: 200, grados: 20.4 });
    } finally { globalThis.fetch = real; Date.now = reloj; }
});

test("si falla, el lugar de quien visita no queda en el registro del servidor", async () => {
    const { GET } = await ruta(), real = globalThis.fetch, escribe = console.error, dicho: unknown[] = [];
    globalThis.fetch = (async () => { throw new Error("sin red"); }) as typeof fetch; console.error = (...x: unknown[]) => { dicho.push(...x); };
    try { expect((await GET(new Request("http://sitio/api/pulse/context?lat=-20.21&lon=-70.15"))).status).toBe(500); } finally { globalThis.fetch = real; console.error = escribe; }
    expect(dicho.length).toBeGreaterThan(0); expect(dicho.every((x) => typeof x === "string")).toBe(true); expect(dicho.join(" ")).not.toMatch(/20\.21|70\.15/);
});

test("el contador de pedidos no guarda la IP, sino su huella", async () => {
    for (const f of ["tools/dns", "pulse/context", "pulse/cripto", "pulse/radar/programa"]) { const texto = readFileSync(`src/app/api/${f}/route.ts`, "utf8"); expect(texto, f).toMatch(/checkRateLimit\(`[a-z-]+:\$\{huellaDe\((origen|red)Limite\(/); expect(texto, f).not.toMatch(/checkRateLimit\(`[a-z-]+:\$\{(origen|red)Limite/); }
    const redis = redisFalso(), { GET } = await ruta(redis), real = globalThis.fetch, escribe = console.error;
    globalThis.fetch = (async () => { throw new Error("sin red"); }) as typeof fetch; console.error = () => undefined;
    try { await GET(new Request("http://sitio/api/pulse/context?lat=-20.21&lon=-70.15", { headers: { "cf-connecting-ip": "203.0.113.77", "x-real-ip": "203.0.113.77", "x-forwarded-for": "203.0.113.77" } })); } finally { globalThis.fetch = real; console.error = escribe; }
    expect([...redis.cuentas.keys()].length).toBeGreaterThan(0); expect([...redis.cuentas.keys()].join(" ")).not.toContain("203.0.113");
});
