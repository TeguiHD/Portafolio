import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { esArchivo } from "../../src/modules/planeta/archivos";
import indice from "../../src/modules/planeta/datos/indice.json" with { type: "json" };
import { escribeEnlace, INICIO, leeEnlace } from "../../src/modules/planeta/enlace";
import type { Indice } from "../../src/modules/planeta/lector/csv";
import { abre, porAnio, estaciones } from "../../src/modules/planeta/lector/lector";
import { busca, coordenadas, escrito, nombreDe, resuelve, type Lista } from "../../src/modules/planeta/lugares";
import { acomoda, dice, enEsteAnio, magnitudPara, tirasDe } from "../../src/modules/planeta/tiras";
import { decadasDe } from "../../src/modules/planeta/decadas";

const lista = JSON.parse(readFileSync("public/planeta/lugares.json", "utf8")) as Lista, I = indice as unknown as Indice;
const archivo = (n: string) => abre(new Uint8Array(gunzipSync(readFileSync(`tests/e2e/datos/planeta/${n}.gz`))));
const santiago = () => tirasDe(-33.45, -70.67, archivo("lugar-30-27"), archivo("reciente-30-27"), null, 2025);
const de = (a: number, b: number) => ({ de: a, a: b });

test("Santiago: la lluvia baja un tercio, y la cuenta hecha a mano da lo mismo", () => {
    const t = santiago(), lluvia = t.find((x) => x.id === "lluvia")!, d = dice(lluvia, de(1971, 1990), de(2006, 2025), I, -33.45, -70.67);
    expect(t.map((x) => x.id)).toEqual(["temperatura", "lluvia", "sismos", "pozos", "agua", "fuego"]);
    expect(lluvia.origen).toBe("Estación Quinta Normal, Santiago, a 1 km");
    expect(d).toEqual({ grande: "112 mm menos al año", chico: "De 338 a 226 mm al año (−33 %).", cambia: true, usa: [de(1971, 1990), de(2006, 2025)] });
    const e = estaciones("lluvia", -33.45, -70.67, archivo("lugar-30-27"))[0], s = porAnio(e.serie, true, 12);
    const media = (a: number, b: number) => { let k = 0; for (let y = a; y <= b; y++) k += s.v[y - s.anio0]; return Math.round(k / (b - a + 1)); };
    expect([media(1971, 1990), media(2006, 2025)]).toEqual([338, 226]);
});

test("lo que no se puede afirmar se dice así", () => {
    const [temp, lluvia, sismos, pozos, agua] = santiago(), en = [I, -33.45, -70.67] as const;
    expect(dice(lluvia, de(1951, 1980), de(1996, 2025), ...en)).toMatchObject({ grande: "Sin un cambio claro", cambia: false });
    // La estación no midió entre 1951 y 1980: responde el cuadro que la rodea, y se avisa.
    expect(dice(temp, de(1951, 1980), de(1996, 2025), ...en).chico).toContain("La estación no tiene todos esos años");
    // Antes de 1920 no hay catálogo con qué comparar. Después, solo desde la magnitud que ya se anotaba completa.
    expect(dice(sismos, de(1901, 1910), de(2016, 2025), ...en).cambia).toBeNull();
    expect(dice(sismos, de(1951, 1980), de(1996, 2025), ...en).chico).toContain("de magnitud 7 o más");
    expect(dice(sismos, de(1981, 2000), de(2006, 2025), ...en).chico).toContain("de magnitud 5,5 o más");
    expect(dice(pozos, de(1971, 1990), de(2006, 2025), ...en).grande).toBe("Baja el agua en 48 de 60 pozos");
    // El satélite mide desde 2002: compara sus primeros cinco años enteros con los últimos cinco, y lo dice.
    expect(dice(agua, de(1971, 1990), de(2006, 2025), ...en).chico).toMatch(/^Entre 2003–2007 y 2021–2025\. /);
    // De Curicó a Puerto Montt el terremoto de 2010 también pesa: ahí no se compara.
    expect(dice(agua, de(1971, 1990), de(2006, 2025), I, -38.7, -72.6)).toMatchObject({ grande: "Aquí no se puede comparar", cambia: null, usa: null });
});

test("la magnitud que se compara sale de la época más antigua", () => {
    const t = { 5: 2020, "5.5": 1980, 6: 1980, 7: 1920 };
    expect([1919, 1920, 1979, 1980, 2021].map((a) => magnitudPara(a, t))).toEqual([null, 7, 7, 5.5, 5.5]);
});

