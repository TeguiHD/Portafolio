import { expect, test } from "@playwright/test";
import { lee, type Campo } from "../../src/modules/mapa/pagina/malla";
import { diceCifra } from "../../src/modules/mapa/pagina/planeta/filas";
import { diceAurora, filaSolar } from "../../src/modules/mapa/pagina/planeta/solar";
import { luzDe } from "../../src/modules/mapa/pais/electricidad";
import { diceLuz } from "../../src/modules/mapa/pais/luz";
import { paisesEn } from "../../src/modules/mapa/pais/nombres-en";
import { leeAvisos } from "../../src/modules/mapa/pais/viaje";
import { leeAurora, leeEscalas, MALLA_AURORA } from "../../src/modules/mapa/planeta/solar";

const T = Date.parse("2026-12-30T12:30:00Z") / 60_000;
const dia = (g: string | null, r: string | null = "0", s: string | null = "0", hora = "12:24:00") => ({ DateStamp: "2026-12-30", TimeStamp: hora, R: { Scale: r }, S: { Scale: s }, G: { Scale: g } });
const escalas = (g: string | null, r = "0", s = "0", manana: string | null = "0") => ({ "-1": dia("0"), "0": dia(g, r, s), "1": dia("0", null, null), "2": { ...dia(manana, null, null, "00:00:00"), DateStamp: "2026-12-31" } });

test.describe("tormenta solar", () => {
    test("lee el nivel de ahora y el de mañana, con la hora de la NOAA", () => {
        expect(leeEscalas(escalas("0"))).toEqual({ hasta: T - 6, datos: { g: 0, r: 0, s: 0, manana: 0 } });
        expect(leeEscalas(escalas("3", "2", "1", "4")).datos).toEqual({ g: 3, r: 2, s: 1, manana: 4 });
        expect(leeEscalas(escalas("1", "0", "0", null)).datos.manana).toBeNull();
    });
    test("sin el nivel de ahora no hay dato: nunca queda en cero", () => {
        for (const x of [escalas(null), escalas("7"), escalas("x"), escalas(""), {}, null, [], { "0": { ...dia("0"), DateStamp: "ayer" } }]) expect(() => leeEscalas(x)).toThrow();
    });
    const celdas = (de: (lo: number, la: number) => number) => { const l: number[][] = []; for (let lo = 0; lo < 360; lo++) for (let la = -90; la <= 90; la++) l.push([lo, la, de(lo, la)]); return l; };
    const aurora = (coordinates: unknown) => ({ "Observation Time": "2026-12-30T12:18:00Z", "Forecast Time": "2026-12-30T13:00:00Z", coordinates });
    test("la aurora queda en la misma malla que el pronóstico del mundo", () => {
        const a = leeAurora(aurora(celdas((lo, la) => (la === -53 && lo === 289 ? 40 : la === 65 ? 11 : 0)))), c: Campo = { malla: MALLA_AURORA, escala: 1, canales: 1, valores: a.valores };
        expect(a.para).toBe(T + 30); expect(a.valores.length).toBe(361 * 181);
        expect(lee(c, -53, -71)).toBe(40); expect(lee(c, 65, 10)).toBe(11); expect(lee(c, -33, -70)).toBe(0);
        // Las dos orillas son el mismo meridiano.
        expect(lee(c, 65, -180)).toBe(lee(c, 65, 180));
    });
    test("una aurora cortada, repetida o fuera de rango se rechaza", () => {
        const l = celdas(() => 0);
        for (const x of [l.slice(0, 60_000), [...l.slice(1), l[5]], [...l.slice(1), [0, -90, 101]], [...l.slice(1), [0, -90, -1]], [...l.slice(1), [0.5, -90, 1]], "nada"]) expect(() => leeAurora(aurora(x))).toThrow();
        expect(() => leeAurora({ ...aurora(l), "Forecast Time": "luego" })).toThrow();
    });
    const de = (datos: { g: number; r: number; s: number; manana: number | null }) => ({ estado: "al-dia" as const, fuente: "NOAA", respaldo: false, hasta: T - 6, dice: "", ...datos });
    test("la fila dice si hay tormenta y qué puede fallar, sin asustar", () => {
        const calma = filaSolar(de({ g: 0, r: 0, s: 0, manana: 0 }), T);
        expect(calma.cifra).toBe("Sin tormenta"); expect(calma.unidad).toBe(""); expect(calma.nota).toBe("Mañana tampoco se espera");
        const fuerte = filaSolar(de({ g: 3, r: 0, s: 0, manana: 1 }), T);
        expect(fuerte.cifra).toBe("Fuerte"); expect(diceCifra(fuerte)).toBe("Fuerte, nivel 3 de 5"); expect(diceCifra(calma)).toBe("Sin tormenta"); expect(fuerte.nota).toContain("El GPS y la radio de onda corta pueden fallar a ratos");
        expect(filaSolar(de({ g: 0, r: 2, s: 0, manana: null }), T).nota).toContain("onda corta");
        expect(filaSolar(de({ g: 0, r: 0, s: 0, manana: 2 }), T).nota).toBe("Mañana se espera una moderada");
    });
    test("sin respuesta dice que no hay dato", () => {
        for (const x of [undefined, null, { ...de({ g: 0, r: 0, s: 0, manana: 0 }), estado: "sin-dato" as const }]) expect(filaSolar(x, T).cifra).toBeNull();
    });
    test("en un punto dice la probabilidad y para qué hora", () => {
        const c: Campo = { malla: MALLA_AURORA, escala: 1, canales: 1, valores: new Int8Array(361 * 181).fill(12) };
        expect(diceAurora(c, { la: -53, lo: -71 }, T + 30, T)).toMatch(/^12\s% de probabilidad de aurora/);
        expect(diceAurora({ ...c, valores: new Int8Array(361 * 181) }, { la: -33, lo: -71 }, T + 30, T)).toMatch(/^0\s% de probabilidad de aurora/);
    });
});

