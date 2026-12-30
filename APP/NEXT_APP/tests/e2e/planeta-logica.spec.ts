import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { esArchivo } from "../../src/modules/planeta/archivos";
import indice from "../../src/modules/planeta/datos/indice.json" with { type: "json" };
import { escribeEnlace, INICIO, leeEnlace, traeVista } from "../../src/modules/planeta/enlace";
import { escribePunto } from "../../src/modules/mapa/pagina/enlace";
import type { Indice } from "../../src/modules/planeta/lector/csv";
import { abre, porAnio, porAnioParejo, estaciones, tesela } from "../../src/modules/planeta/lector/lector";
import { busca, coordenadas, enChile, escrito, nombreDe, resuelve, type Lista } from "../../src/modules/planeta/lugares";
import { acomoda, COMPLETO, dice, enEsteAnio, laQueSirve, magnitudPara, tirasDe } from "../../src/modules/planeta/tiras";
import { decadasDe, parDeDecadas } from "../../src/modules/planeta/decadas";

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
    const zona = laQueSirve(temp, de(1951, 1980), de(1996, 2025)); expect(zona).toBe(temp.respaldo); expect(zona.origen).toContain("La estación Quinta Normal, a 2 km, no tiene todos esos años"); expect(zona.avisos).toBe("temperatura");
    expect(laQueSirve(temp, de(1971, 1990), de(2006, 2025))).toBe(temp); expect(temp.avisos).toBe("estaciones");
    expect(dice(zona, de(1951, 1980), de(1996, 2025), ...en, true).chico).toContain("En Chile este promedio suele quedarse corto.");
    // Antes de 1920 no hay catálogo con qué comparar. Después, solo desde la magnitud que ya se anotaba completa.
    expect(dice(sismos, de(1901, 1910), de(2016, 2025), ...en).cambia).toBeNull();
    // De los terremotos se dan las cuentas, y nunca que tiembla más o menos: son pocos, o son réplicas.
    expect(dice(sismos, de(1951, 1980), de(1996, 2025), ...en)).toMatchObject({ cambia: false, desde: 7, chico: expect.stringMatching(/^De magnitud 7 o más\. /) });
    expect(dice(sismos, de(1981, 2000), de(2006, 2025), ...en)).toMatchObject({ cambia: false, desde: 5.5, chico: expect.stringMatching(/^De magnitud 5,5 o más\. Un solo terremoto grande trae meses de réplicas/) });
    expect(dice(sismos, de(1951, 1980), de(2016, 2025), ...en).grande).toMatch(/ en 30 años, .* en 10$/);
    // La cifra larga esconde los dos últimos años: si el agua subió en la mayoría de los que aún se miden, se agrega. Con una época que termina antes, no.
    expect(dice(pozos, de(1971, 1990), de(2006, 2025), ...en)).toMatchObject({ grande: "Baja el agua en 49 de 60 pozos", chico: "Baja más de 10 cm por año entre 2006 y 2025. Desde 2022–2023 subió en 25 de los 35 que aún se miden, pero sigue más honda que en 2006–2010." });
    expect(dice(pozos, de(1971, 1990), de(2001, 2020), ...en).chico).toBe("Baja más de 10 cm por año entre 2001 y 2020.");
    // En un repositorio público no va el código ni el lugar de un pozo: solo un número y el centro de un cuadro de 0,05°.
    for (const [id, la, lo] of archivo("lugar-30-27").cabecera.pozos as [string, number, number][]) { expect(id).toMatch(/^\d{1,4}$/); for (const x of [la, lo]) expect(Math.abs((x / 0.05) % 1), `${id}: ${x}`).toBeCloseTo(0.5, 6); }
    // El satélite mide desde 2002: compara sus primeros cinco años enteros con los últimos cinco, y lo dice.
    expect(dice(agua, de(1971, 1990), de(2006, 2025), ...en).chico).toMatch(/^Entre 2003–2007 y 2021–2025 /);
    // De Curicó a Puerto Montt el terremoto de 2010 también pesa: ahí no se compara.
    for (const [la, lo] of [[-38.7, -72.6], [3.6, 98.7], [35.7, 139.8]]) for (const [a, b] of [[de(1971, 1990), de(2006, 2025)], [de(2011, 2015), de(2021, 2025)]] as const) expect(dice(agua, a, b, I, la, lo), `${la}`).toMatchObject({ grande: "Aquí no se puede comparar", cambia: null, usa: null });
});

test("la magnitud que se compara sale de la época más antigua", () => {
    const t = { 5: 2020, "5.5": 1980, 6: 1980, 7: 1920 };
    expect([1919, 1920, 1979, 1980, 2021].map((a) => magnitudPara(a, t))).toEqual([null, 7, 7, 5.5, 5.5]);
});

