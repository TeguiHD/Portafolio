import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Resumen } from "../../src/modules/mapa/ambiente/resumen";
import { cambiosDeChile } from "../../src/modules/mapa/pagina/comparado";
import { faltan, filasDeChile, filasDeLugar, type Datos, type Fila } from "../../src/modules/mapa/pagina/filas";
import { fuenteDe, vistoDe } from "../../src/modules/mapa/pagina/fuentes";
import { filasDelMundo, type FilaMundo } from "../../src/modules/mapa/pagina/planeta/filas";
import { filasDePais } from "../../src/modules/mapa/pagina/planeta/pais";
import type { Estado, PaisAhora, Planeta } from "../../src/modules/mapa/planeta/tipos";
import type { Aire, Estacion, Fuente, Hoy, Sismos } from "../../src/modules/mapa/tipos";

/** Con la fila cerrada solo se lee la cifra, bajo el título «Ahora en». Si el dato es viejo, ahí mismo va cuánto tiene. */
const T = Math.floor(Date.parse("2026-12-30T04:46:00Z") / 6e4), NBSP = "\u00a0", NORMA = 50;
const fuente = (hace: number): Fuente => ({ visto: T - hace, revisado: T - hace, falla: false });
const centros = new Map((JSON.parse(readFileSync(join("src", "modules", "mapa", "datos", "centros.json"), "utf8")) as [number, string, number, number][]).map(([k, n, la, lo]) => [k, { n, la, lo }]));
const SANTIAGO = { la: -33.4489, lo: -70.6693, comuna: 13101 }, CONCEPCION = { la: -36.827, lo: -73.0498, comuna: 8101 };

const foco = (n: string, la: number, lo: number, hace: number, f = 1): Hoy["lugares"][number] => ({ n, d: 3, la, lo, f, frp: 5, u: T - hace, s: ["NOAA-20"], w: null, p: [[la, lo, T - hace]], g: null });
const fuego = (visto: number, lugares: Hoy["lugares"]): Hoy => ({ hecho: T, ayer: 3, fuentes: { focos: fuente(visto), viento: fuente(60) }, fijas: 0, lugares });
const estacion = (n: string, la: number, lo: number, x: number, hace: number, q: "mp25" | "so2" = "mp25"): Estacion => ({ k: n, n, la, lo, c: n, m: [{ q, x, u: "µg/m³", h: q === "mp25" ? 24 : 1, t: T - hace, atrasado: hace > 180 }] });
const aire = (estaciones: Estacion[]): Aire => ({ hecho: T, fuente: { ...fuente(5), visto: Math.max(...estaciones.flatMap((e) => e.m.map((m) => m.t))) }, estaciones });
/** Una red entera, toda en Magallanes. */
const entera = (hace: number, x = 8) => Array.from({ length: 30 }, (_, i) => estacion(`Punta ${i}`, -53.1 + i / 1000, -70.9, x, hace));
const sismos = (hace: number, l: Sismos["sismos"], emsc: number | null | undefined = T - hace): Sismos => ({ hecho: T, fuente: fuente(hace), sismos: l, ...(emsc !== undefined && { emsc }) });
const sismo = (hace: number, m = 3.1, s = "CSN, Chile"): Sismos["sismos"][number] => ({ t: T - hace, m, k: 40, la: -33.2, lo: -70.9, n: "Lampa", d: 9, s });

const deChile = (d: Datos) => filasDeChile(d, T, [], centros, NORMA), deLugar = (d: Datos, s = SANTIAGO) => filasDeLugar(deChile(d), d, s, null, T, NORMA);
const una = <F extends { id: string }>(l: readonly F[], id: F["id"]): F => l.find((f) => f.id === id)!;
/** Lo que se lee con la fila cerrada, como lo arma Indicadores.tsx. */
const cerrada = (f: Pick<Fila | FilaMundo, "cifra" | "corta">) => (f.cifra === null ? "Sin datos" : `${f.cifra}${f.corta.startsWith(",") ? "" : " "}${f.corta}`.trim()).replaceAll(NBSP, " ");

test("fuego: con un satélite que miró hace 9 horas, la fila cerrada lo dice en Chile y en una comuna", () => {
    // Las distancias y las horas son las del 30-12-2026 a la 01:46.
    const d: Datos = { hoy: fuego(540, [foco("Melipilla", -33.62, -70.78, 1368), foco("Nacimiento", -37.43, -72.8, 570, 21)]) };
    expect(cerrada(una(deChile(d), "fuego"))).toBe("22 focos, hace 9 h");
    expect(cerrada(una(deLugar(d), "fuego"))).toMatch(/^2\d km, visto hace 22 h$/); expect(cerrada(una(deLugar(d, CONCEPCION), "fuego"))).toMatch(/^7\d km, visto hace 9 h$/);
    expect(una(deChile(d), "fuego").corta, "ni la cifra ni su unidad quedan solas en otro renglón").toBe(`focos, hace${NBSP}9${NBSP}h`);
});

