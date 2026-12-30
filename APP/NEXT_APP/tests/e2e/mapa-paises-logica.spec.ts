import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import type { Avisos } from "../../src/modules/mapa/pais/viaje";
import type { Cortes } from "../../src/modules/mapa/cortes/tipos-mundo";
import { ESTACIONES_MUNDO, estacionesDe } from "../../src/modules/mapa/pais/estaciones";
import { leeFocosPaises, repartir } from "../../src/modules/mapa/pais/focos-paises";
import { anota, deAyer, leeAyer, leeMemoria, paraLaWeb, type Foto } from "../../src/modules/mapa/pais/memoria";
import { cajaDe, esPais, paisDe, paisesCerca } from "../../src/modules/mapa/pais/paises";
import { cerradosPorPais, toma } from "../../src/modules/mapa/pais/toma";
import { Focos, N20 } from "../../src/modules/mapa/planeta/focos";
import { recolecta, vacio } from "../../src/modules/mapa/planeta/recolecta";
import { leerCortes, ultimaHora } from "../../src/modules/mapa/servidor/luz";
import { armarHoy, type PasadaSatelite } from "../../src/modules/mapa/servidor/focos";
import { paisAhora } from "../../src/modules/mapa/servidor/pais";
import { deEventos, type Memoria } from "../../src/modules/mapa/servidor/planeta";
import { filasDePais } from "../../src/modules/mapa/pagina/planeta/pais";
import type { Medido } from "../../src/modules/mapa/tipos";
import { AHORA, M, red, texto } from "./mapa-planeta-ayuda";

const DIA = 1440;

test.describe("de qué país es un punto", () => {
    test("ciudades, fronteras, islas y mar", () => {
        for (const [la, lo, iso] of [[-33.45, -70.66, "CL"], [-34.6, -58.38, "AR"], [40.42, -3.7, "ES"], [48.86, 2.35, "FR"], [35.68, 139.69, "JP"], [-27.12, -109.35, "CL"], [28.1, -15.41, "ES"], [-41.29, 174.78, "NZ"], [-32.65, -70.01, "AR"], [-32.85, -70.13, "CL"]] as const) expect(paisDe(la, lo), `${la}, ${lo}`).toBe(iso);
        expect(paisDe(-30, -100), "en pleno Pacífico no hay país").toBe("");
        expect(paisesCerca(-32.8, -70.1, 60).sort(), "un sismo en la cordillera es de los dos lados").toEqual(["AR", "CL"]);
    });
    test("cada país tiene un encuadre que lo contiene, y un código inventado no pasa", () => {
        for (const x of ["", "cl", "CLP", "__proto__", "constructor", "ZZ", "../"]) { expect(esPais(x), x).toBe(false); expect(cajaDe(x)).toBeNull(); }
        for (const [iso, la, lo] of [["CL", -33.45, -70.66], ["AR", -34.6, -58.38], ["US", 40.7, -74], ["RU", 55.75, 37.6], ["FR", 48.86, 2.35], ["NZ", -41.29, 174.78]] as const) {
            const [o, s, e, n] = cajaDe(iso)!; expect(la > s && la < n, iso).toBe(true); expect(o < e ? lo > o && lo < e : lo > o || lo < e, `${iso} ${o} ${e}`).toBe(true);
        }
        const [o, , e] = cajaDe("FR")!; expect(e - o, "Francia se encuadra en Europa, no con la Guayana").toBeLessThan(20);
    });
    test("los aeropuertos caen en su país y las capitales tienen el suyo", () => {
        expect(ESTACIONES_MUNDO.length).toBeGreaterThan(5000); for (const x of ["CL", "AR", "PE", "BR", "US", "ES", "JP", "AU", "ZA"]) expect(estacionesDe(x).length, x).toBeGreaterThan(5);
        const mal = ESTACIONES_MUNDO.filter((_, i) => i % 40 === 0).filter(([, , la, lo, iso]) => { const p = paisDe(la, lo, 40); return p && p !== iso && !paisesCerca(la, lo, 40).includes(iso); }); expect(mal.map((x) => x[0])).toEqual([]);
    });
});

