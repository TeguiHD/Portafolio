import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";
import { expect, test } from "@playwright/test";
import { JSDOM } from "jsdom";
import { abreAnillo, adentro, alBorde, diceDistancia, planosCerca, puntosCerca, zonaDe, type Indice } from "../../src/lib/evacuacion";
import { abrePlano, dibuja, vistaDe } from "../../src/modules/emergencia/cliente/dibujo";
import { haciaPunto, mensaje } from "../../src/modules/emergencia/cliente/mensaje";
import { AVISOS, MANDA, ORDENES, PROHIBIDAS, REVISADO, TELEFONOS } from "../../src/modules/emergencia/ordenes";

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
    for (const o of ORDENES) { expect(o.orden.split(/\s+/).length, o.id).toBeLessThan(15); expect(o.fuente.url).toMatch(/^https:\/\/senapred\.cl\//); }
    const textos = [MANDA, ...ORDENES.flatMap((o) => [o.si, o.orden, o.ultimo ?? "", ...o.puntos.map((p) => p.t)]), ...AVISOS.map((a) => a.que), ...["src/modules/emergencia/documento.ts", "src/modules/emergencia/cliente/cerca.ts"].flatMap((f) => [...readFileSync(f, "utf8").matchAll(/"([^"\n]*[ .][^"\n]*)"|>([^<>{}\n]{4,})</g)].map((m) => m[1] ?? m[2]!))];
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
    expect(b.equals(readFileSync("public/emergencia/cerca.js")), "correr node scripts/emergencia/armar.mjs").toBe(true); expect(v.programa).toBe(createHash("sha256").update(b).digest("hex").slice(0, 12)); expect(b.length).toBeLessThan(20_000);
});

/** La página de verdad, con el programa que se publica. El documento lleva «server-only», que afuera de Next no se deja importar. */
async function pagina(ancla = "") {
    const { build } = await import("esbuild"), { outputFiles } = await build({ entryPoints: ["src/modules/emergencia/documento.ts"], bundle: true, write: false, format: "esm", platform: "node", tsconfig: "tsconfig.json", logLevel: "error", alias: { "server-only": "./tests/e2e/datos/nada.js" } });
    const { documento } = (await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0]!.contents).toString("base64")}`)) as { documento(d: { nonce: string; sitio: string; tarjeta: string }): string };
    const dom = new JSDOM(documento({ nonce: "a", sitio: "https://devnico.cl", tarjeta: "https://devnico.cl/t.jpg" }), { url: `https://devnico.cl/emergencia${ancla}`, runScripts: "outside-only" });
    Object.assign(dom.window, { fetch: () => new Promise(() => {}) }); new Script(`(()=>{${readFileSync("public/emergencia/cerca.js", "utf8").replaceAll("import.meta.url", '"https://devnico.cl/emergencia/cerca.js"')}})()`).runInContext(dom.getInternalVMContext()); return dom.window;
}
test("un enlace a una orden la muestra abierta, también si se toca con la página ya abierta", async () => {
    const abiertas = (w: Awaited<ReturnType<typeof pagina>>) => [...w.document.querySelectorAll<HTMLDetailsElement>("details[open]")].map((d) => d.id);
    for (const o of ORDENES) expect(abiertas(await pagina(`#${o.id}`)), o.id).toEqual([o.id]);
    const w = await pagina(); expect(abiertas(w)).toEqual([]); w.location.hash = "#incendio"; await new Promise((r) => setTimeout(r, 20)); expect(abiertas(w)).toEqual(["incendio"]); expect(abiertas(await pagina("#telefonos"))).toEqual([]);
});
test("dice el día en que se leyeron las órdenes, no el día en que SENAPRED las cambió", async () => {
    expect(REVISADO).toBe("2026-12-28"); expect((await pagina()).document.querySelector("footer")!.textContent).toContain("Las órdenes son de SENAPRED, leídas en su sitio el 28 de diciembre de 2026.");
});