test("fuego: sin focos y con el satélite atrasado, el cero dice hasta cuándo vale", () => {
    const d: Datos = { hoy: fuego(540, []) };
    for (const f of [una(deChile(d), "fuego"), una(deLugar(d), "fuego")]) { expect(cerrada(f)).toBe("0 focos, hace 9 h"); expect(f.nota).toBe("El satélite no vio fuego. Lo último que entregó es de ayer a las 16:46"); }
    const f = una(deChile({ hoy: fuego(40, []) }), "fuego"); expect(cerrada(f)).toBe("0 focos"); expect(f.nota).toBe("El satélite no vio fuego en 24 horas");
});

test("lo reciente queda como estaba", () => {
    const d: Datos = { hoy: fuego(40, [foco("Melipilla", -33.62, -70.78, 50)]) };
    expect(cerrada(una(deChile(d), "fuego"))).toBe("1 foco"); expect(cerrada(una(deLugar(d), "fuego"))).toMatch(/^2\d km al foco$/);
    // El satélite acaba de mirar, pero lo más cercano que vio es de anoche. Si pasó por Brasil, eso no pone al día a Chile.
    const anoche: Datos = { hoy: fuego(40, [foco("Melipilla", -33.62, -70.78, 700)]) };
    expect(cerrada(una(deLugar(anoche), "fuego"))).toMatch(/^2\d km, visto hace 11 h$/); expect(cerrada(una(deChile(anoche), "fuego"))).toBe("1 foco, hace 11 h");
});

const chile = (hace: number): Datos => ({
    hoy: fuego(hace, [foco("Melipilla", -33.62, -70.78, hace, 4)]), sismos: { ...sismos(hace, [sismo(hace + 60, 4.3)]), hecho: T - hace }, aire: aire([...entera(hace, 60), estacion("Pudahuel", -33.44, -70.75, 61, hace)]),
    luz: { hecho: T, fuente: fuente(hace), total: 31_257, comunas: [[13101, 900]], sinUbicar: { nombres: 0, clientes: 0 } },
    rios: { hecho: T, fuente: fuente(hace), alertas: [{ k: "1", n: "Río Maipo", la: -33.6, lo: -70.4, c: 13203, nivel: 3, x: 5, umbral: 4, t: T - hace }] },
    medido: { hecho: T, fuente: fuente(hace), estaciones: [{ k: "SCEL", t: T - hace, c: 31, v: 20, r: 38, d: 180, x: "" }] },
});
const est = (hace: number, n = "GDACS"): Estado => ({ estado: hace > 360 ? "atrasada" : "al-dia", fuente: n, respaldo: false, hasta: T - hace, dice: "" });
const ambiente = (hace: number): Resumen => ({ ...est(hace), n: 12, menor: 3, medio: 9, mayor: 40, ayer: null, redes: [{ n: "UBA", url: "https://x.example/" }], paises: ["DE"] });
const pais = (hace: number): PaisAhora => ({
    hecho: T, iso: "DE", nombre: "Alemania", caja: [6, 47, 15, 55], fuego: { ...est(hace), total: 340, ayer: 400, zonas: [] }, sismos: { ...est(hace), dia: 2, ayer: 1, lista: [] },
    graves: { ...est(hace), lista: [] }, cortes: { ...est(hace), mira: true, cerrados: 1, ayer: 3, lista: [] },
    medido: { fuente: fuente(hace), estaciones: [{ k: "EDDB", n: "Berlín", la: 52.4, lo: 13.5, p: 3, t: T - hace, c: 3, v: 18, r: null, d: 90, x: "lluvia" }] }, ambiente: { aire: ambiente(hace), radiacion: ambiente(hace), vertidos: ambiente(hace) },
});
const mundo = (hace: number): Planeta => ({
    hecho: T, graves: { ...est(hace), lista: [] }, sismos: { ...est(hace), lista: [] }, tsunami: { ...est(hace), avisos: [] }, fuego: { ...est(hace), v: "a", hecho: T, horas: 24, total: 57_772, zonas: [] },
    cortes: { ...est(hace), cerrados: 2, aMedias: 0, obras: 0, sinLugar: 0, paises: ["es"], lista: [], aChile: [] }, ambiente: { aire: ambiente(hace) },
});
/** Todo lo que lleva una cifra, en Chile, en una comuna, en otro país y en el mundo. El pronóstico no va: es de ahora. */
const todas = (hace: number): [string, Fila | FilaMundo][] => [
    ...deChile(chile(hace)).map((f): [string, Fila] => [`Chile, ${f.id}`, f]), ...deLugar(chile(hace)).map((f): [string, Fila] => [`Santiago, ${f.id}`, f]),
    ...filasDePais(pais(hace), T).map((f): [string, FilaMundo] => [`Alemania, ${f.id}`, f]), ...filasDelMundo(mundo(hace), T).map((f): [string, FilaMundo] => [`mundo, ${f.id}`, f]),
];