test.describe("focos por país", () => {
    const pon = (f: Focos, la: number, lo: number, hace: number, n = 1) => { for (let i = 0; i < n; i++) f.pon(la + i * 1e-4, lo, M - hace, 5, N20, 2); };
    test("cada uno con los suyos, contra ayer, y el que bajó a cero no desaparece", () => {
        const [f, antes] = [new Focos(), new Focos()];
        pon(f, -38, -72, 60, 9); pon(f, -34, -63, 90, 4); pon(antes, -38, -72, DIA + 60, 5); pon(antes, -16.5, -64, DIA + 60, 3);
        const x = repartir(f, antes, M);
        expect([x.total, x.ayer]).toEqual([13, 8]); expect(x.paises.CL).toMatchObject({ n: 9, a: 5 }); expect(x.paises.AR).toMatchObject({ n: 4, a: 0 }); expect(x.paises.BO).toMatchObject({ n: 0, a: 3, z: [] });
        expect(x.paises.CL!.z[0]).toMatchObject({ n: 9, u: M - 60 }); expect(x.paises.CL!.z[0]!.d).not.toBe("");
        const sin = repartir(f, null, M); expect(sin.ayer).toBeNull(); expect(sin.paises.CL!.a, "sin el día anterior no hay con qué comparar").toBeNull();
        expect(leeFocosPaises(JSON.stringify({ hecho: M, hasta: M - 60, ...x })).paises.CL!.n).toBe(9);
        for (const malo of ["{}", "[]", "null", '{"hecho":1,"hasta":1,"total":1,"ayer":null,"paises":{"zz":{}}}']) expect(() => leeFocosPaises(malo), malo).toThrow();
    });
    test("en Chile se apartan las fundiciones y los paneles solares, como en su propia vista", () => {
        const celda = (n: string) => (JSON.parse(readFileSync(join("src", "modules", "mapa", "datos", n), "utf8")) as [number, number][]).map(([a, b]) => [a / 100, b / 100] as const).find(([a, b]) => paisDe(a, b) === "CL")!;
        // A las 18:30 UTC en Chile es de día; a las 5:30, de noche.
        const [fija, panel] = [celda("celdas-fijas.json"), celda("celdas-solares.json")], hoy = Math.floor(M / DIA) * DIA, dia = hoy - DIA + 1110, noche = hoy - DIA + 330;
        const f = new Focos(); f.pon(...fija, dia, 5, N20, 2); f.pon(...panel, dia, 5, N20, 2); f.pon(...panel, noche, 5, N20, 2); f.pon(-38, -72, dia, 5, N20, 2);
        expect(repartir(f, f, hoy, 48).paises.CL).toMatchObject({ n: 2, a: 2 });
    });
    test("la vuelta del recolector compara hasta la misma hora de cada satélite", async () => {
        const fila = (sat: string, hace: number, donde = "-38.1,-72.3") => { const h = new Date(AHORA - hace * 60_000).toISOString(); return `${donde},300,0.4,0.4,${h.slice(0, 10)},${h.slice(11, 13)}${h.slice(14, 16)},${sat},nominal,2.0NRT,290,3.5,N`; };
        // Hoy se vio hasta hace 200 minutos: de ayer cuentan los de hace un día y 201 minutos o más, no los que aún no tocan.
        const uno = (sat: string) => [texto("firms-n20.csv").split("\n")[0], ...[200, 300, 400, DIA + 100, DIA + 150, DIA + 260, 2 * DIA - 10, 2 * DIA + 30].map((h) => fila(sat, h)), /* El recolector no cree en un mundo casi sin focos. */ ...Array.from({ length: 900 }, (_, i) => fila(sat, 250, `${-(i % 30) / 10},${22 + i / 1000}`))].join("\n");
        const bien = (u: string) => (u.includes("noaa-20") ? uno("N20") : u.includes("noaa-21") ? uno("N21") : u.includes("modis") ? uno("Aqua") : 500), r = red(bien);
        const x = await recolecta(r.p, vacio(), { ahora: () => AHORA });
        expect(r.pedidos.every((u) => u.endsWith("_48h.csv")), r.pedidos.join()).toBe(true); expect(x.paises.paises.CL).toMatchObject({ n: 9, a: 6 }); expect(x.indice.total).toBe(2709);
        const sinUno = await recolecta(red((u) => (u.includes("modis") ? 503 : bien(u))).p, vacio(), { ahora: () => AHORA }); expect(sinUno.paises.paises.CL!.a).toBeNull();
    });
    test("en Chile también: el día anterior se corta a la misma hora", () => {
        const foco = (hace: number, fija = false) => ({ la: -38, lo: -72, t: M - hace, frp: 1, fija }), l = (dato: PasadaSatelite | null) => ({ dato, revisado: AHORA, falla: !dato }), viento = { fuente: { visto: null, revisado: null, falla: true }, en: () => null };
        const p: PasadaSatelite = { visto: M - 100, focos: [foco(100), foco(200), foco(DIA + 50), foco(DIA + 100), foco(DIA + 900), foco(DIA + 900, true), foco(2 * DIA + 5)] };
        expect(armarHoy([l(p)], viento, M)).toMatchObject({ ayer: 2 }); expect(armarHoy([l(p), l(null)], viento, M).ayer).toBeNull();
    });
});

