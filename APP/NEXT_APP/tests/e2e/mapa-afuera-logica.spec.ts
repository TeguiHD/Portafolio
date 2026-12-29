import { expect, test } from "@playwright/test";
import { adelgaza } from "../../src/modules/mapa/adelgaza";
import { VIA } from "../../src/modules/mapa/clases";
import { proyecta } from "../../src/modules/mapa/mercator";
import { capas, escribeCapa, LINEA } from "../../src/modules/mapa/mvt";
import { Afuera, direccion } from "../../src/modules/mapa/pagina/afuera";
import type { Encargo, Hecho } from "../../src/modules/mapa/pagina/afuera.worker";
import { Almacen, type Otro, type Tesela } from "../../src/modules/mapa/pagina/almacen";
import { CallesAfuera, puedeSerPropia } from "../../src/modules/mapa/pagina/propias";

const TESELA = escribeCapa("transportation", [{ tipo: LINEA, p: { class: "minor" }, trazos: [Int32Array.of(0, 0, 900, 900)] }]);
const en = (la: number, lo: number, z = 14): [number, number, number] => { const [x, y] = proyecta(la, lo), n = 2 ** z; return [z, Math.floor(x * n), Math.floor(y * n)]; };
const junto = () => new Promise((s) => setTimeout(s, 0));

test("al servidor se le pregunta por Chile y sus islas, y por nada que quede lejos", () => {
    for (const [n, la, lo] of [["Arica", -18.48, -70.32], ["Santiago", -33.45, -70.66], ["Puerto Williams", -54.93, -67.6], ["Hanga Roa", -27.15, -109.43], ["Juan Fernández", -33.64, -78.83], ["San Félix", -26.29, -80.1], ["Mendoza", -32.89, -68.85]] as const) expect(puedeSerPropia(...en(la, lo)), n).toBe(true);
    for (const [n, la, lo] of [["Tokio", 35.68, 139.76], ["Lima", -12.05, -77.04], ["Buenos Aires", -34.6, -58.4], ["Madrid", 40.4, -3.7], ["Auckland", -36.85, 174.76]] as const) expect(puedeSerPropia(...en(la, lo)), n).toBe(false);
    expect(puedeSerPropia(...en(35.68, 139.76, 7)), "de lejos el mundo entero es propio").toBe(true);
});

/** Un navegador de mentira: contesta lo que diga `r` y hace el trabajo del hilo aquí mismo. */
function navegador(r: (n: number) => Response | Promise<Response>, hilo: "bien" | "se cae" = "bien") {
    const g = globalThis as unknown as { fetch: unknown; Worker: unknown; Path2D: unknown }, antes = { fetch: g.fetch, Worker: g.Worker, Path2D: g.Path2D }, pedidas: string[] = [], opciones: RequestInit[] = []; let cortadas = 0, hilos = 0;
    g.fetch = (u: string, o: RequestInit) => { pedidas.push(u); opciones.push(o); return new Promise((da, no) => { o.signal!.addEventListener("abort", () => { cortadas++; no(new DOMException("cortada", "AbortError")); }); Promise.resolve(r(pedidas.length)).then(da, no); }); };
    g.Worker = class { onmessage?: (e: { data: Hecho }) => void; onerror?: () => void; constructor() { hilos++; } terminate() {}
        postMessage({ id, z, b }: Encargo) { queueMicrotask(() => { if (hilo === "se cae" && hilos === 1) return this.onerror?.(); let partes: Hecho["partes"] = null; try { partes = [new Uint8Array(adelgaza(new Uint8Array(b), z, "openmaptiles")), ...(z === 14 ? [1, 2, 3, 4].map((k) => new Uint8Array([k])) : [])]; } catch { /* ilegible */ } this.onmessage?.({ data: { id, partes } }); }); } };
    // Los caminos se arman con esto, que fuera de un navegador no existe.
    g.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
    return { pedidas, opciones, get cortadas() { return cortadas; }, get hilos() { return hilos; }, vuelve() { Object.assign(g, antes); } };
}
const cuerpo = (b: Uint8Array, estado = 200) => new Response(new Uint8Array(b), { status: estado });
const nunca = () => new AbortController().signal;