test("ninguna cifra vieja se lee como si fuera de ahora, ni en Chile, ni en otro país, ni en el mundo", () => {
    const viejas = todas(540).filter(([, f]) => f.cifra !== null), nuevas = todas(40).filter(([, f]) => f.cifra !== null);
    expect(viejas.map(([n]) => n)).toEqual(nuevas.map(([n]) => n)); expect(viejas.length).toBeGreaterThan(24);
    expect(viejas.filter(([, f]) => !/ hace \d+ h$/.test(cerrada(f))).map(([n, f]) => `${n}: ${cerrada(f)}`)).toEqual([]);
    expect(nuevas.filter(([, f]) => /hace/.test(f.corta)).map(([n, f]) => `${n}: ${cerrada(f)}`)).toEqual([]);
});
test("en otro país la edad va pegada a lo suyo, con una frase que se entiende sola", () => {
    const l = filasDePais(pais(540), T); expect(["fuego", "sismos", "cortes", "graves", "temperatura", "viento", "lluvia", "vertidos"].map((k) => cerrada(una(l, k as FilaMundo["id"])))).toEqual([
        "340 focos, hace 9 h", "2 en 24 h, hasta hace 9 h", "1 cerrado, hace 9 h", "0, hace 9 h", "3° máx., hace 9 h", "18 km/h máx., hace 9 h", "1 lugar, hace 9 h", "12 vierten, hace 9 h",
    ]);
});

test("fuego en otro país: vale la hora de sus focos, y no la del último que se vio en el mundo", () => {
    // El 30-12-2026 a las 03:53 el satélite acababa de pasar por otro lado, y lo más nuevo de Argentina era de hace 11 horas.
    const p = pais(100); p.fuego.zonas = [{ la: -27.5, lo: -59, d: "a 40 km de Resistencia, Argentina", n: 200, p: 90, u: T - 760 }, { la: -24.8, lo: -65.4, d: "a 20 km de Salta, Argentina", n: 140, p: 40, u: T - 680 }];
    expect(cerrada(una(filasDePais(p, T), "fuego"))).toBe("340 focos, hace 11 h");
});

test("aire: una estación que dejó de llegar dice de cuándo es lo suyo", () => {
    const d: Datos = { aire: aire([...entera(60), estacion("Pudahuel", -33.44, -70.75, 61, 1200)]) }, f = una(deLugar(d), "aire");
    expect(cerrada(f)).toBe("61 µg/m³, hace 20 h"); expect(f.nota).toMatch(/^Sobre la norma de 50\. Estación Pudahuel, a \d,\d km, dato de ayer a las 05:46$/);
    expect(una(deChile(d), "aire").nota).toBe("Lo más alto, 61 µg/m³ en Pudahuel, ayer a las 05:46"); expect(cerrada(una(deChile(d), "aire")), "la única sobre la norma es de ayer").toBe("1 sobre la norma, hace 20 h");
});

test("aire: con la lista cortada no se dice que no hay estación cerca, ni que ninguna pasa la norma", () => {
    // Lo que entregaba SINCA el 30-12-2026 a las 03:30: tres estaciones, y una sola mide polvo fino.
    const corta: Datos = { aire: aire([estacion("Machalí", -34.18, -70.65, 4, 30, "so2"), estacion("Coya", -34.2, -70.53, 3, 30, "so2"), estacion("Coyhaique", -45.57, -72.07, 9, 60)]) }, s = una(deLugar(corta), "aire");
    expect(s).toMatchObject({ cifra: null, unidad: "Solo hay datos de una estación" }); expect(s.nota).toMatch(/^Está a 1\.3\d\d km$/); expect(una(deChile(corta), "aire")).toMatchObject({ cifra: null, unidad: "Solo hay datos de una estación" });
    expect(faltan(deChile(corta))).toContain("aire"); expect(cambiosDeChile({ aire: { ...corta.aire!, ayer: { Coyhaique: 70 } } }, T, NORMA).aire, "sin cifra tampoco hay flecha").toBeUndefined();
    const sobre: Datos = { aire: aire([estacion("Coyhaique", -45.57, -72.07, 90, 60), estacion("Temuco", -38.7, -72.6, 9, 60)]) }; expect(cerrada(una(deChile(sobre), "aire"))).toBe("1 o más sobre la norma"); expect(una(deChile(sobre), "aire").nota).toBe("Solo hay datos de 2 estaciones. Lo más alto, 90 µg/m³ en Coyhaique"); expect(una(deLugar(sobre), "aire").unidad).toBe("Solo hay datos de 2 estaciones");
    const sinPolvo: Datos = { aire: aire([estacion("Machalí", -34.18, -70.65, 4, 30, "so2")]) }; for (const l of [deChile(sinPolvo), deLugar(sinPolvo)]) expect(una(l, "aire")).toMatchObject({ cifra: null, unidad: "Sin datos por ahora" });
});
test("aire: con la red entera, una ciudad lejos de todas sí queda sin estación cerca", () => {
    const f = una(deLugar({ aire: aire(entera(60)) }), "aire"); expect(f).toMatchObject({ cifra: null, unidad: "Sin estación cerca" }); expect(f.nota).toMatch(/^La más próxima está a 2\.1\d\d km$/);
    expect(cerrada(una(deChile({ aire: aire(entera(60)) }), "aire"))).toBe("0 sobre la norma");
});