test.describe("lo que se entrega de un país", () => {
    const S = (id: string, la: number, lo: number, hace = 100) => ({ id, t: M - hace, la, lo, m: 4.2, prof: 30, segun: "USGS", otras: [] });
    const lee = <T,>(datos: T) => ({ leer: async () => ({ dato: { estado: "al-dia", fuente: "x", respaldo: false, dice: "", hasta: M - 5, datos }, revisado: AHORA, falla: false }) });
    const memoria = (sismos: ReturnType<typeof S>[], graves: ReturnType<typeof deEventos> = []) => ({ sismos: lee({ sismos, lista: [] }), graves: lee(graves), paises: null, fuego: null, cortes: null, ayer: null, viaje: { leer: async () => VIAJE } }) as unknown as Memoria;
    let VIAJE: { dato: Avisos | null; revisado: number | null; falla: boolean } = { dato: null, revisado: null, falla: true };
    const suyos = async (iso: string, l: ReturnType<typeof S>[], medido: Medido["estaciones"] = []) => (await paisAhora(iso, async () => ({ hecho: M, fuente: { visto: M, revisado: M, falla: false }, estaciones: medido }), memoria(l), () => AHORA))!;
    test("un sismo es de donde ocurre: en tierra, del vecino solo si la frontera está al lado; en el mar, de su costa", async () => {
        const l = [S("ovalle", -30.6, -71.9), S("maipo", -33.6, -70.0), S("sanjuan", -31.5, -68.5), S("valparaiso", -33.05, -71.6)];
        expect((await suyos("AR", l)).sismos.lista.map((x) => x.id).sort()).toEqual(["maipo", "sanjuan"]); expect((await suyos("CL", l)).sismos.lista.map((x) => x.id).sort()).toEqual(["maipo", "ovalle", "valparaiso"]);
        expect((await suyos("AR", [S("a", -31.5, -68.5), S("b", -31.5, -68.6, DIA + 100)])).sismos).toMatchObject({ dia: 1, ayer: 1 });
    });
    test("lo que GDACS da por grave en varios países sale en la ficha de cada uno, y no en la de otro", async () => {
        // La sequía que GDACS tenía en naranjo el 30-12-2026: su punto cae en Panamá y nombra a once países.
        const sequia = { id: "gdacs-DR1023877", tipo: "sequia" as const, nivel: 2 as const, la: 9.161, lo: -79.547, nombre: "", paises: ["AW", "BO", "BR", "CO", "EC", "GY", "PA", "PE", "SR", "TT", "VE"], medida: null, desde: M - 90_000, hasta: M - 200, actualizado: M - 200, fuente: "gdacs" as const, enlace: null, mismos: [] };
        const sismo = { ...sequia, id: "gdacs-EQ1", tipo: "sismo" as const, la: 38.91, lo: 43.726, paises: [], medida: 5.6 }, l = deEventos([sequia, sismo], []);
        const de = async (iso: string) => (await paisAhora(iso, async () => ({ hecho: M, fuente: { visto: M, revisado: M, falla: false }, estaciones: [] }), memoria([], l), () => AHORA))!;
        for (const iso of ["BR", "PE", "BO", "PA"]) { const p = await de(iso), f = filasDePais(p, M).find((x) => x.id === "graves")!; expect(p.graves.lista.map((x) => x.id), iso).toEqual([sequia.id]); expect(f.cifra).toBe("1"); expect(f.nota, "el país que se mira no se borra de la cuenta").toBe(`Sequía, ${l[0]!.d}`); expect(l[0]!.d).toMatch(/Perú.* y \d+ países más$/); }
        expect((await de("TR")).graves.lista.map((x) => x.id), "sin países nombrados vale dónde cae el punto").toEqual([sismo.id]);
        const cl = await de("CL"); expect(cl.graves.lista).toEqual([]); expect(filasDePais(cl, M).find((x) => x.id === "graves")!.nota).toBe("Ahora no hay nada en esos niveles");
    });
    test("los avisos de salud y la electricidad van con su país; sin respuesta del CDC no se dice que no hay avisos", async () => {
        const uno = { que: "fiebre amarilla", nivel: 2 as const, t: M - 1440, enlace: "https://wwwnc.cdc.gov/travel/notices/level2/yellow-fever-colombia" };
        VIAJE = { dato: { hasta: M - 1440, paises: { CO: [uno] }, casiTodos: [{ ...uno, que: "sarampión" }] }, revisado: AHORA, falla: false };
        const co = await suyos("CO", []), pe = await suyos("PE", []);
        expect(co.viaje).toMatchObject({ estado: "al-dia", avisos: [uno], casiTodos: ["sarampión"] }); expect(pe.viaje).toMatchObject({ estado: "al-dia", avisos: [] });
        expect(pe.luzDe!.partes[0]![0]).toBe("agua");
        VIAJE = { dato: null, revisado: null, falla: true };
        expect((await suyos("CO", [])).viaje).toMatchObject({ estado: "sin-dato", avisos: [] });
    });

    test("lo que no llegó es «sin dato» y no cero, y un país inventado no existe", async () => {
        const x = await suyos("AR", []); expect(x.fuego.estado).toBe("sin-dato"); expect(x.fuego.ayer).toBeNull(); expect(x.cortes).toMatchObject({ estado: "sin-dato", mira: false }); expect(x.sismos).toMatchObject({ estado: "al-dia", dia: 0 });
        expect(await paisAhora("ZZ", async () => { throw new Error("no se pide"); }, memoria([]), () => AHORA)).toBeNull();
    });
    test("de un país con cientos de aeropuertos van los más grandes, para que un teléfono no baje de más", async () => {
        const todas = estacionesDe("US"); expect(todas.length).toBeGreaterThan(500);
        const x = await suyos("US", [], todas.map(([k]) => ({ k, t: M - 20, c: 10, v: 5, r: null, d: 90, x: "" }))); expect(x.medido.estaciones.length).toBe(150);
        expect(Math.min(...x.medido.estaciones.map((e) => e.p))).toBeGreaterThanOrEqual(todas.map((e) => e[5]).toSorted((a, b) => b - a)[149]!); expect(JSON.stringify(x).length).toBeLessThan(40_000);
    });
});

