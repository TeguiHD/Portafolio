import { expect, test } from "@playwright/test";
import { capaEventos, capaSismos, capaTsunami, SIN_DATO } from "../../src/modules/mapa/planeta/capas";
import { conRespaldo } from "../../src/modules/mapa/planeta/comun";
import { juntar, leerEonet, leerGdacs, nombrePropio, pedirGdacs, titular, urlGdacs, type Evento } from "../../src/modules/mapa/planeta/eventos";
import { leerEmsc, leerUsgs, parejas, pedirSismos, sismosImposibles, unirSismos } from "../../src/modules/mapa/planeta/sismos";
import { leerBoletin, pedirTsunami } from "../../src/modules/mapa/planeta/tsunami";
import { AHORA, boletin, json, M, PAGINA_DE_ERROR, red, texto } from "./mapa-planeta-ayuda";

const usgs = () => leerUsgs(json("usgs.json"), AHORA);
const emsc = () => leerEmsc(json("emsc.json"), AHORA);
const reloj = () => AHORA;

test.describe("sismos del mundo", () => {
    test("une los dos catálogos sin duplicar", () => {
        const [a, b] = [usgs(), emsc()];
        const u = unirSismos(a, b);
        expect([a.length, b.length, parejas(a, b).length, u.length]).toEqual([53, 310, 46, 53 + 310 - 46]);
        expect(new Set(u.map((x) => x.id)).size).toBe(u.length);
        expect(u.filter((x) => x.fuentes.length === 2).length).toBe(46);
        for (let i = 1; i < u.length; i++) expect(u[i]!.t).toBeLessThanOrEqual(u[i - 1]!.t);
    });

    test("un sismo del USGS se empareja con uno solo del EMSC, el más parecido", () => {
        const c = usgs()[0]!;
        const eco = (id: string, s: number, km: number) => ({ ...c, id, ms: c.ms + s * 1000, la: c.la + km / 111.2, segun: "EMSC" });
        expect(parejas([c], [eco("lejos", 20, 60), eco("cerca", 3, 10)])).toEqual([[0, 1]]);
        expect(parejas([c], [eco("tarde", 31, 0)])).toEqual([]);
        expect(parejas([c], [eco("lejos", 0, 101)])).toEqual([]);
    });

    test("si las magnitudes difieren en 0,3 o más salen las dos, y nunca un promedio", () => {
        const c = { ...usgs()[0]!, m: 6.1, tipo: "mww" };
        const otro = (m: number) => ({ ...c, id: "emsc-x", segun: "GFZ", m, tipo: "mw", alerta: null });
        const [lejos] = unirSismos([c], [otro(6.5)]);
        const [igual] = unirSismos([c], [otro(6.2)]);
        expect([lejos!.m, ...lejos!.otras.map((x) => x.m)].sort()).toEqual([6.1, 6.5]);
        expect(igual!.otras).toEqual([]);
        expect([6.1, 6.2]).toContain(igual!.m);
    });

    test("en Chile firma el CSN, pero solo dentro de Chile", () => {
        const c = { ...usgs()[0]!, la: -33, lo: -71, m: 5 };
        const csn = { ...c, id: "emsc-c", segun: "CSN", m: 5.4 };
        const [dentro] = unirSismos([c], [csn]);
        const [fuera] = unirSismos([{ ...c, la: 35, lo: 139 }], [{ ...csn, la: 35, lo: 139 }]);
        expect([dentro!.segun, dentro!.m, fuera!.segun]).toEqual(["CSN, Chile", 5.4, "USGS"]);
    });

    test("descarta lo imposible, lo borrado, lo futuro y las explosiones", () => {
        const base = json("usgs.json").features[0]!;
        const con = (p: object, g: unknown = base.geometry) => ({ ...base, properties: { ...base.properties, ...p }, geometry: g });
        const mal = [con({ mag: 11 }), con({ mag: "x" }), con({ status: "deleted" }), con({ type: "quarry blast" }), con({ time: AHORA + 7_200_000 }), con({}, { type: "Point", coordinates: [200, 95, 10] }), con({}, null)];
        expect(leerUsgs({ features: mal }, AHORA)).toEqual([]);
    });

    test("con una sola fuente en pie sigue y dice cuál falta; con ninguna, falla", async () => {
        const solo = red((u) => (u.includes("usgs") ? texto("usgs.json") : 503));
        const l = await pedirSismos(solo.p, () => Date.parse("2026-12-28T20:30:00Z"))();
        expect(l.datos.faltan).toEqual(["emsc"]);
        expect(l.datos.sismos.length).toBe(53);
        await expect(pedirSismos(red(() => PAGINA_DE_ERROR).p, reloj)()).rejects.toThrow();
        expect(sismosImposibles({ sismos: [], faltan: [] })).toContain("0 sismos");
        expect(await capaSismos(red(() => "").p, reloj)).toMatchObject({ estado: "sin-dato", dice: SIN_DATO.sismos });
    });

    test("si uno de los dos contesta pero dejó de crecer, también falta", async () => {
        const viejo = json("usgs.json");
        for (const x of viejo.features) x.properties.time = Number(x.properties.time) - 864e5;
        const c = await capaSismos(red((u) => (u.includes("usgs") ? JSON.stringify(viejo) : texto("emsc.json"))).p, () => Date.parse("2026-12-28T20:10:00Z"));
        expect(c.estado).toBe("al-dia");
        expect(c.datos!.faltan).toEqual(["usgs"]);
    });

    test("rechaza respuestas cortadas, vacías o de error", () => {
        for (const x of [null, {}, [], "texto", { features: null }, { type: "FeatureCollection" }]) {
            expect(() => leerUsgs(x, AHORA)).toThrow("USGS");
            expect(() => leerEmsc(x, AHORA)).toThrow("EMSC");
        }
    });
});

