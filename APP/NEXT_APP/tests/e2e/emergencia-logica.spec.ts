import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { Script } from "node:vm";
import { expect, test } from "@playwright/test";
import { JSDOM } from "jsdom";
import { abreAnillo, adentro, alBorde, diceDistancia, planosCerca, puntosCerca, zonaDe, type Indice } from "../../src/lib/evacuacion";
import { abrePlano, dibuja, vistaDe } from "../../src/modules/emergencia/cliente/dibujo";
import { haciaPunto, mensaje } from "../../src/modules/emergencia/cliente/mensaje";
import { AVISOS, MANDA, ORDENES, PROHIBIDAS, TELEFONOS } from "../../src/modules/emergencia/ordenes";
import { ELECCIONES, SITUACIONES } from "../../src/modules/emergencia/situaciones";
import { deFocos, deRios, deSismos } from "../../src/modules/emergencia/cliente/alrededor";
import FICHAS from "../../src/modules/manual/fichas.json" with { type: "json" };
import OFICIAL from "../../src/modules/manual/oficial.json" with { type: "json" };

/** Lo contrario de abreAnillo: el formato de líneas de Google. */
function cierra(p: [number, number][]): string {
    let s = "", a = 0, b = 0;
    const v = (n: number) => { let x = n < 0 ? ~(n << 1) : n << 1; while (x >= 32) { s += String.fromCharCode((32 | (x & 31)) + 63); x >>= 5; } s += String.fromCharCode(x + 63); };
    for (const [la, lo] of p) { const i = Math.round(la * 1e5), j = Math.round(lo * 1e5); v(i - a); v(j - b); a = i; b = j; }
    return s;
}
/** Un cuadrado de 0,02° con un hueco de 0,004° al medio, cerca de Valparaíso. */
const FUERA: [number, number][] = [[-33.05, -71.64], [-33.05, -71.62], [-33.03, -71.62], [-33.03, -71.64]], HUECO: [number, number][] = [[-33.042, -71.632], [-33.042, -71.628], [-33.038, -71.628], [-33.038, -71.632]];
const anillos = [FUERA, HUECO].map(cierra).map(abreAnillo);
const indice: Indice = { edicion: "2026-10-29", comunas: [["05101", "Valparaíso", -33.05, -71.64, -33.03, -71.62, 2], ["05501", "Quillota", null as never, null as never, null as never, null as never, 1]], puntos: [[-33.052, -71.63, "05101", "Plaza"], [-33.06, -71.63, "05101", null], [-32.88, -71.25, "05501", null]] };

test("adentro, en el hueco, a menos de 200 m y afuera", () => {
    expect(adentro(anillos, -33.045, -71.635)).toBe(true); expect(adentro(anillos, -33.04, -71.63), "un hueco del plano no se evacúa").toBe(false);
    expect(zonaDe(anillos, -33.045, -71.635).e).toBe("adentro"); expect(zonaDe(anillos, -33.0515, -71.63).e, "a 167 m").toBe("borde"); expect(zonaDe(anillos, -33.053, -71.63).e, "a 333 m").toBe("afuera");
    expect(zonaDe(anillos, -33.053, -71.63, 150).e, "con 150 m de error puede estar en la franja").toBe("borde"); expect(zonaDe([], -33.45, -70.66).e).toBe("sin-plano"); expect(zonaDe(anillos, -33.45, -70.66).e, "a cien kilómetros no se dice «afuera»").toBe("sin-plano");
    expect(alBorde(anillos, -33.0515, -71.63)).toBeCloseTo(166, -1);
});

test("el punto oficial más cercano, y los planos que toca el círculo", () => {
    expect(puntosCerca(indice, -33.045, -71.63, 1)[0]).toMatchObject({ nombre: "Plaza", hacia: "sur" }); expect(planosCerca(indice, -33.053, -71.63, 500)).toEqual(["05101"]); expect(planosCerca(indice, -33.45, -70.66, 5000)).toEqual([]);
    expect([diceDistancia(3), diceDistancia(231), diceDistancia(1410)]).toEqual(["10 m", "240 m", "1,5 km"]);
});