test.describe("lo de ayer a esta hora", () => {
    const f = (t: number, c = 10): Foto => ({ t, medido: { SCEL: [c, 5] } });
    test("se guardan 26 horas, sin repetir una hora, y la web recibe solo las que le sirven", () => {
        let l: Foto[] = []; for (let h = 40; h >= 0; h--) l = anota(l, f(M - h * 60, h));
        expect(l.length).toBe(26); expect(l.at(-1)!.t).toBe(M); expect(anota(l, f(M + 5)).length, "una segunda vuelta a los cinco minutos reemplaza").toBe(26);
        const web = paraLaWeb(l, M); expect(web.fotos.map((x) => (M - x.t) / 60)).toEqual([25, 24, 23, 22, 21]);
        expect(deAyer(web, M)!.medido.SCEL![0]).toBe(24); expect(deAyer(web, M + 130)!.medido.SCEL![0], "dos horas después todavía sirve la que toca").toBe(22);
        expect(leeAyer(JSON.stringify(web))).toEqual(web); expect(leeMemoria(JSON.stringify(l))).toEqual(l);
    });
    test("si falta esa hora no se compara con otra", () => {
        expect(deAyer(null, M)).toBeNull(); expect(deAyer({ hecho: M, fotos: [] }, M)).toBeNull(); expect(deAyer({ hecho: M, fotos: [f(M - DIA + 90)] }, M)).toBeNull(); expect(deAyer({ hecho: M, fotos: [f(M - DIA + 40)] }, M)).not.toBeNull();
        for (const malo of ["{}", "[]", "null", '{"hecho":1,"fotos":[{}]}']) expect(() => leeAyer(malo), malo).toThrow(); expect(leeMemoria('{"a":1}')).toEqual([]);
    });
    test("la foto trae lo que contestó, y lo que no contestó queda fuera", async () => {
        const hora = new Date(AHORA - 600_000).toISOString(), metar = gzipSync(`raw_text,station_id,observation_time,temp_c,wind_dir_degrees,wind_speed_kt,wind_gust_kt,wx_string\n"SCEL, con coma",SCEL,${hora},27,180,10,,\n"x",RJTT,${hora},8,0,0,,RA\n"x",ZZZZ,${hora},8,0,0,,`);
        const cortes = { hecho: M, hasta: M - 5, miradas: 2, paises: ["ar", "fr"], caidas: [], cerrados: 1, aMedias: 1, obras: 0, sinLugar: 0, lista: [{ pais: "ar", e: "cerrado" }, { pais: "ar", e: "a-medias" }], aChile: [] } as unknown as Cortes;
        const r = red((u) => (u.includes("aviationweather") ? new Uint8Array(metar) : 503)), x = await toma(r.p, M, async () => cortes);
        expect(x.foto).toEqual({ t: M, medido: { SCEL: [27, 19], RJTT: [8, 0] }, cortes: { AR: 1, FR: 0 } }); expect(x.fallas.length).toBe(2);
        expect((await toma(r.p, M, async () => ({ ...cortes, caidas: ["DGT"] }))).foto.cortes, "con una fuente caída no se sabe").toBeUndefined();
        expect((await toma(r.p, M, async () => ({ ...cortes, hasta: M - 500 }))).foto.cortes).toBeUndefined(); expect(cerradosPorPais(cortes)).toEqual({ AR: 1, FR: 0 });
    });
    test("la luz trae el total de ayer a la misma hora en la misma respuesta", () => {
        const hora = (dia: number, h: number, n: number) => ({ anho: 2026, mes: 12, dia, hora: h, clientes_afectados: n }), l = [hora(28, 12, 11), hora(28, 13, 22), hora(29, 12, 33), hora(29, 13, 44)];
        expect(ultimaHora(l)).toMatchObject({ total: 44, ayer: 22 }); expect(ultimaHora(l.slice(2)).ayer).toBeNull(); expect(leerCortes([{ NOMBRE_COMUNA: "ARICA", CLIENTES_AFECTADOS: 3 }], M, 3, 22)).toMatchObject({ total: 3, ayer: 22 });
    });
});