test("el cursor lee un año, y un hueco nunca es un cero", () => {
    const [temp, lluvia, sismos, pozos] = santiago();
    expect(enEsteAnio(sismos, 2010)).toBe("180 de 5 o más, el mayor de 7,0"); expect(enEsteAnio(sismos, 1890)).toBe("sin dato");
    // Antes de 1980 el catálogo no está completo: que no haya ninguno anotado no es que no temblara.
    expect(enEsteAnio(sismos, 1950)).toBe("ninguno anotado: faltaban instrumentos"); expect(enEsteAnio(sismos, 1971)).toContain("anotados de 5 o más"); expect((indice.series.sismos.comparableDesde as Record<string, number>)["5.5"]).toBe(COMPLETO);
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
    expect(coordenadas("-33.45, -70.67")).toEqual({ lat: -33.45, lon: -70.67 }); expect(coordenadas("−33,45; −70,67")).toEqual({ lat: -33.45, lon: -70.67 }); expect(coordenadas("-33,45, -70,67")).toEqual({ lat: -33.45, lon: -70.67 }); expect(coordenadas("-33,45"), "media coordenada").toBeNull(); expect(coordenadas("40, -3")).toEqual({ lat: 40, lon: -3 }); expect(coordenadas("91, 10")).toBeNull(); expect(coordenadas("casa 4")).toBeNull();
    expect(resuelve(lista, "zzzzz")).toBeNull(); expect(nombreDe(lista, 35.69, 139.75)).toBe("Tokio, Japón"); expect(nombreDe(lista, 0, -140)).toBe(escrito(0, -140));
    for (const [n, p, la, lo] of lista) expect(n.length > 0 && p.length > 0 && Math.abs(la) <= 90 && Math.abs(lo) <= 180, n).toBe(true);
});

test("el enlace va y vuelve, y uno roto abre la vista de siempre", () => {
    expect(escribeEnlace(INICIO)).toBe(""); expect(leeEnlace("", 2025)).toEqual(INICIO);
    const v = { en: { lat: 35.69, lon: 139.75 }, antes: de(1951, 1980), despues: de(2013, 2022), ver: "lluvia" as const }; expect(leeEnlace(escribeEnlace(v), 2025)).toEqual(v);
    expect(leeEnlace(escribeEnlace({ ...v, ver: null }), 2025).ver, "todo cerrado").toBeNull(); expect(leeEnlace("#en=35.69,139.75", 2025).ver, "los enlaces de antes no lo traen").toBe("temperatura"); expect(leeEnlace("#ver=otracosa", 2025).ver).toBe("temperatura");
    expect(leeEnlace(escribeEnlace({ ...v, en: null }), 2025).en).toBeNull();
    expect(["", "#", "#en=1,2", "#antes=1951-1980&despues=2013-2022", "#contenido", "#pl-bajar"].map(traeVista)).toEqual([true, true, true, true, false, false]);
    for (const h of ["#en=<script>", "#en=99,999", "#antes=1990-1971&despues=2006-2025", "#antes=1951-1980&despues=1970-1999", "#antes=1000-1010&despues=9000-9010"]) expect(leeEnlace(h, 2025)).toEqual(INICIO);
    // Lo que escribe /mapa: de lejos con dos decimales y de cerca con cinco.
    for (const z of [9, 16]) expect(leeEnlace(`#en=${escribePunto({ la: -20.2138, lo: -70.1524, z })}`, 2025).en, `desde el mapa, a z ${z}`).toEqual(z === 9 ? { lat: -20.21, lon: -70.15 } : { lat: -20.2138, lon: -70.1524 });
    for (const h of ["#en=-20.,-70.", "#en=-20.21380", "#en=-20.2138,-70.15,3", "#en=-20.21380,-190.15240"]) expect(leeEnlace(h, 2025).en, h).toEqual(INICIO.en);
});

test("el mapa dice qué décadas usó", () => {
    const l = indice.series.temperatura.mapas.slice(1) as [number, number][];
    expect(decadasDe(de(1971, 1990), l)).toEqual(de(1971, 1990)); expect(decadasDe(de(2006, 2025), l)).toEqual(de(2001, 2025)); expect(decadasDe(de(2022, 2023), l)).toBeNull();
    // La década que queda mitad y mitad va en una sola época, y nunca en las dos.
    expect(parDeDecadas(de(1986, 2005), de(2006, 2025), l)).toEqual([de(1981, 2010), de(2011, 2025)]); expect(parDeDecadas(de(1880, 1889), de(2016, 2025), l), "ese mapa parte en 1891").toBeNull(); expect(parDeDecadas(de(1880, 1889), de(2016, 2025), [[1880, 1890], ...l])).toEqual([de(1880, 1890), de(2011, 2025)]);
    for (const n of [10, 20, 30]) for (let a = 1880; a + 2 * n - 1 <= 2025; a++) for (let b = a + n; b + n - 1 <= 2025; b++) { const x = parDeDecadas(de(a, a + n - 1), de(b, b + n - 1), l); if (x) expect(x[0].a < x[1].de && x[0].de <= x[0].a && x[1].de <= x[1].a, `${a} ${b} ${n}`).toBe(true); }
});