test.describe("lo que se le pide a OpenFreeMap", () => {
    test.describe.configure({ mode: "serial" });
    let n: ReturnType<typeof navegador>; test.afterEach(() => { n.vuelve(); });

    test("se pide una vez, a una dirección fija y sin credenciales; las casas salen de la misma descarga", async () => {
        n = navegador(() => cuerpo(TESELA)); const a = new Afuera();
        const [p, q] = await Promise.all([a.trae("calles", 14, 5, 9, nunca()), a.trae("calles", 14, 5, 9, nunca())]); expect(p).toBe(q);
        const [c] = capas(p, () => true); c!.lee(0); expect(c!.nombre).toBe("vias"); expect(c!.de(c!.claves.indexOf("k"))).toBe(VIA.calle);
        // El cuarto de abajo a la derecha es el último de los cuatro.
        expect([...(await a.trae("casas", 15, 11, 19, nunca()))]).toEqual([4]); expect([...(await a.trae("casas", 15, 10, 18, nunca()))]).toEqual([1]);
        expect(n.pedidas).toEqual(["https://tiles.openfreemap.org/planet/latest/14/5/9.pbf"]); expect(direccion(1, 2, 3)).toBe("https://tiles.openfreemap.org/planet/latest/1/2/3.pbf"); expect(n.opciones[0]).toMatchObject({ credentials: "omit", referrerPolicy: "no-referrer" });
    });
    test("lo raro falla y no queda guardado: otro estado, algo que no es una tesela, una demasiado grande", async () => {
        const malas = [cuerpo(TESELA, 500), cuerpo(TESELA, 404), cuerpo(new TextEncoder().encode("<html>")), cuerpo(new Uint8Array(3_100_000))];
        n = navegador((k) => malas[k - 1] ?? cuerpo(TESELA)); const a = new Afuera();
        for (const dice of [/500/, /404/, /ilegible/, /grande/]) await expect(a.trae("calles", 14, 1, 1, nunca())).rejects.toThrow(dice);
        expect((await a.trae("calles", 14, 1, 1, nunca())).length, "cuando se arregla, llega").toBeGreaterThan(0); expect(n.pedidas.length).toBe(5);
    });
    test("el mar abierto llega sin contenido, y eso no es una falla", async () => {
        n = navegador((k) => (k === 1 ? cuerpo(new Uint8Array(0)) : new Response(null, { status: 204 }))); const a = new Afuera();
        expect((await a.trae("calles", 14, 1, 1, nunca())).length).toBe(0); expect((await a.trae("casas", 15, 2, 2, nunca())).length).toBe(0); expect((await a.trae("calles", 14, 2, 2, nunca())).length).toBe(0); expect(n.pedidas.length).toBe(2);
    });
    test("la descarga se corta solo cuando ya no la espera nadie", async () => {
        const abre: (() => void)[] = []; n = navegador(() => new Promise((s) => { abre.push(() => s(cuerpo(TESELA))); })); const a = new Afuera(), una = new AbortController(), otra = new AbortController();
        const p = a.trae("calles", 14, 5, 9, una.signal), q = a.trae("casas", 15, 10, 18, otra.signal); await junto();
        una.abort(); await expect(p).rejects.toThrow("cortada"); expect(n.cortadas).toBe(0); abre[0]!(); expect((await q).length).toBe(1);
        const r = a.trae("calles", 14, 7, 7, otra.signal); await junto(); otra.abort(); await expect(r).rejects.toThrow("cortada"); await junto(); expect(n.cortadas).toBe(1);
        expect(await Promise.race([a.trae("calles", 14, 7, 7, nunca()).then(() => "llegó"), junto().then(() => { abre[2]!(); return junto(); }).then(() => junto()).then(() => "espera")]), "después de cortarla se puede pedir de nuevo").toBeTruthy(); expect(n.pedidas.length).toBe(3);
    });
    test("fuera de la cuadrícula no sale nada", async () => {
        n = navegador(() => cuerpo(TESELA)); const a = new Afuera();
        for (const [z, x, y] of [[-1, 0, 0], [15, 0, 0], [3, 8, 0], [3, 0, -1], [1.5, 0, 0], [NaN, 0, 0]] as const) await expect(a.trae("calles", z, x, y, nunca())).rejects.toThrow(/cuadrícula/);
        await expect(a.trae("casas", 14, 1, 1, nunca())).rejects.toThrow(/casas/); expect(n.pedidas).toEqual([]);
    });
    test("si el hilo se cae, nadie queda esperando y el siguiente parte con otro", async () => {
        n = navegador(() => cuerpo(TESELA), "se cae"); const a = new Afuera();
        await expect(a.trae("calles", 14, 1, 1, nunca())).rejects.toThrow(/ilegible/); expect((await a.trae("calles", 14, 1, 1, nunca())).length).toBeGreaterThan(0); expect(n.hilos).toBe(2);
    });
});

