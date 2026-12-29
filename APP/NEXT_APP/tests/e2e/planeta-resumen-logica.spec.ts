import { expect, test } from "@playwright/test";
import { sinCortes } from "../../src/lib/sin-cortes";
import type { Anual, Pozo, Sismo } from "../../src/modules/planeta/lector/lector";
import { conLargo, epocasPara, renglon, respuesta } from "../../src/modules/planeta/resumen";
import { dice, type Tira } from "../../src/modules/planeta/tiras";

/* Lo que /planeta dice en una línea y en una frase, sin red ni página. */
const ANTES = { de: 1971, a: 1990 }, DESPUES = { de: 2006, a: 2025 }, serie = (de: number, f: (anio: number) => number): Anual => ({ anio0: de, v: Float64Array.from({ length: 2025 - de + 1 }, (_, i) => f(de + i)) });
/** Un vaivén parejo de un año a otro: el promedio de cada época queda en la base. */
const vaiven = (a: number, n: number) => (a % 2 ? n : -n);
const indice = { series: Object.fromEntries(["temperatura", "lluvia", "sismos", "pozos", "agua", "fuego"].map((k) => [k, { dudas: [], comparableDesde: { "5.5": 1964, "6.5": 1920 } }])) } as unknown as Parameters<typeof dice>[3];
const tira = (x: Partial<Tira> & Pick<Tira, "id" | "serie">): Tira => ({ forma: "linea", unidad: "°C", decimales: 1, origen: "Estación", avisos: x.id, ...x }) as Tira;
const linea = (t: Tira) => { const d = dice(t, ANTES, DESPUES, indice, -33, -70); return { d, r: renglon(t, d) }; };
const calor = tira({ id: "temperatura", serie: serie(1960, (a) => (a < 2000 ? 14 : 15.1) + vaiven(a, 0.2)) }), seco = tira({ id: "lluvia", forma: "barras", unidad: "mm", decimales: 0, serie: serie(1960, (a) => (a < 2000 ? 330 : 218) + vaiven(a, 30)) }), igual = tira({ id: "lluvia", forma: "barras", unidad: "mm", decimales: 0, serie: serie(1960, (a) => 300 + vaiven(a, 90)) });

test("la línea dice cómo es ahora y la flecha cuánto cambió", () => {
    expect(linea(calor).r).toMatchObject({ n: "Temperatura", cifra: "15,1°", corta: "", flecha: { n: "1,1°", tono: "mal", dice: "1,1 °C más que antes." } });
    expect(linea(seco).r).toMatchObject({ cifra: "218", corta: "mm", flecha: { dif: -112, n: "112", tono: "mal" } });
    const l = linea(igual).r; expect(l.cifra).toBe("300"); expect(l.flecha, "lo que cabe en el vaivén de siempre no lleva flecha").toBeUndefined();
});
test("lo que se sabe solo a medias se dice a medias", () => {
    const agua = linea(tira({ id: "agua", unidad: "cm", decimales: 0, diferencia: true, serie: serie(2002, (a) => (2013 - a) * 6 + vaiven(a, 1)) })).r;
    expect(agua).toMatchObject({ cifra: "Menos", corta: "" }); expect(agua.flecha, "la palabra ya lo dice").toBeUndefined();
    expect(linea(tira({ id: "temperatura", diferencia: true, serie: serie(1960, (a) => (a < 2000 ? 0 : 0.9) + vaiven(a, 0.1)) })).r).toMatchObject({ cifra: "Más calor", flecha: { n: "0,9°" } });
    expect(linea(tira({ id: "temperatura", serie: serie(2010, () => 14) })).r, "sin años para comparar no hay cifra").toMatchObject({ cifra: null });
});
test("un número no se separa de su unidad al final de una línea", () => {
    expect(sinCortes("De 338 a 226 mm al año (−33 %), a 3 km y 15,4 °C")).toBe("De 338 a 226\u00a0mm al año (−33\u00a0%), a 3\u00a0km y 15,4\u00a0°C"); expect(sinCortes("hay 5 cmpañías")).toBe("hay 5 cmpañías");
});
test("los terremotos se cuentan y nunca llevan flecha", () => {
    const uno = (anio: number, magnitud: number): Sismo => ({ dia: 0, anio, fecha: `${anio}-01-01`, lat: -33, lon: -71, hondura: 20, magnitud, km: 10 });
    const r = linea(tira({ id: "sismos", forma: "puntos", unidad: "sismos", decimales: 0, serie: serie(1920, () => 0), sismos: [uno(1985, 7.8), uno(2010, 8.8), uno(2015, 5.6), uno(2016, 5.1)] })).r;
    expect(r).toMatchObject({ cifra: "2", corta: "de 5,5 o más" }); expect(r.flecha).toBeUndefined();
});
test("de los pozos, en cuántos baja", () => {
    const pozo = (id: string, m: number): Pozo => ({ id, lat: -33, lon: -70, cuenca: "", km: 5, hondura: serie(2000, (a) => 20 + (a - 2000) * m) }), pozos = [pozo("a", 0.5), pozo("b", 0.4), pozo("c", 0)];
    expect(linea(tira({ id: "pozos", unidad: "m", haciaAbajo: true, serie: pozos[0]!.hondura, pozos })).r).toMatchObject({ cifra: "2", corta: "de 3 bajan" });
});
test("la respuesta nombra el lugar, lo que cambió y contra qué", () => {
    const di = (donde: string | null, ...t: Tira[]) => { const l = t.map((x) => ({ ...linea(x) })), dichos = t.map((x) => dice(x, ANTES, DESPUES, indice, -33, -70)); return respuesta(donde, l.map((x) => x.r), t, dichos, ANTES); };
    expect(di("Santiago", calor, seco)).toBe("En Santiago hace 1,1\u00a0°C más y llueven 112\u00a0mm menos al año que entre 1971 y 1990.");
    expect(di("Santiago", calor, igual)).toBe("En Santiago hace 1,1\u00a0°C más que entre 1971 y 1990.");
    expect(di("Santiago", igual)).toBe("En Santiago la temperatura y la lluvia no muestran un cambio claro desde 1971–1990.");
    expect(di(null, calor)).toBe("En la Tierra hace 1,1\u00a0°C más que entre 1971 y 1990.");
    expect(di("Cerca de Lonquimay", calor)).toBe("Cerca de Lonquimay: hace 1,1\u00a0°C más que entre 1971 y 1990.");
    expect(di("Vostok", tira({ id: "temperatura", serie: serie(2010, () => 14) }))).toBe("En Vostok no hay años suficientes para comparar el clima con 1971–1990.");
});
test("se compara con décadas enteras que nunca tocan los años de ahora", () => {
    expect(epocasPara(20, DESPUES, 1880).map((p) => p.de).slice(0, 3)).toEqual([1981, 1971, 1961]); expect(epocasPara(20, DESPUES, 1880).at(-1)).toEqual({ de: 1881, a: 1900 });
    for (const n of [10, 20, 30]) for (const p of epocasPara(n, { de: 2025 - n + 1, a: 2025 }, 1880)) { expect(p.a).toBeLessThan(2025 - n + 1); expect(p.a - p.de + 1).toBe(n); }
    expect(conLargo(30, ANTES, 2025, 1880)).toEqual([{ de: 1961, a: 1990 }, { de: 1996, a: 2025 }]); expect(conLargo(10, ANTES, 2025, 1880)).toEqual([{ de: 1971, a: 1980 }, { de: 2016, a: 2025 }]);
});