test("el servidor entrega solo los archivos de la lista", () => {
    for (const r of ["planeta.gz", "lugar/30-27.gz", "reciente/0-0.gz", "lugar/44-89.gz", "mapa/lluvia-decadas.gz", "completo/sismos.zip"]) expect(esArchivo(r), r).toBe(true);
    for (const r of ["", "indice.json/..", "../.env", "lugar/../../.env", "lugar/45-0.gz", "lugar/30-90.gz", "lugar/030-27.gz", "completo/subterranea.zip", "pozos/30-27.gz", "completo/sismos.zip\n", "mapa/temperatura-2025.gz"]) expect(esArchivo(r), r).toBe(false);
});

test("a un año sin un invierno no se le inventa calor", () => {
    // Doce meses de 10 a 21 °C, igual todos los años; al segundo le faltan los dos más fríos.
    const v = Float64Array.from({ length: 36 }, (_, i) => (i === 12 || i === 13 ? NaN : 10 + (i % 12)));
    expect([...porAnio({ mes0: 2000 * 12, v }, false, 10).v]).toEqual([15.5, 16.5, 15.5]); [...porAnioParejo({ mes0: 2000 * 12, v }, 10).v].forEach((x) => expect(x).toBeCloseTo(15.5, 9));
    v.fill(NaN, 12, 15); expect(porAnioParejo({ mes0: 2000 * 12, v }, 10).v[1], "con tres meses menos no hay año").toBeNaN();
});

test("los pozos y las estaciones del otro lado del borde también cuentan", () => {
    // Paine está a 20 km del borde de su cuadro: con los de adentro solamente salían 41 pozos.
    const paine = tirasDe(-33.81, -70.74, archivo("lugar-30-27"), archivo("reciente-30-27"), null, 2025); expect(dice(paine.find((t) => t.id === "pozos")!, de(1971, 1990), de(2006, 2025), I, -33.81, -70.74).grande).toMatch(/^Baja el agua en 4\d de 5\d pozos$/);
});

test("ninguna frase sale rota, en ningún lugar del cuadro y con épocas de todos los largos", () => {
    const suyos = lista.filter((x) => tesela(x[2], x[3]) === "30-27"); expect(suyos.length).toBeGreaterThan(80);
    const nu = (t: string) => Number(t.replace(/\./g, "").replace(",", "."));
    for (const [n, , la, lo] of suyos) for (const t of tirasDe(la, lo, archivo("lugar-30-27"), archivo("reciente-30-27"), null, 2025)) for (const [a, d] of [[de(1880, 1899), de(2006, 2025)], [de(1951, 1980), de(1996, 2025)], [de(2003, 2007), de(2021, 2025)], [de(2003, 2012), de(2016, 2025)], [de(2011, 2015), de(2021, 2025)]] as const) {
        const x = laQueSirve(t, a, d), s = dice(x, a, d, I, la, lo, true), f = `${n}: ${s.grande}. ${s.chico} [${x.origen}]`; expect(f).not.toMatch(/entre \.|NaN|undefined|Infinity|null|en 0 |−0[^,]|  |\.\. /);
        const m = /De ([\d.,]+) a ([\d.,]+)/.exec(s.chico), g = /^([\d.,]+) (?:°C|mm)/.exec(s.grande); if (m && g) expect(Math.abs(nu(m[2]) - nu(m[1])), f).toBeCloseTo(nu(g[1]), 6);
    }
});

test("se sabe qué lugares son de Chile: de eso dependen sus avisos", () => {
    for (const [n, pais, la, lo] of lista) if (n !== "Antártica") expect(enChile(la, lo), `${n}, ${pais}`).toBe(pais === "Chile");
    // Pegados a la frontera, donde una línea a grandes rasgos se equivocaba.
    for (const [la, lo, si] of [[-48.44, -72.44, true], [-26.98, -68.71, true], [-23.24, -67.2, true], [-50.34, -72.27, false], [-41.13, -71.31, false]] as const) expect(enChile(la, lo), `${la}, ${lo}`).toBe(si);
});