test.describe("avisos de salud para quien viaja", () => {
    const rss = (items: [string, string, string, string][]) => `<?xml version="1.0"?><rss version="2.0"><channel><title>Travel Notices</title>${items.map(([t, d, l, f]) => `<item><title>${t}</title><description><![CDATA[${d}]]></description><link>https://wwwnc.cdc.gov/travel/notices/${l}</link><pubDate>${f} 05:00:00 GMT</pubDate></item>`).join("")}</channel></rss>`;
    const REALES = rss([
        ["Level 1 - Global Dengue", "Dengue is a year-round risk. Country List : Vietnam, Maldives, Ecua Country List : Colombia, Vietnam, Ecuador, including the Galápagos Islands, Panama, Peru", "level1/dengue-global", "Wed, 16 Dec 2026"],
        ["Level 2 - Yellow Fever in Colombia", "An increased number of cases.", "level2/yellow-fever-colombia", "Fri, 16 Oct 2026"],
        ["Level 2 - Yellow Fever in Burkina Faso, Côte d’Ivoire, and Ghana", "Country List : Ghana, Burkina Faso, Côte d'Ivoire (Ivory Coast)", "level2/yellow-fever-ghana", "Mon, 09 Nov 2026"],
        ["Level 4 - Ebola Bundibugyo Virus Disease in Ituri and Nord-Kivu Provinces of the Democratic Republic of the Congo", "CDC recommends avoiding all travel to Ituri", "level4/ebola-drc-provinces", "Tue, 04 Aug 2026"],
        ["Level 1 - Moon Flu in Peru", "Something new.", "level1/moon", "Tue, 04 Aug 2026"],
    ]);
    test("cada aviso queda en su país, con el nombre de la enfermedad en español", () => {
        const a = leeAvisos(REALES);
        expect(a.paises.CO!.map((x) => x.que)).toEqual(["fiebre amarilla", "dengue"]);
        expect(a.paises.EC!.map((x) => x.que)).toEqual(["dengue"]); expect(a.paises.CI!.map((x) => x.que)).toEqual(["fiebre amarilla"]);
        expect(a.paises.CD![0]).toMatchObject({ que: "ébola", nivel: 4, parte: true }); expect(a.paises.CG).toBeUndefined();
        // La lista vieja y cortada no cuenta: vale la última.
        expect(a.paises.MV).toBeUndefined();
        // Una enfermedad que no conocemos se nombra como viene.
        expect(a.paises.PE!.map((x) => x.que)).toEqual(["dengue", "«Moon Flu»"]);
    });
    test("lo que está en casi todo el mundo va aparte", () => {
        const muchos = "Country List : " + ["Chile", "Peru", "Bolivia", "Argentina", "Brazil", "Uruguay", "Paraguay", "Colombia", "Ecuador", "Venezuela", "Mexico", "Canada", "France", "Spain", "Portugal", "Italy", "Germany", "Poland", "Greece", "Turkey", "Egypt", "Morocco", "Algeria", "Tunisia", "Libya", "Sudan", "Ethiopia", "Kenya", "Tanzania", "Uganda", "Rwanda", "Burundi", "Zambia", "Zimbabwe", "Botswana", "Namibia", "South Africa", "Angola", "Gabon", "Cameroon", "Nigeria", "Niger", "Chad", "Mali", "Senegal", "Ghana", "Togo", "Benin", "India", "Pakistan", "Nepal", "Bhutan", "Bangladesh", "Thailand", "Laos", "Cambodia", "Vietnam", "Malaysia", "Indonesia", "Japan", "Mongolia", "China"].join(", ");
        const a = leeAvisos(rss([["Level 1 - Global Measles", muchos, "level1/measles-globe", "Wed, 28 May 2025"], ["Level 2 - Malaria in Panama", "x", "level2/malaria-panama", "Tue, 17 Nov 2026"]]));
        expect(a.casiTodos.map((x) => x.que)).toEqual(["sarampión"]); expect(a.paises.CL).toBeUndefined(); expect(a.paises.PA!.length).toBe(1);
    });
    test("un archivo vacío, cortado o que no es del CDC se rechaza", () => {
        for (const x of ["", "<html></html>", REALES.slice(0, 400), rss([]), "<!DOCTYPE x><rss></rss>"]) expect(() => leeAvisos(x)).toThrow();
        // Un enlace a otro sitio no se muestra.
        expect(leeAvisos(REALES.replaceAll("https://wwwnc.cdc.gov/travel/notices/level2/yellow-fever-colombia", "https://ejemplo.com/x")).paises.CO!.map((x) => x.que)).toEqual(["dengue"]);
    });
    test("los nombres que se parecen no se confunden", () => {
        expect(paisesEn("Papua New Guinea, Guinea-Bissau, Equatorial Guinea").sort()).toEqual(["GQ", "GW", "PG"]);
        expect(paisesEn("Nigeria")).toEqual(["NG"]); expect(paisesEn("the Republic of South Sudan")).toEqual(["SS"]); expect(paisesEn("Dominican Republic")).toEqual(["DO"]);
        expect(paisesEn("Democratic Republic of the Congo")).toEqual(["CD"]); expect(paisesEn("Republic of the Congo")).toEqual(["CG"]);
        expect(paisesEn("United Kingdom, including England, Scotland, Wales, and Northern Ireland")).toEqual(["GB"]); expect(paisesEn("Turkey, Laos, Burma (Myanmar)").sort()).toEqual(["LA", "MM", "TR"]);
    });
});

