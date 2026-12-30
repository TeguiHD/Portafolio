import { expect, test } from "@playwright/test";
import { cortaVista, diceVista, pocaVista, queTapa, seSabe } from "../../src/modules/mapa/pagina/aeropuertos";
import { filasDeChile, filasDeLugar, type Datos } from "../../src/modules/mapa/pagina/filas";
import { fichaDeChile } from "../../src/modules/mapa/pagina/fichas";
import { marcasDe } from "../../src/modules/mapa/pagina/marcas";
import { leerVista } from "../../src/modules/mapa/servidor/medido";
import type { Medicion } from "../../src/modules/mapa/tipos";

test("la visibilidad y las nubes salen del informe crudo, también cuando la columna calculada se equivoca", () => {
    for (const [informe, ve, te] of [
        ["METAR SCEL 300800Z 15003KT 100V180 CAVOK 17/10 Q1013 NOSIG", 10_000, undefined], ["METAR SCDA 301200Z 17005KT 0800 R19/1200U FG VV002 14/14 Q1015", 800, 60],
        // «R17/P2000N» es la pista, no la visibilidad general: la NOAA la publica como 1,24 millas.
        ["METAR SCAT 300800Z AUTO 34002KT //// R17/P2000N NCD 17/15 Q1011", undefined, undefined], ["METAR SCAP 300800Z AUTO VRB01KT 5000 ////// 04/04 Q1026", 5000, undefined], ["METAR SCPQ 300800Z AUTO 22006KT //// R17///// // NCD 08/06 Q1023", undefined, undefined],
        ["METAR SCIE 301100Z 20009KT 4000 BR BKN007 OVC020 13/12 Q1017 BECMG 0800 FG VV001", 4000, 210], ["METAR SCFA 300800Z 20007KT 9999 FEW018 OVC039 24/21 Q1011 NOSIG", 10_000, 1190], ["METAR BGSF 300820Z AUTO 03010KT 9999NDV NCD M16/M24 Q1029", 10_000, undefined],
        ["SPECI KDEC 300840Z AUTO 23005KT 1/4SM FZFG VV001 M06/M06 A3026 RMK AO2 1200", 400, 30], ["METAR KDSM 300754Z 16006KT 1 1/2SM BR OVC004 M02/M02 A3019", 2410, 120], ["METAR KJFK 300751Z 16006KT 10SM CLR 02/M02 A3019", 10_000, undefined], ["METAR NCPY 300830Z AUTO 33003KT 20KM OVC190/// 28/25 Q1010", 10_000, 5790], ["", undefined, undefined],
    ] as const) expect(leerVista(informe), informe).toEqual({ ...(ve !== undefined && { ve }), ...(te !== undefined && { te }) });
});

const T = 29_800_000, e = (k: string, x: Partial<Medicion> = {}): Medicion => ({ k, t: T - 20, c: 12, v: 5, r: null, d: null, x: "", ...x });
const datos = (estaciones: Medicion[]): Datos => ({ medido: { hecho: T, fuente: { visto: T - 20, revisado: T - 2, falla: false } as never, estaciones } });
const fila = (d: Datos) => filasDeChile(d, T, [], new Map(), 50).find((f) => f.id === "aeropuertos")!;

test("cuenta los que tienen poca vista entre los que la miden, y el que no la mide no pasa por despejado", () => {
    expect([diceVista(e("SCDA", { ve: 800, te: 60 })), diceVista(e("SCEL", { ve: 10_000, te: 900 })), diceVista(e("SCIE", { ve: 1600 })), diceVista(e("SCAT"))]).toEqual(["se ve a 800\u00a0m, nubes desde 60\u00a0m", "se ve a 10\u00a0km o más", "se ve a 1,6\u00a0km", "no mide la visibilidad"]);
    const frei = e("SCRM", { ve: 10_000, te: 150 }); expect([cortaVista(e("SCDA", { ve: 800, te: 60 })), cortaVista(e("SCEL", { ve: 10_000 })), cortaVista(frei), cortaVista(e("SCAT")), diceVista(frei)]).toEqual(["800\u00a0m, nubes a 60\u00a0m", "10\u00a0km o más", "nubes a 150\u00a0m", "no mide", "nubes desde 150\u00a0m"]);
    // Nubes bajas no son niebla: la fila dice lo que de verdad tapa.
    expect([queTapa([frei]), queTapa([e("SCIE", { ve: 3000 })]), queTapa([frei, e("SCIE", { ve: 3000 })])]).toEqual(["con nubes bajas", "con poca vista", "con niebla o nubes"]);
    expect([pocaVista(e("x", { ve: 4800 })), pocaVista(e("x", { ve: 4799 })), pocaVista(e("x", { ve: 10_000, te: 290 })), pocaVista(e("x")), seSabe(e("x")), seSabe(e("x", { te: 100 }))]).toEqual([false, true, true, false, false, true]);
    const d = datos([e("SCEL", { ve: 10_000 }), e("SCAT"), e("SCDA", { ve: 800, te: 60 }), e("SCIE", { ve: 3000 })]), f = fila(d);
    expect(f).toMatchObject({ cifra: "2", unidad: "de 3 con niebla, bruma o nubes bajas", nota: "Iquique: se ve a 800\u00a0m, nubes desde 60\u00a0m. Cada distancia es hasta dónde se ve. Medido hace 20 min", corta: "con poca vista" });
    expect(fila(datos([e("SCEL", { ve: 10_000 })]))).toMatchObject({ cifra: "0", nota: "Cada distancia es hasta dónde se ve. Medido hace 20 min" }); expect(fila(datos([e("SCAT")])).cifra).toBeNull(); expect(fila({ medido: null })).toMatchObject({ cifra: null, unidad: "Sin datos por ahora" });
    const m = marcasDe("aeropuertos", d, T, new Map(), 50); expect(m.map((x) => x.n)).toEqual(["Iquique", "Concepción", "Santiago", "Caldera"]); expect(m[3]!.v).toBe("no mide");
    expect(fichaDeChile(m[0]!, d, T, 50)).toMatchObject({ titulo: "Se ve a 800\u00a0m, nubes desde 60\u00a0m", donde: "aeropuerto de Iquique", nota: "Si tu vuelo sale lo dice la aerolínea", enlace: "https://aviationweather.gov/data/metar/?ids=SCDA" });
});
test("en un lugar manda el aeropuerto más cercano que mide, y sin ninguno a 100 km se dice", () => {
    const en = (la: number, lo: number, l: Medicion[]) => filasDeLugar([fila(datos(l))], datos(l), { la, lo, comuna: null }, null, T, 50)[0]!;
    expect(en(-20.21, -70.15, [e("SCDA", { ve: 800, te: 60 }), e("SCEL", { ve: 10_000 })])).toMatchObject({ cifra: "800", unidad: "m de visibilidad en Iquique" }); expect(en(-33.45, -70.66, [e("SCEL", { ve: 10_000 })])).toMatchObject({ cifra: "10", unidad: "km o más de visibilidad en Santiago" });
    expect(en(-27.37, -70.33, [e("SCAT")])).toMatchObject({ cifra: null, unidad: "El aeropuerto de Caldera no mide la visibilidad" }); expect(en(-49.3, -73, [e("SCEL", { ve: 10_000 })])).toMatchObject({ cifra: null, unidad: "Ningún aeropuerto informa a menos de 100 km" });
});