test.describe("quién entrega cada tesela", () => {
    test.describe.configure({ mode: "serial" });
    let n: ReturnType<typeof navegador>; test.afterEach(() => { n.vuelve(); });
    const espera = (a: Almacen, z: number, x: number, y: number, llega: Tesela[]) => { llega.length = 0; a.pide(z, x, y); return expect.poll(() => llega.at(-1)).toMatchObject({ z, x, y }); };

    test("sin aceptar, lo que no se tiene queda como falta y no se le pide a nadie más", async () => {
        n = navegador(() => new Response(null, { status: 404 })); const llega: Tesela[] = [], a = new Almacen((z, x, y) => `/propio/${z}/${x}/${y}`, (t) => llega.push(t));
        await espera(a, 14, 1, 1, llega); expect(llega[0]).toMatchObject({ falla: true }); expect(llega[0]!.ajena).toBeUndefined(); expect(n.pedidas).toEqual(["/propio/14/1/1"]); a.cierra();
    });
    test("aceptadas, lo que falta aquí se pide allá, y lo que queda lejos se pide allá de una vez", async () => {
        n = navegador(() => new Response(null, { status: 404 })); const llega: Tesela[] = [], allá: string[] = []; let otro: Otro | null = null;
        const a = new Almacen((z, x, y) => `/propio/${z}/${x}/${y}`, (t) => llega.push(t), () => otro); await espera(a, 14, 1, 1, llega); expect(llega.at(-1)!.falla).toBe(true);
        otro = { antes: (_z, x) => x > 100, trae: async (z, x, y) => { allá.push(`${z}/${x}/${y}`); return adelgaza(TESELA, z, "openmaptiles"); } };
        expect(a.pide(14, 1, 1).falla, "la que faltaba no se vuelve a pedir sola").toBe(true); a.deNuevo();
        await espera(a, 14, 1, 1, llega); expect(llega.at(-1)).toMatchObject({ ajena: true }); expect(llega.at(-1)!.d).toBeTruthy(); await espera(a, 14, 200, 1, llega);
        expect(allá).toEqual(["14/1/1", "14/200/1"]); expect(n.pedidas).toEqual(["/propio/14/1/1", "/propio/14/1/1"]);
        // Al quitarlas se van también las que ya estaban a la vista.
        otro = null; a.deNuevo(); expect(a.ve(14, 200, 1)).toBeUndefined(); a.cierra();
    });
});

test("se aceptan una vez, se recuerdan y se quitan; sin permiso para guardar, valen mientras la página esté abierta", async () => {
    const g = globalThis as unknown as { localStorage?: unknown }, antes = Object.getOwnPropertyDescriptor(g, "localStorage"), m = new Map<string, string>(); let armadas = 0, cerradas = 0;
    const arma = async () => { armadas++; if (armadas === 1) throw new Error("no bajó el programa"); return { trae: async () => new Uint8Array(7), cierra: () => { cerradas++; } } as unknown as Afuera; };
    try {
        Object.defineProperty(g, "localStorage", { configurable: true, value: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } } });
        const c = new CallesAfuera(arma); expect(c.quien()).toBeNull(); c.elige(true); expect(c.quien()!.antes(...en(35.68, 139.76))).toBe(true); expect(new CallesAfuera(arma).aceptadas).toBe(true);
        await expect(c.quien()!.trae("calles", 14, 1, 1, nunca())).rejects.toThrow("no bajó"); expect((await c.quien()!.trae("calles", 14, 1, 1, nunca())).length, "se intenta de nuevo").toBe(7); await c.quien()!.trae("calles", 14, 1, 2, nunca()); expect(armadas).toBe(2);
        c.elige(false); await junto(); expect(c.quien()).toBeNull(); expect(cerradas).toBe(1); expect(m.size).toBe(0);
        Object.defineProperty(g, "localStorage", { configurable: true, get() { throw new Error("bloqueado"); } });
        const s = new CallesAfuera(arma); expect(s.aceptadas).toBe(false); s.elige(true); expect(s.quien()).not.toBeNull();
    } finally { if (antes) Object.defineProperty(g, "localStorage", antes); else delete g.localStorage; }
});