test("la tabla de fuentes dice de cuándo es el polvo fino, no de cuándo es otro gas", () => {
    const so2 = estacion("Machalí", -34.18, -70.65, 4, 30, "so2"); expect(vistoDe("aire", { aire: aire([so2]) })).toBeNull(); expect(fuenteDe("aire", { aire: aire([so2]) })!.visto).toBeNull();
    const d = { aire: aire([so2, estacion("Coyhaique", -45.57, -72.07, 9, 300)]) }; expect(vistoDe("aire", d)).toBe(T - 300); expect(fuenteDe("aire", d)!.visto).toBe(T - 300);
    expect(vistoDe("aire", {}), "todavía no llega").toBeUndefined(); expect(vistoDe("aire", { aire: null })).toBeNull(); expect(vistoDe("fuego", { hoy: fuego(540, []) })).toBe(T - 540); expect(vistoDe("luz", { luz: null })).toBeNull();
});

test("sismos: si falta el EMSC, la cuenta es un mínimo, se dice desde cuándo y no se compara con ayer", () => {
    const l = [sismo(200, 4.3), sismo(700), sismo(1500), sismo(1600)], cae: Datos = { sismos: sismos(2, l, T - 100) }, f = una(deChile(cae), "sismos");
    expect(cerrada(f)).toBe("2 o más en 24 h"); expect(f.nota).toMatch(/^El EMSC no contesta: pueden faltar sismos desde las 00:06\. El mayor de la semana fue de 4,3/); expect(cambiosDeChile(cae, T, NORMA).sismos).toBeUndefined();
    const s = una(deLugar(cae), "sismos"); expect(cerrada(s)).toBe("4,3 el mayor en 7 días"); expect(s.nota).toContain("El EMSC no contesta: pueden faltar sismos desde las 00:06");
    for (const emsc of [T - 10, undefined]) { const d: Datos = { sismos: { ...sismos(2, l), emsc } }; expect(cerrada(una(deChile(d), "sismos"))).toBe("2 en 24 h"); expect(una(deChile(d), "sismos").nota).not.toContain("EMSC"); expect(cambiosDeChile(d, T, NORMA).sismos).toMatchObject({ dif: 0 }); }
});
test("sismos: recién encendido y sin el EMSC, donde el USGS no trae nada no se dice «0»", () => {
    const lejos = { ...sismo(200, 4.6, "USGS"), la: -22.4, lo: -68.9, n: "Calama" }, d: Datos = { sismos: sismos(2, [lejos], null) }, s = una(deLugar(d), "sismos");
    expect(s).toMatchObject({ cifra: null, unidad: "El EMSC no contesta: pueden faltar sismos" }); expect(cerrada(una(deChile(d), "sismos"))).toBe("1 o más en 24 h");
    expect(una(deChile({ sismos: sismos(2, [{ ...lejos, t: T - 3000 }], null) }), "sismos").cifra).toBeNull(); expect(faltan(deChile({ sismos: sismos(2, [{ ...lejos, t: T - 3000 }], null) }))).toContain("sismos");
    // Con una semana leída y el EMSC caído hace unas horas, el cero vale hasta ahí.
    expect(cerrada(una(deLugar({ sismos: sismos(2, [lejos], T - 540) }), "sismos"))).toBe("0 sismos en 7 días, hasta hace 9 h"); expect(cerrada(una(deLugar({ sismos: sismos(2, [lejos]) }), "sismos"))).toBe("0 sismos en 7 días");
});