test("el cursor lee un año, y un hueco nunca es un cero", () => {
    const [temp, lluvia, sismos, pozos] = santiago();
    expect(enEsteAnio(sismos, 2010)).toBe("180 de 5 o más, el mayor de 7,0"); expect(enEsteAnio(sismos, 1890)).toBe("sin dato");
    expect(enEsteAnio(temp, 1955)).toBe("sin dato"); expect(enEsteAnio(lluvia, 2010)).toBe("263 mm"); expect(enEsteAnio(pozos, 2010)).toContain("bajo el suelo");
});

test("las épocas nunca se montan ni se salen del registro", () => {
    for (const largo of [5, 10, 20, 30]) for (const otro of [10, 30]) for (let x = 1860; x < 2040; x += 7) for (const cual of ["antes", "despues"] as const) {
        const a = cual === "antes" ? de(x, x + largo - 1) : de(1951, 1950 + otro), d = cual === "antes" ? de(1996, 1995 + otro) : de(x, x + largo - 1), [p, q] = acomoda(a, d, cual, 1880, 2025);
        expect(p.a < q.de && p.de >= 1880 && q.a <= 2025, `${cual} ${x} ${largo} ${otro}: ${p.de}-${p.a} ${q.de}-${q.a}`).toBe(true);
        expect([p.a - p.de, q.a - q.de]).toEqual([a.a - a.de, d.a - d.de]);
    }
});

test("elegir un lugar: comunas, ciudades y coordenadas", () => {
    expect(busca(lista, "santiago")[0]).toEqual(["Santiago", "Chile", expect.any(Number), expect.any(Number)]);
    expect(resuelve(lista, "nunoa")?.nombre).toBe("Ñuñoa"); expect(resuelve(lista, "sao paulo")?.nombre).toBe("São Paulo, Brasil"); expect(resuelve(lista, "tokio")?.nombre).toBe("Tokio, Japón");
    expect(coordenadas("-33.45, -70.67")).toEqual({ lat: -33.45, lon: -70.67 }); expect(coordenadas("−33,45; −70,67")).toEqual({ lat: -33.45, lon: -70.67 }); expect(coordenadas("91, 10")).toBeNull(); expect(coordenadas("casa 4")).toBeNull();
    expect(resuelve(lista, "zzzzz")).toBeNull(); expect(nombreDe(lista, 35.69, 139.75)).toBe("Tokio, Japón"); expect(nombreDe(lista, 0, -140)).toBe(escrito(0, -140));
    for (const [n, p, la, lo] of lista) expect(n.length > 0 && p.length > 0 && Math.abs(la) <= 90 && Math.abs(lo) <= 180, n).toBe(true);
});

test("el enlace va y vuelve, y uno roto abre la vista de siempre", () => {
    expect(escribeEnlace(INICIO)).toBe(""); expect(leeEnlace("", 2025)).toEqual(INICIO);
    const v = { en: { lat: 35.69, lon: 139.75 }, antes: de(1951, 1980), despues: de(2013, 2022) }; expect(leeEnlace(escribeEnlace(v), 2025)).toEqual(v);
    expect(leeEnlace(escribeEnlace({ ...v, en: null }), 2025).en).toBeNull();
    for (const h of ["#en=<script>", "#en=99,999", "#antes=1990-1971&despues=2006-2025", "#antes=1951-1980&despues=1970-1999", "#antes=1000-1010&despues=9000-9010"]) expect(leeEnlace(h, 2025)).toEqual(INICIO);
});

test("el mapa dice qué décadas usó", () => {
    const l = indice.series.temperatura.mapas.slice(1) as [number, number][];
    expect(decadasDe(de(1971, 1990), l)).toEqual(de(1971, 1990)); expect(decadasDe(de(2006, 2025), l)).toEqual(de(2001, 2025)); expect(decadasDe(de(2022, 2023), l)).toBeNull();
});

test("el servidor entrega solo los archivos de la lista", () => {
    for (const r of ["planeta.gz", "lugar/30-27.gz", "reciente/0-0.gz", "lugar/44-89.gz", "mapa/lluvia-decadas.gz", "completo/sismos.zip"]) expect(esArchivo(r), r).toBe(true);
    for (const r of ["", "indice.json/..", "../.env", "lugar/../../.env", "lugar/45-0.gz", "lugar/30-90.gz", "lugar/030-27.gz", "completo/subterranea.zip", "pozos/30-27.gz", "completo/sismos.zip\n", "mapa/temperatura-2025.gz"]) expect(esArchivo(r), r).toBe(false);
});