test.describe("lo más grave", () => {
    const sismo = (o: object = {}) => ({ id: "us1", t: M - 100, la: 10, lo: 20, m: 6, alerta: null, ...o });

    test("GDACS: naranjos y rojos de ahora, con su país y su enlace; los de hace meses no", () => {
        const e = leerGdacs(json("gdacs.json"), AHORA);
        expect(e.length).toBeGreaterThan(0);
        for (const x of e) {
            expect([2, 3]).toContain(x.nivel);
            expect(x.enlace).toMatch(/^https:\/\/www\.gdacs\.org\//);
            expect(titular(x)).not.toMatch(/undefined|null/);
        }
        expect(e.some((x) => x.tipo === "ciclon")).toBe(false); // el de la muestra es del 3 de noviembre
        expect(leerGdacs(json("gdacs.json"), AHORA + 90 * 864e5)).toEqual([]);
    });

    test("un ciclón de ahora sale con su nombre limpio y su viento en kilómetros por hora", () => {
        const [c] = leerGdacs(json("gdacs.json"), Date.parse("2026-11-03T12:00:00Z")).filter((x) => x.tipo === "ciclon");
        expect(c).toMatchObject({ nombre: "Murasu", medida: 157, nivel: 3 });
        expect(titular(c!)).toBe("Ciclón Murasu");
    });

    test("los nombres propios pierden la clase en inglés, el año y el país, y lo raro no pasa", () => {
        for (const [de, a] of [["MURASU-26", "Murasu"], ["Typhoon Man-yi", "Man-Yi"], ["Tropical Cyclone 08P", ""], ["Kilauea Volcano, United States", "Kilauea"], ["Super Typhoon GONI-2020", "Goni"], ["<b>x</b>", ""], ["", ""]]) expect(nombrePropio(de!), de).toBe(a);
    });

    test("el mismo sismo en GDACS y USGS sale una vez", () => {
        const g: Evento = { id: "gdacs-EQ1", tipo: "sismo", nivel: 2, la: 10.1, lo: 20.1, nombre: "", paises: [], medida: 6, desde: M - 100, hasta: M - 100, actualizado: M, fuente: "gdacs", enlace: null, mismos: [] };
        const s = juntar([g], [sismo({ alerta: "roja" })], [], AHORA);
        expect(s.map((x) => x.mismos)).toEqual([["us1"]]);
        expect(g.mismos).toEqual([]);
    });

    test("sin GDACS arma la lista con las fuentes de origen", () => {
        const s = juntar(
            null,
            [sismo({ id: "a", alerta: "naranja" }), sismo({ id: "b", m: 7.2, la: 30, t: M - 200 }), sismo({ id: "c", m: 6.9, la: -30 }), sismo({ id: "d", m: 8, t: M - 8 * 1440 }), sismo({ id: "e", la: 50, alerta: "roja" })],
            [
                { id: "e1", tipo: "ciclon", nombre: "Tropical Cyclone Uno", la: 0, lo: 0, t: M - 60, nudos: 70, enlace: null },
                { id: "e2", tipo: "ciclon", nombre: "Dos", la: 0, lo: 50, t: M - 60, nudos: 40, enlace: null },
            ],
            AHORA,
        );
        expect(s.map((x) => x.id)).toEqual(["e", "e1", "a", "b"]);
        expect(titular(s[1]!)).toBe("Ciclón Uno");
        expect(s[1]!.medida).toBe(130);
        expect(titular(s[3]!)).toBe("Sismo de magnitud 7,2");
    });

    test("cuál fuente contestó queda dicho, y sin ninguna no hay lista vacía sino un aviso", async () => {
        const r = (caidas: string[]) => red((u) => (caidas.some((c) => u.includes(c)) ? 503 : u.includes("gdacs") ? texto("gdacs.json") : texto("eonet.json"))).p;
        expect(await capaEventos(r([]), [], reloj)).toMatchObject({ fuente: "gdacs", respaldo: false, porque: "" });
        expect(await capaEventos(r(["gdacs"]), [], reloj)).toMatchObject({ fuente: "usgs+eonet", respaldo: true, porque: "GDACS no contesta." });
        expect(await capaEventos(r(["gdacs", "eonet"]), [], reloj)).toMatchObject({ estado: "sin-dato", datos: null });
        expect((await capaEventos(r(["gdacs"]), null, reloj)).estado).toBe("sin-dato");
    });

    test("EONET y GDACS rechazan lo que no es una lista", async () => {
        expect(leerEonet(json("eonet.json")).length).toBeGreaterThan(0);
        for (const x of [null, {}, { events: 3 }]) expect(() => leerEonet(x)).toThrow("EONET");
        expect(() => leerGdacs({}, AHORA)).toThrow("GDACS");
        expect(() => leerGdacs({ features: [{}] }, AHORA)).toThrow("ningún evento legible");
        await expect(pedirGdacs(red(() => PAGINA_DE_ERROR).p, reloj)()).rejects.toThrow("JSON ilegible");
        expect(urlGdacs(AHORA)).toContain("todate=2026-12-30");
    });
});

test.describe("tsunami", () => {
    test("el boletín viejo demuestra que la fuente vive, pero no es un aviso", async () => {
        const b = leerBoletin(texto("tsunami.xml"), "PTWC", AHORA);
        expect(b.avisos).toEqual([]);
        expect(b.ultimo).toBeLessThan(M);
        expect((await pedirTsunami(red(() => texto("tsunami.xml")).p, reloj)()).datos.length).toBe(2);
    });

    test("uno vigente sale con quién lo emite; el informativo y el anulado no son avisos", () => {
        expect(leerBoletin(boletin("Tsunami Warning"), "PTWC", AHORA).avisos).toMatchObject([{ evento: "Tsunami Warning", de: "PTWC", hasta: M + 50 }]);
        expect(leerBoletin(boletin("Tsunami Information"), "PTWC", AHORA).avisos).toEqual([]);
        expect(leerBoletin(boletin("Tsunami Cancellation"), "PTWC", AHORA).avisos).toEqual([]);
        expect(leerBoletin(boletin("Tsunami Warning").replace("<msgType>Alert", "<msgType>Cancel"), "PTWC", AHORA).avisos).toEqual([]);
        expect(leerBoletin(boletin("Tsunami Warning").replace("<status>Actual", "<status>Test"), "PTWC", AHORA).avisos).toEqual([]);
    });

    test("si no contesta ninguno de los dos centros, se dice y se manda al SHOA", async () => {
        expect(await capaTsunami(red(() => 503).p, reloj)).toMatchObject({ estado: "sin-dato", dice: SIN_DATO.tsunami });
        expect(SIN_DATO.tsunami).toContain("SHOA");
    });

    test("un archivo con entidades propias se rechaza: con ellas, un kilobyte puede pedir gigas", () => {
        expect(() => leerBoletin(`<!DOCTYPE a [<!ENTITY b "c">]>${texto("tsunami.xml").replace(/<\?xml[^>]*\?>/, "")}`, "PTWC", AHORA)).toThrow("DOCTYPE");
    });
});

test.describe("regla de respaldo", () => {
    const op = (fuente: string, edad: number | "falla", imposible = false) => ({
        fuente, nombre: fuente.toUpperCase(), edadMax: 60, imposible: () => (imposible ? "imposible" : null),
        pide: async () => {
            if (edad === "falla") throw new Error("respuesta 503");
            return { fuente, hasta: M - edad, datos: 1 };
        },
    });
    const corre = (...o: ReturnType<typeof op>[]) => conRespaldo("x", o, { sinDato: "No hay dato ahora." }, reloj);

    test("la primera que sirve gana, y se dice cuándo es respaldo y por qué", async () => {
        expect(await corre(op("a", 10), op("b", 1))).toMatchObject({ estado: "al-dia", fuente: "a", respaldo: false, porque: "" });
        expect(await corre(op("a", "falla"), op("b", 5))).toMatchObject({ estado: "al-dia", fuente: "b", respaldo: true, porque: "A no contesta.", fallas: [{ fuente: "a", por: "respuesta 503" }] });
        expect((await corre(op("a", 1, true), op("b", 5))).porque).toBe("A entregó datos imposibles.");
        expect((await corre(op("a", 90), op("b", 5))).porque).toBe("A está atrasada.");
    });

    test("si todas están viejas sale la más nueva y se dice; si ninguna contesta, no hay dato", async () => {
        expect(await corre(op("a", 300), op("b", 200))).toMatchObject({ estado: "atrasada", fuente: "b", dice: "Dato atrasado: es de hace 3 h, según B." });
        expect(await corre(op("a", "falla"), op("b", "falla"))).toMatchObject({ estado: "sin-dato", datos: null, hasta: null, dice: "No hay dato ahora." });
        expect((await corre(op("a", -120), op("b", 5))).fallas[0]!.por).toBe("hora futura");
    });
});
