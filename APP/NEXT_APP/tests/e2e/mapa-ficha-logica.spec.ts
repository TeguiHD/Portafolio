import { expect, test } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { cambio, cambiosDeChile, delTiempo, enDosDias } from "../../src/modules/mapa/pagina/comparado";
import { escribeEnlace, leeEnlace } from "../../src/modules/mapa/pagina/enlace";
import { fichaDeChile, fichaDeItem } from "../../src/modules/mapa/pagina/fichas";
import type { Datos } from "../../src/modules/mapa/pagina/filas";
import { marcasDe } from "../../src/modules/mapa/pagina/marcas";
import { loUltimo } from "../../src/modules/mapa/pagina/planeta/filas";
import { filasDePais, loQueFalta } from "../../src/modules/mapa/pagina/planeta/pais";
import { encuadra } from "../../src/modules/mapa/pagina/planeta/paises";
import type { Estado, PaisAhora } from "../../src/modules/mapa/planeta/tipos";

const T = Math.floor(Date.parse("2026-12-29T18:00:00Z") / 6e4), fuente = { visto: T - 5, revisado: T - 2, falla: false }, DATOS = join("src", "modules", "mapa", "datos");
const bien = (f: string): Estado => ({ estado: "al-dia", fuente: f, respaldo: false, hasta: T - 5, dice: "" });
const sismo = (t: number, m = 3.1, la = -31.6) => ({ t, m, k: 40, la, lo: -71.2, n: "Illapel", d: 12, s: "CSN, Chile", g: 41_000 });
const chile: Datos = {
    hoy: { hecho: T, fuentes: { focos: fuente, viento: fuente }, fijas: 39, ayer: 12, lugares: [{ n: "Nacimiento", d: 5.2, la: -37.5, lo: -72.7, f: 7, frp: 30, u: T - 90, s: ["NOAA-20", "NOAA-21"], w: null, p: [], g: 1200 }] },
    sismos: { hecho: T, fuente, sismos: [sismo(T - 60, 4.3), sismo(T - 1500), sismo(T - 1600), sismo(T - 5000)] },
    luz: { hecho: T, fuente, total: 31_257, ayer: 27_382, comunas: [[13101, 900]], sinUbicar: { nombres: 0, clientes: 0 } },
    rios: { hecho: T, fuente, alertas: [{ k: "1", n: "Río Maipo", en: "El Manzano", la: -33.6, lo: -70.4, c: 13203, nivel: 3, x: 5, umbral: 4, t: T - 30 }] } as never,
    medido: { hecho: T, fuente, estaciones: [{ k: "SCEL", t: T - 20, c: 31, v: 20, r: 38, d: 180, x: "", a: [28, 26] }, { k: "SCIE", t: T - 20, c: 21, v: 10, r: null, d: null, x: "", a: [22, 9] }] },
};
const centros = new Map([[13101, { n: "Santiago", la: -33.44, lo: -70.65 }]]);

test.describe("la flecha", () => {
    test("dice cuánto, contra qué y si es para peor", () => {
        expect(cambio(7, 54)).toEqual({ dif: -47, n: "47", tono: "bien", dice: "47 menos que ayer a esta hora, que eran 54." });
        expect(cambio(3, 1)).toMatchObject({ n: "2", tono: "mal", dice: "2 más que ayer a esta hora, que era 1." });
        expect(cambio(31, 28, { malo: false, sufijo: "°" })).toMatchObject({ n: "3°", tono: "igual" });
        expect(cambio(4, 4)).toMatchObject({ dif: 0, n: "igual", tono: "igual" });
    });

    test("sin lo de ayer no hay flecha: nunca se compara con un cero inventado", () => {
        for (const x of [null, undefined]) { expect(cambio(5, x)).toBeUndefined(); expect(cambio(x, 5)).toBeUndefined(); }
        const c = cambiosDeChile({ ...chile, hoy: { ...chile.hoy!, ayer: null } }, T, 50);
        expect(c.fuego).toBeUndefined(); expect(c.rios, "la fuente no guardó lo de ayer").toBeUndefined(); expect(c.aire).toBeUndefined();
        expect(cambiosDeChile({}, T, 50).sismos).toBeUndefined();
    });

    test("cada indicador se compara con lo suyo", () => {
        const c = cambiosDeChile(chile, T, 50);
        expect(c.fuego).toMatchObject({ dif: -5, tono: "bien" }); expect(c.luz).toMatchObject({ dif: 3875, tono: "mal" });
        expect(enDosDias(chile.sismos!.sismos, T)).toEqual([1, 2]); expect(c.sismos).toMatchObject({ dif: -1 });
        expect(c.temperatura).toMatchObject({ dif: 3, n: "3°", tono: "igual" }); expect(c.viento).toMatchObject({ dif: -6, tono: "bien" });
    });

    test("el máximo se compara solo entre las estaciones que tienen los dos días", () => {
        const [a, b] = chile.medido!.estaciones;
        // Sin lo de ayer en la más calurosa, el máximo «bajaría» once grados solo porque falta.
        expect(delTiempo([{ ...a!, a: undefined }, b!], "c")).toMatchObject({ dif: -1 });
        expect(delTiempo([{ ...a!, a: undefined }, { ...a!, k: "X", a: undefined }, b!], "c"), "con menos de la mitad ya no es el mismo mapa").toBeUndefined();
    });
});