test.describe("con qué se hace la electricidad", () => {
    test("suma cien en cada país y dice el año", () => {
        const c = luzDe("CL")!; expect(c.anio).toBeGreaterThanOrEqual(2024); expect(c.partes.reduce((a, [, v]) => a + v, 0)).toBeGreaterThan(98); expect(c.partes.reduce((a, [, v]) => a + v, 0)).toBeLessThan(102);
        for (const iso of ["AR", "PE", "BO", "BR", "US", "FR", "DE", "CN", "IN", "ZA", "AU"]) expect(luzDe(iso), iso).not.toBeNull();
        expect(luzDe("AQ")).toBeNull(); expect(luzDe("__proto__")).toBeNull();
    });
    test("la frase va de más a menos y lo chico queda junto", () => {
        expect(diceLuz({ anio: 2025, partes: [["sol", 25.1], ["agua", 22.2], ["carbón", 17.8], ["gas", 15.3], ["viento", 13.1], ["biomasa", 5.7], ["petróleo", 0.6], ["otras", 0.3]] })).toMatch(/^25\s% sol, 22\s% agua, 18\s% carbón, 15\s% gas, 13\s% viento y 7\s% otras$/);
        expect(diceLuz({ anio: 2025, partes: [["agua", 99.5], ["biomasa", 0.5]] })).toMatch(/^Casi toda del agua$/);
        expect(diceLuz({ anio: 2025, partes: [["carbón", 100]] })).toMatch(/^Toda del carbón$/);
    });
});
