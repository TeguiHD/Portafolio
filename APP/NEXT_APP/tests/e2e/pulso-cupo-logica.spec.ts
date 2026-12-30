import { expect, test } from "@playwright/test";
import { cargarServidor, redisFalso } from "./servidor-de-prueba";

/**
 * El mercado y el tiempo del blog salen de servicios gratis con un tope por minuto o por día. Con monedas o lugares inventados, una sola persona
 * lo gastaba y dejaba a las demás sin datos.
 */
const LISTA = Array.from({ length: 24 }, (_, i) => ({ id: `moneda-${i}`, symbol: `m${i}`, name: `M${i}`, current_price: 1 })), RANGOS = ["1", "7", "30", "365"];
const VALIDAS = LISTA.flatMap((m) => RANGOS.map((r) => `?id=${m.id}&rango=${r}`)), INSISTE = "203.0.113.9", OTRA = "198.51.100.7";
const TIEMPO = { timezone: "America/Santiago", current: { time: "2026-12-30T01:00", temperature_2m: 20, weather_code: 0, is_day: 0, wind_speed_10m: 3 }, results: [{ name: "Una", country: "Chile", latitude: -33.45, longitude: -70.66, timezone: "America/Santiago" }] };
const real = globalThis.fetch, escribe = console.error;
let salidas: string[], caidas: RegExp | null;
test.beforeEach(() => {
    salidas = []; caidas = null; console.error = () => undefined;
    globalThis.fetch = (async (u: string) => {
        salidas.push(String(u)); if (caidas?.test(String(u))) return new Response("{}", { status: 500 });
        return Response.json(/market_chart/.test(u) ? { prices: [[1, 1]] } : /coins\/markets/.test(u) ? LISTA : /binance/.test(u) ? [] : TIEMPO);
    }) as typeof fetch;
});
test.afterEach(() => { globalThis.fetch = real; console.error = escribe; });

async function montar(ruta: "cripto" | "context") {
    const redis = redisFalso(), { GET } = await cargarServidor<{ GET(q: Request): Promise<Response> }>(`src/app/api/pulse/${ruta}/route.ts`, { "@/lib/redis": redis.modulo });
    return { redis, pedir: (q: string, ip: string) => GET(new Request(`http://sitio/api/pulse/${ruta}${q}`, { headers: { "cf-connecting-ip": ip } })) };
}
const detalles = () => salidas.filter((u) => u.includes("market_chart")).length;

test("una moneda inventada no sale a preguntar", async () => {
    const { pedir } = await montar("cripto");
    for (let i = 0; i < 100; i++) expect((await pedir(`?id=inventada-${i}`, INSISTE)).status).toBe(404);
    expect(detalles()).toBe(0); expect((await pedir("?id=moneda-3&rango=30", INSISTE)).status).toBe(200);
});

test("quien recorre todas las monedas hace salir 20 pedidos, y a otra persona no le falta nada", async () => {
    const { pedir } = await montar("cripto"), estados: number[] = [];
    for (let v = 0; v < 3; v++) for (const q of VALIDAS) estados.push((await pedir(q, INSISTE)).status);
    expect(detalles()).toBe(20); expect(new Set(estados)).toEqual(new Set([200, 429]));
    // Lo ya guardado no gasta cupo: sigue saliendo para quien lo gastó.
    expect((await pedir(VALIDAS[0]!, INSISTE)).status).toBe(200);
    for (const q of ["", VALIDAS[95]!]) expect((await pedir(q, OTRA)).status, q).toBe(200);
});

test("con la lista de monedas caída, el freno sigue", async () => {
    const { pedir } = await montar("cripto"); caidas = /coins\/markets/;
    expect((await pedir("?id=bitcoin", OTRA)).status).toBe(200);
    for (let i = 0; i < 60; i++) await pedir(`?id=inventada-${i}`, INSISTE);
    expect(detalles()).toBe(21);
    // Y la lista no se vuelve a pedir en cada visita: basta con saber que falló hace un momento.
    for (let i = 0; i < 40; i++) await pedir("", OTRA);
    expect(salidas.filter((u) => /coins\/markets/.test(u))).toHaveLength(1);
});

test("mil lugares de una misma persona son 60 pedidos, y Santiago y los lugares de las demás siguen saliendo", async () => {
    const { pedir } = await montar("context"); await pedir("?city=Santiago", OTRA); await pedir("?lat=-41.47&lon=-72.94", OTRA);
    for (let i = 0; i < 1000; i++) await pedir(`?lat=${(-30 + i / 100).toFixed(2)}&lon=-70.13`, INSISTE);
    expect(salidas).toHaveLength(62);
    await pedir("?city=Santiago", OTRA); await pedir("?lat=-41.47&lon=-72.94", OTRA); expect(salidas, "lo que se negó no bota lo guardado de las demás").toHaveLength(62);
    const no = await pedir("?lat=-19.99&lon=-60", INSISTE); expect(no.status).toBe(429); expect(((await no.json()) as { error: string }).error).toMatch(/Prueba de nuevo/);
    expect((await pedir("?city=Santiago", INSISTE)).status, "Santiago es de todas las visitas").toBe(200);
    expect((await pedir("?lat=-20.21&lon=-70.15", OTRA)).status).toBe(200); expect((await pedir("?city=Iquique", OTRA)).status).toBe(200);
});

test("una casa con muchas redes IPv6 cuenta como una", async () => {
    const { pedir } = await montar("context");
    for (let i = 0; i < 200; i++) await pedir(`?lat=${(-30 + i / 100).toFixed(2)}&lon=-70.13`, `2001:db8:1:${i.toString(16)}::1`);
    expect(salidas).toHaveLength(60); expect((await pedir("?lat=-20.21&lon=-70.15", "2001:db8:2::1")).status).toBe(200);
});

test("el punto sale redondeado a dos decimales aunque llegue con todos: es lo que dice /privacidad", async () => {
    const { pedir } = await montar("context");
    for (let i = 0; i < 100; i++) expect((await pedir(`?lat=-20.2134${i}&lon=-70.1512${i}`, OTRA)).status).toBe(200);
    expect(salidas).toHaveLength(1); expect(salidas[0]).toContain("latitude=-20.21&longitude=-70.15&");
});

test("sin Redis no se corta a nadie", async () => {
    for (const [ruta, q] of [["cripto", "?id=moneda-1"], ["context", "?lat=-20.21&lon=-70.15"]] as const) {
        const { redis, pedir } = await montar(ruta); redis.estado.caido = true;
        const r = await Promise.race([pedir(q, OTRA), new Promise<null>((listo) => setTimeout(() => listo(null), 1500))]);
        expect(r?.status, ruta).toBe(200);
    }
});