test("cada orden cabe en quince palabras, tiene su fuente y nada promete de más", () => {
    for (const o of ORDENES) { expect(o.orden.split(/\s+/).length, o.id).toBeLessThan(15); expect(o.fuente.url).toMatch(o.id === "gas" ? /^https:\/\/www\.sec\.cl\// : /^https:\/\/senapred\.cl\//); expect(o.leida).toMatch(/^2026-12-\d\d$/); }
    const textos = [MANDA, ...ORDENES.flatMap((o) => [o.si, o.orden, o.ultimo ?? "", ...o.puntos.map((p) => p.t)]), ...AVISOS.map((a) => a.que), ...["src/modules/emergencia/documento.ts", "src/modules/emergencia/situaciones.ts", "src/modules/emergencia/cliente/cerca.ts", "src/modules/emergencia/cliente/alrededor.ts", "src/modules/emergencia/cliente/pasos.ts"].flatMap((f) => [...readFileSync(f, "utf8").matchAll(/"([^"\n]*[ .][^"\n]*)"|>([^<>{}\n]{4,})</g)].map((m) => m[1] ?? m[2]!))];
    for (const t of textos) expect(t).not.toMatch(PROHIBIDAS);
    expect(TELEFONOS.map((t) => t.n), "911 y 112 no tienen fuente oficial en Chile").toEqual(["131", "132", "133", "130", "137"]);
});

test("el dibujo recorta sin cambiar la forma y no pide nada a la red", () => {
    const svg = dibuja({ v: vistaDe(-33.045, -71.635, 20, 800), planos: [abrePlano({ c: "05101", n: "Valparaíso", anillos: [cierra(FUERA), cierra(HUECO)], vias: [cierra([[-33.045, -71.635], [-33.052, -71.63]])] })], puntos: indice.puntos, yo: { la: -33.045, lo: -71.635, m: 20 }, dice: 'a "b" <c>' });
    expect(svg).not.toMatch(/NaN|Infinity|href|url\(|<c>/); const n = [...svg.match(/class="area"[^>]* d="([^"]*)"/)![1]!.matchAll(/-?\d+\.\d/g)].map((m) => Number(m[0])); expect(Math.min(...n)).toBeGreaterThanOrEqual(-9); expect(Math.max(...n)).toBeLessThanOrEqual(369);
    expect(svg.match(/>PE</g)).toHaveLength(1);
});

test("la app de mapas recibe el destino y nunca el origen; el mensaje lo manda la persona", () => {
    const p = { la: -33.052, lo: -71.63 };
    expect(haciaPunto(p, "iPhone").map((x) => x.n)).toEqual(["Apple Maps", "Google Maps"]); expect(haciaPunto(p, "Linux; Android 15")[1]!.url).toBe("geo:0,0?q=-33.05200,-71.63000"); for (const x of haciaPunto(p, "iPhone")) expect(x.url).not.toMatch(/origin|saddr/);
    expect(mensaje({ ...p, m: 18, cuando: Date.now() })).toMatch(/^Estoy en -33\.05200, -71\.63000 \(error de unos 20 m\), a las \d\d:\d\d\. https:\/\/www\.google\.com\/maps\//);
});

test("el programa publicado es el que sale de su código", async () => {
    const { compila } = (await import("../../scripts/emergencia/armar.mjs" as string)) as { compila: () => Promise<Uint8Array> }, b = Buffer.from(await compila()), v = JSON.parse(readFileSync("src/modules/emergencia/version.json", "utf8")) as { programa: string };
    expect(b.equals(readFileSync("public/emergencia/cerca.js")), "correr node scripts/emergencia/armar.mjs").toBe(true); expect(v.programa).toBe(createHash("sha256").update(b).digest("hex").slice(0, 12)); expect(b.length).toBeLessThan(24_000);
});

/** La página de verdad, con el programa que se publica. El documento lleva «server-only», que afuera de Next no se deja importar. */
async function pagina(ancla = "") {
    const { build } = await import("esbuild"), { outputFiles } = await build({ entryPoints: ["src/modules/emergencia/documento.ts"], bundle: true, write: false, format: "esm", platform: "node", tsconfig: "tsconfig.json", logLevel: "error", alias: { "server-only": "./tests/e2e/datos/nada.js" } });
    const { documento } = (await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0]!.contents).toString("base64")}`)) as { documento(d: { nonce: string; sitio: string; tarjeta: string }): string };
    const dom = new JSDOM(documento({ nonce: "a", sitio: "https://devnico.cl", tarjeta: "https://devnico.cl/t.jpg" }), { url: `https://devnico.cl/emergencia${ancla}`, runScripts: "outside-only" });
    Object.assign(dom.window, { fetch: () => new Promise(() => {}), ResizeObserver: class { observe() {} } }); new Script(`(()=>{${readFileSync("public/emergencia/cerca.js", "utf8").replaceAll("import.meta.url", '"https://devnico.cl/emergencia/cerca.js"')}})()`).runInContext(dom.getInternalVMContext()); return dom.window;
}
test("cada orden tiene su sección, un dibujo por paso y el día en que se leyó su fuente", async () => {
    const d = (await pagina()).document;
    for (const o of ORDENES) {
        const g = d.getElementById(o.id)!, pasos = [...g.querySelectorAll(".pasos > li")], n = 1 + o.puntos.length + (o.ultimo ? 1 : 0); expect(pasos.length, o.id).toBe(n);
        pasos.forEach((li, i) => { expect(li.querySelector("img")!.getAttribute("src")).toMatch(new RegExp(`^/emergencia/escenas/${o.id}-${i}\\.webp\\?v=\\w{12}$`)); expect(existsSync(`public/emergencia/escenas/${o.id}-${i}.webp`), `${o.id}-${i}`).toBe(true); });
        expect(existsSync(`public/emergencia/escenas/${o.id}-${n}.webp`), `sobra un dibujo en ${o.id}`).toBe(false); expect(g.querySelector(".fuente")!.textContent).toContain(`leída el ${Number(o.leida.slice(8))} de diciembre de 2026`);
        // Lo que no hay que hacer se ve con el signo y se oye con la palabra.
        o.puntos.forEach((p, i) => { expect(pasos[i + 1]!.classList.contains("no")).toBe(!!p.no); expect(pasos[i + 1]!.textContent!.startsWith("Esto no: ")).toBe(!!p.no); });
    }
});
test("cada cuadro de la portada lleva a algo que existe, con su dibujo", async () => {
    const d = (await pagina()).document, fichas = new Set([...FICHAS, ...OFICIAL].map((f) => f.id)); expect(SITUACIONES).toHaveLength(12);
    for (const x of SITUACIONES) expect(existsSync(`public/emergencia/escenas/${x.foto}.webp`), x.foto).toBe(true);
    for (const a of [...SITUACIONES.map((x) => x.a), ...ELECCIONES.flatMap((x) => x.ve.map((v) => v[1])), ...ORDENES.flatMap((o) => [...(o.ademas ? [o.ademas.a] : []), ...o.puntos.flatMap((p) => (p.va ? [`#${p.va.a}`] : []))])]) {
        if (a.startsWith("#")) expect(d.querySelector(`section.guia${a}`), a).not.toBeNull(); else expect(a === "/manual" || a === "/manual/comida" || fichas.has(a.replace("/manual/", "")), a).toBe(true);
    }
});
test("la versión de los dibujos es la de sus archivos", () => {
    const v = JSON.parse(readFileSync("src/modules/emergencia/version.json", "utf8")) as { escenas: string }, h = createHash("sha256"), D = "public/emergencia/escenas"; for (const f of readdirSync(D).sort()) h.update(f).update(readFileSync(`${D}/${f}`));
    expect(v.escenas, "correr node scripts/emergencia/armar.mjs").toBe(h.digest("hex").slice(0, 12));
});
test("lo que pasa cerca: distancia, rumbo y hora; sin dato lo dice y nunca que no hay peligro", () => {
    const p = { la: -33, lo: -71 }, ahora = 30_000_000 * 60_000, m = 30_000_000, fuente = { visto: m - 90, revisado: m - 5, falla: false };
    const s = (l: { t: number; m: number; la: number; lo: number }[]) => ({ hecho: m, fuente, sismos: l.map((x) => ({ k: 30, n: "", d: 0, s: "CSN", ...x })) });
    expect(deSismos(s([{ t: m - 600, m: 5, la: -33.1, lo: -71 }, { t: m - 30, m: 3.4, la: -33.5, lo: -71 }, { t: m - 1, m: 6, la: -20, lo: -70 }]), p, ahora)).toEqual({ t: "Último sismo: 3,4 a 55 km, hace 30 min", de: "Centro Sismológico Nacional, a 30 km de profundidad" });
    expect(deSismos(s([]), p, ahora)).toEqual({ t: "Ningún sismo informado a menos de 200 km", de: "Centro Sismológico Nacional, leído hace 5 min" }); expect(deSismos(null, p, ahora).t).toContain("no se pudo leer");
    const hoy = (puntos: [number, number, number][]) => ({ hecho: m, fijas: 0, fuentes: { focos: fuente, viento: fuente }, lugares: puntos.length ? [{ n: "", d: 0, la: 0, lo: 0, f: 1, frp: 1, u: m, s: [], w: null, p: puntos }] : [] });
    expect(deFocos(hoy([[-33, -70.8, m - 180], [-32, -71, m]]), p, ahora).t).toBe("Foco de calor a 19 km hacia el este, hace 3 h"); const nada = deFocos(hoy([]), p, ahora); expect(nada.t).toBe("El satélite no vio focos de calor a menos de 100 km"); expect(nada.de).toContain("última pasada hace 2 h"); expect(nada.de).toContain("puede no aparecer");
    const rio = (la: number, nivel: 1 | 2 | 3) => ({ k: "1", n: "Río Maipo", en: "El Manzano", la, lo: -71, c: 1, nivel, x: 1, umbral: 1, t: m - 60 }); expect(deRios({ hecho: m, fuente, alertas: [rio(-33.1, 3), rio(-35, 1)] }, p, ahora)).toEqual([{ t: "Río Maipo: alerta roja a 11 km", de: "Dirección General de Aguas, medido hace 1 h en El Manzano" }]);
    for (const d of [deSismos(null, p, ahora), deSismos(s([]), p, ahora), nada, deFocos(null, p, ahora), ...deRios(null, p, ahora)]) expect(`${d.t} ${d.de}`).not.toMatch(PROHIBIDAS);
});