test.describe("la ficha de lo que se toca", () => {
    const de = (id: "fuego" | "sismos" | "rios" | "luz") => { const m = marcasDe(id, chile, T, centros, 50)[0]!; return fichaDeChile(m, chile, T, 50); };
    test("dice qué es, dónde, de cuándo es, quién lo informa y con qué página se comprueba", () => {
        expect(de("fuego")).toMatchObject({ titulo: "7 focos de calor", donde: "a 5 km de Nacimiento", t: T - 90, quien: "NASA FIRMS", enlace: "https://firms.modaps.eosdis.nasa.gov/map/#d:24hrs;@-72.7,-37.5,8.0z", leido: T - 2 });
        expect(de("fuego")!.nota).toContain("NOAA-20 y NOAA-21");
        expect(de("sismos")).toMatchObject({ titulo: "Sismo de 4,3", donde: "a 12 km de Illapel", t: T - 60, quien: "Centro Sismológico Nacional", enlace: "https://www.sismologia.cl/" });
        expect(de("rios")).toMatchObject({ titulo: "Río Maipo en alerta roja", donde: "en El Manzano", nivel: "roja", t: T - 30, quien: "Dirección General de Aguas" });
        expect(de("luz")).toMatchObject({ titulo: "900 clientes sin luz", donde: "Santiago", quien: "SEC" });
    });

    test("de cada tipo de marca sale una ficha con fuente, enlace y hora", () => {
        for (const id of ["fuego", "sismos", "rios", "luz"] as const) for (const m of marcasDe(id, chile, T, centros, 50)) {
            const f = fichaDeChile(m, chile, T, 50)!;
            expect(f, m.id).not.toBeNull(); expect(f.quien.length, m.id).toBeGreaterThan(2); expect(f.enlace, m.id).toMatch(/^https:\/\//); expect(typeof f.t, m.id).toBe("number"); expect(f.leido, m.id).toBe(T - 2);
        }
    });

    test("si ya no está en los datos, no queda una ficha vieja", () => {
        const m = marcasDe("fuego", chile, T, centros, 50)[0]!;
        expect(fichaDeChile(m, { ...chile, hoy: { ...chile.hoy!, lugares: [] } }, T, 50)).toBeNull(); expect(fichaDeChile(m, {}, T, 50)).toBeNull();
    });

    test("el enlace la vuelve a abrir", () => {
        const v = { ver: "sismos", en: null, paso: 0, fechas: null, fondo: "relieve", dato: { la: -31.6, lo: -71.2 } } as const;
        expect(escribeEnlace(v)).toBe("#ver=sismos&dato=-31.600,-71.200"); expect(leeEnlace(escribeEnlace(v))).toEqual(v);
        expect(leeEnlace("#ver=sismos&dato=<x>")).toEqual({ ver: "sismos", en: null, paso: 0, fechas: null, fondo: "relieve" });
    });
});

test.describe("otro país", () => {
    const p: PaisAhora = {
        hecho: T, iso: "AR", nombre: "Argentina", caja: [-73.6, -55, -53.6, -21.8],
        fuego: { ...bien("NASA FIRMS"), total: 340, ayer: 400, zonas: [{ la: -27, lo: -59, d: "a 40 km de Resistencia, Argentina", n: 90, p: 40, u: T - 100 }] },
        sismos: { ...bien("USGS y EMSC"), dia: 1, ayer: 0, lista: [{ id: "us7000zzzz", t: T - 200, la: -31.5, lo: -68.5, k: 110, m: 4.7, s: "USGS", d: "a 12 km de San Juan, Argentina" }] },
        graves: { ...bien("GDACS"), lista: [] },
        cortes: { ...bien("Vialidad Nacional"), mira: true, cerrados: 1, ayer: 3, lista: [{ id: "ar-rutas:9", e: "cerrado", titulo: "No se pasa: nieve", lugar: "Ruta Nacional 7", de: "Lo informa Vialidad Nacional", t: T - 60, nota: "", pais: "ar", enlace: null, la: -32.8, lo: -70 }] },
        medido: { fuente, estaciones: [{ k: "SAEZ", n: "Buenos Aires", la: -34.8, lo: -58.5, p: 3, t: T - 20, c: 33, v: 18, r: null, d: 90, x: "", a: [30, 25] }, { k: "SAWH", n: "Ushuaia", la: -54.8, lo: -68.3, p: 1, t: T - 25, c: 8, v: 40, r: 60, d: 270, x: "lluvia", a: [9, 30] }] },
    };
    const fila = (id: string, q: PaisAhora | null | undefined = p) => filasDePais(q, T).find((f) => f.id === id);

    test("lleva las mismas líneas, con lo medido en sus aeropuertos y su flecha", () => {
        expect(filasDePais(p, T).map((f) => f.id)).toEqual(["fuego", "sismos", "cortes", "graves", "temperatura", "viento", "lluvia"]);
        expect(fila("fuego")).toMatchObject({ cifra: "340", nota: "Donde hay más, a 40 km de Resistencia", flecha: { dif: -60, tono: "bien" } });
        expect(fila("temperatura")).toMatchObject({ cifra: "33°", unidad: "en Buenos Aires", nota: "Lo más bajo, 8° en Ushuaia", flecha: { dif: 3 } });
        expect(fila("viento")).toMatchObject({ cifra: "40", unidad: "km/h en Ushuaia", flecha: { dif: 10, tono: "mal" } });
        expect(fila("lluvia")).toMatchObject({ cifra: "1" }); expect(fila("cortes")).toMatchObject({ cifra: "1", flecha: { dif: -2, tono: "bien" } });
        const f = fichaDeItem(fila("viento")!.items[0]!, { id: "viento" }, T);
        expect(f).toMatchObject({ titulo: "40 km/h en Ushuaia", donde: "Aeropuerto de Ushuaia", t: T - 25, enlace: "https://aviationweather.gov/data/metar/?ids=SAWH" }); expect(f.nota).toContain("Viene del oeste");
    });

    test("lo que un país no publica se nombra; no lleva una línea en cero", () => {
        const q = { ...p, cortes: { ...p.cortes, estado: "sin-dato" as const, mira: false, cerrados: 0, lista: [] } };
        expect(fila("cortes", q)).toBeUndefined(); expect(loQueFalta(q)).toContain("caminos cortados"); expect(loQueFalta(p)).not.toContain("caminos cortados");
        const sin = { ...p, medido: { fuente, estaciones: [] } };
        expect(fila("temperatura", sin)).toMatchObject({ cifra: null }); expect(fila("temperatura", sin)!.aviso).toContain("Ningún aeropuerto");
        for (const f of filasDePais(null, T)) expect(f.cifra, f.id).toBeNull(); for (const f of filasDePais(undefined, T)) expect(f.unidad, f.id).toBe("Bajando…");
    });

    test("lo último junta lo mayor de cada cosa y deja fuera los sismos de hace días", () => {
        const l = loUltimo(filasDePais({ ...p, sismos: { ...p.sismos, lista: [...p.sismos.lista, { ...p.sismos.lista[0]!, id: "us7000yyyy", t: T - 4000 }] } }, T), T);
        expect(l.map((x) => x.de).sort()).toEqual(["cortes", "fuego", "sismos"]);
    });

    test("la lista de países es la de los datos, y cada uno entra en su encuadre", () => {
        const lista = JSON.parse(readFileSync(join(DATOS, "paises-lista.json"), "utf8")) as [string, string, [number, number, number, number]][], nombres = JSON.parse(readFileSync(join(DATOS, "ciudades.json"), "utf8")).paises, { cajas } = JSON.parse(readFileSync(join(DATOS, "paises.json"), "utf8"));
        expect(existsSync(join("scripts", "mundo", "lista-paises.mjs"))).toBe(true);
        expect(lista.length, "node scripts/mundo/lista-paises.mjs").toBe(Object.keys(cajas).filter((k) => nombres[k] && k !== "CL").length);
        for (const [iso, n, caja] of lista) {
            expect(n).toBe(nombres[iso]); expect(caja, iso).toEqual(cajas[iso]);
            const { la, lo, z } = encuadra(caja, 390, 340), [o, s, e, no] = caja;
            expect(la, iso).toBeGreaterThanOrEqual(s - 0.1); expect(la, iso).toBeLessThanOrEqual(no + 0.1); expect(z, iso).toBeGreaterThanOrEqual(1); expect(z, iso).toBeLessThanOrEqual(9);
            if (o <= e) { expect(lo, iso).toBeGreaterThanOrEqual(o - 0.1); expect(lo, iso).toBeLessThanOrEqual(e + 0.1); }
        }
    });
});
