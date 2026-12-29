import { expect, test } from "@playwright/test";
import { capaFocos, SIN_DATO } from "../../src/modules/mapa/planeta/capas";
import { celdas, cuadrosDe, nivelDe, NIVELES, sueltos, type Celdas, type Sueltos } from "../../src/modules/mapa/planeta/cuadros";
import { AQUA, completar, Focos, leerEfire, leerFirms, leerLista, N20, N21, pasadasDe } from "../../src/modules/mapa/planeta/focos";
import { enMemoria, ErrorHdf5, Hdf5 } from "../../src/modules/mapa/planeta/hdf5";
import { cuadroPosible, desempaca, empaca, leeIndice } from "../../src/modules/mapa/planeta/paquete";
import { escribeGuardado, leeGuardado, recolecta, vacio, zonas } from "../../src/modules/mapa/planeta/recolecta";
import { resumir } from "../../src/modules/mapa/planeta/resumir";
import { gunzipSync } from "node:zlib";
import { AHORA, M, PAGINA_DE_ERROR, red, texto, tramos } from "./mapa-planeta-ayuda";

const reloj = () => AHORA;

test.describe("lectores de focos", () => {
    test("FIRMS: cada línea sale con su satélite, su hora y su confianza", () => {
        const f = leerFirms(texto("firms-n20.csv"), M);
        const m = leerFirms(texto("firms-modis.csv"), M);
        const l = texto("firms-n20.csv").split("\n")[1]!.split(",");
        expect([f.n, m.n]).toEqual([401, 401]);
        expect(f.la[0]! / 1e5).toBeCloseTo(Number(l[0]), 5);
        expect(f.lo[0]! / 1e5).toBeCloseTo(Number(l[1]), 5);
        expect(new Set(f.sat.subarray(0, f.n))).toEqual(new Set([N20]));
        expect(new Set(m.sat.subarray(0, m.n))).toEqual(new Set([AQUA]));
        expect(M - f.masNuevo!).toBeGreaterThan(0);
        expect(M - f.masNuevo!).toBeLessThan(400);
    });

    test("FIRMS: rechaza una página de error, un archivo sin columnas y uno lleno de basura", () => {
        expect(() => leerFirms(PAGINA_DE_ERROR, M)).toThrow("faltan columnas");
        expect(() => leerFirms("", M)).toThrow("faltan columnas");
        const cab = texto("firms-n20.csv").split("\n")[0]!;
        expect(() => leerFirms(`${cab}\n${"99,999,ayer,2,Z,x,y\n".repeat(30)}`, M)).toThrow("no se entienden");
        expect(leerFirms(`${cab}\n`, M).n).toBe(0);
    });

    test("NOAA: de un archivo de 2 MB salen los focos leyendo 14 KB", () => {
        const f = leerEfire(new Hdf5(tramos("efire-n21.tramos").origen), N21, M);
        expect(f.n).toBe(666);
        const l = pasadasDe(texto("lista-efire.xml"));
        expect(l.length).toBe(12);
        for (const x of l) {
            expect(x.hasta - x.desde).toBeGreaterThan(60_000);
            expect(x.hasta - x.desde).toBeLessThan(120_000);
            expect(x.publicada).toBeGreaterThan(x.hasta);
        }
        expect(() => leerLista(PAGINA_DE_ERROR)).toThrow("no es una lista");
    });

    test("HDF5: un archivo cortado o que no lo es se rechaza, no se cuelga", () => {
        const { octetos } = tramos("efire-n21.tramos");
        for (const b of [new Uint8Array(), octetos.subarray(0, 40), octetos.subarray(0, 9000), new TextEncoder().encode(PAGINA_DE_ERROR), new Uint8Array(5000)]) expect(() => leerEfire(new Hdf5(enMemoria(b)), N21, M)).toThrow(ErrorHdf5);
    });

    test("lo reciente de la NOAA entra solo donde FIRMS aún no tiene esa pasada", () => {
        const [a, b] = [new Focos(), new Focos()];
        a.pon(-33, -71, 100, 5, N20, 2);
        b.pon(-33, -71, 101, 5, N20, 2);
        b.pon(-20, -60, 101, 5, N21, 2);
        b.pon(10, 10, 160, 9, N20, 3);
        const s = completar(a, b);
        expect([...s.t.subarray(0, s.n)]).toEqual([100, 101, 160]);
    });
});

test.describe("resumen por nivel", () => {
    test("suma lo mismo en todos los niveles y no mueve ningún foco de celda", () => {
        const f = leerFirms(texto("firms-n20.csv"), M);
        f.junta(leerFirms(texto("firms-modis.csv"), M));
        const r = resumir(f, M, 48);
        let [esperado, bajas] = [0, 0];
        for (let i = 0; i < f.n; i++) if (f.t[i]! > M - 2880) if (f.conf[i] === 1) bajas++; else esperado++;
        expect([r.total, r.bajas]).toEqual([esperado, bajas]);
        for (const [k, n] of NIVELES.entries()) {
            let s = 0;
            for (const [c, o] of r.niveles[k]!) if (n.paso) for (const q of celdas(k, c, o as Celdas)) s += q.n; else for (const q of sueltos(k, c, o as Sueltos)) if (q.t <= M) s++;
            expect(s).toBe(n.paso ? esperado : esperado + bajas);
        }
        const uno = [...sueltos(3, ...([...r.niveles[3]!][0]! as [string, Sueltos]))][0]!;
        let cerca = false;
        for (let i = 0; i < f.n; i++) if (Math.abs(f.la[i]! / 1e5 - uno.la) < 0.0011 && Math.abs(f.lo[i]! / 1e5 - uno.lo) < 0.0011 && f.t[i] === uno.t) cerca = true;
        expect(cerca).toBe(true);
    });

    test("los cuadros de una vista cubren también el antimeridiano", () => {
        expect([nivelDe(0), nivelDe(5), nivelDe(12)]).toEqual([0, 1, 3]);
        expect(cuadrosDe(0, [-180, -90, 180, 90])).toEqual(["0-0"]);
        expect(cuadrosDe(1, [170, -20, -170, -1])).toEqual(["3-17", "3-0", "4-17", "4-0"]);
    });

    test("las zonas juntan lo que está a menos de 100 km, van de mayor a menor y no se parten en el meridiano 180", () => {
        const f = new Focos();
        for (let i = 0; i < 30; i++) f.pon(-17 + (i % 3) * 0.2, i % 2 ? 179.9 : -179.9, M - 60 - i, 10 + i, N20, 2);
        for (let i = 0; i < 12; i++) f.pon(8.1, 20.1 + i * 0.05, M - 200, 5, N21, 2);
        const z = zonas(resumir(f, M));
        expect(z.map((x) => x.n)).toEqual([30, 12]);
        expect(Math.abs(z[0]!.lo)).toBeGreaterThan(179.5);
        expect(z[0]!.p).toBe(39);
        expect(M - z[0]!.u).toBeLessThanOrEqual(70);
        expect(z[1]!.d).toMatch(/ km de .+, .+$/);
    });
});

test.describe("el paquete que lee la web", () => {
    const r = () => resumir(leerFirms(texto("firms-n20.csv"), M), M, 48);

    test("cada cuadro sale igual que entró, y el que no tiene focos es null", () => {
        const x = r();
        const p = desempaca(empaca(x));
        for (const [k, cuadros] of x.niveles.entries()) for (const [c, o] of cuadros) expect(JSON.parse(gunzipSync(p(`${k}-${c}`)!).toString())).toEqual(o);
        expect(p("3-0-0")).toBeNull();
        expect(p("constructor")).toBeNull();
    });

    test("un paquete cortado se rechaza al abrirlo", () => {
        const b = empaca(r());
        for (const n of [0, 3, 40, b.length - 1]) expect(() => desempaca(b.subarray(0, n))).toThrow();
    });

    test("solo se piden cuadros que pueden existir", () => {
        for (const s of ["0-0-0", "1-8-17", "2-35-71", "3-71-143"]) expect(cuadroPosible(s), s).toBe(true);
        for (const s of ["0-0-1", "0-1-0", "1-9-0", "3-72-0", "4-0-0", "1-0", "../x", "1--1-0", "1-0-0/..", ""]) expect(cuadroPosible(s), s).toBe(false);
    });

    test("un índice de otra forma no se usa", () => {
        for (const s of ["{}", "null", "[]", '{"v":"../../x"}', "<html>"]) expect(() => leeIndice(s), s).toThrow();
    });
});

/** Un archivo de FIRMS con `n` focos seguidos, el más nuevo de hace `min` minutos. */
const firms = (sat: string, n: number, min: number) => {
    const filas = Array.from({ length: n }, (_, i) => {
        const h = new Date(AHORA - (min + Math.floor(i / 50) * 10) * 60_000).toISOString();
        return `${(i % 40) + i / 1e4},${20 + (i % 30)},300,0.4,0.4,${h.slice(0, 10)},${h.slice(11, 13)}${h.slice(14, 16)},${sat},nominal,2.0NRT,290,3.5,N`;
    });
    return [texto("firms-n20.csv").split("\n")[0], ...filas].join("\n");
};
const FIRMS_BIEN = (u: string) => (u.includes("noaa-20") ? firms("N20", 1200, 200) : u.includes("noaa-21") ? firms("N21", 1200, 150) : u.includes("modis") ? firms("Aqua", 300, 300) : null);
const { octetos } = tramos("efire-n21.tramos");
const deposito = (u: string) => (u.includes("list-type") ? (u.includes("2026/12/29") ? texto("lista-efire.xml").replace(/<Size>\d+/g, `<Size>${octetos.length}`) : "<ListBucketResult></ListBucketResult>") : octetos);

test.describe("una vuelta del recolector", () => {
    test("con la NASA contestando baja tres archivos y nada más", async () => {
        const r = red((u) => FIRMS_BIEN(u) ?? 500);
        const x = await recolecta(r.p, vacio(), { ahora: reloj });
        expect(r.pedidos.length).toBe(3);
        expect(x.indice).toMatchObject({ fuente: "NASA FIRMS", respaldo: false, porque: "", faltan: [], pendientes: 0, total: 2700, hasta: M - 150 });
        expect(x.indice.zonas.length).toBe(50);
        expect(x.fallas).toEqual([]);
    });

    test("si un satélite no se puede leer, sigue lo suyo de antes, se busca en la NOAA y no se toca a los demás", async () => {
        const antes = (await recolecta(red((u) => FIRMS_BIEN(u) ?? 500).p, vacio(), { ahora: () => AHORA - 3_600_000 })).guardado;
        const r = red((u) => (u.includes("noaa-21-viirs") ? 503 : (FIRMS_BIEN(u) ?? deposito(u))));
        const x = await recolecta(r.p, antes, { ahora: reloj });
        expect(r.pedidos.filter((u) => u.includes("n20-pds"))).toEqual([]);
        expect(x.indice).toMatchObject({ fuente: "NASA FIRMS", respaldo: false, faltan: [] });
        expect(x.guardado.hechas.size).toBe(12);
        // Lo ya leído no se baja otra vez.
        const otra = red((u) => (u.includes("noaa-21-viirs") ? 503 : (FIRMS_BIEN(u) ?? deposito(u))));
        await recolecta(otra.p, x.guardado, { ahora: reloj });
        expect(otra.pedidos.filter((u) => u.endsWith(".nc"))).toEqual([]);
    });

    test("si tampoco está en la NOAA, dice cuál satélite falta", async () => {
        const x = await recolecta(red((u) => (u.includes("noaa-21") || u.includes("n21-pds") ? 503 : (FIRMS_BIEN(u) ?? 500))).p, vacio(), { ahora: reloj });
        expect(x.indice.faltan).toEqual(["NOAA-21"]);
        expect(x.fallas.join()).toContain("503");
    });

    test("con la NASA caída sigue con lo guardado y lo nuevo de la NOAA, y lo dice", async () => {
        const antes = (await recolecta(red((u) => FIRMS_BIEN(u) ?? 500).p, vacio(), { ahora: () => AHORA - 3_600_000 })).guardado;
        const x = await recolecta(red((u) => (u.includes("firms") ? 503 : deposito(u))).p, antes, { ahora: () => AHORA - 3_000_000, maxPasadas: 5 });
        expect(x.indice).toMatchObject({ respaldo: true, porque: "NASA FIRMS no contesta." });
        expect(x.indice.fuente).toContain("NOAA");
        expect(x.indice.pendientes).toBeGreaterThan(0);
        expect(x.indice.total).toBeGreaterThan(2000);
    });

    test("sin nada guardado y con la NASA caída, dice cuántas horas cubre de verdad", async () => {
        const muchas = red((u) => (u.includes("firms") ? 503 : deposito(u))).p;
        const x = await recolecta(muchas, vacio(), { ahora: () => AHORA - 3_000_000 });
        expect(x.indice).toMatchObject({ fuente: "NOAA", respaldo: true, horas: 2 });
    });

    test("sin nada que leer termina en falla: no escribe un mundo sin incendios", async () => {
        await expect(recolecta(red(() => 503).p, vacio(), { ahora: reloj })).rejects.toThrow("sin focos");
        await expect(recolecta(red(() => PAGINA_DE_ERROR).p, vacio(), { ahora: reloj })).rejects.toThrow("sin focos");
        const nada = await capaFocos(async () => { throw new Error("503"); }, new Focos(), reloj);
        expect(nada).toMatchObject({ estado: "sin-dato", datos: null, dice: SIN_DATO.focos });
        expect(nada.dice).toContain("no significa que no haya incendios");
    });

    test("lo guardado vuelve igual, y uno roto parte de cero en vez de botar la vuelta", async () => {
        const g = (await recolecta(red((u) => FIRMS_BIEN(u) ?? 500).p, vacio(), { ahora: reloj })).guardado;
        const v = leeGuardado(escribeGuardado(g));
        expect(v.firms.n).toBe(g.firms.n);
        expect([...v.firms.la.subarray(0, 50)]).toEqual([...g.firms.la.subarray(0, 50)]);
        expect([...v.firms.sat.subarray(0, v.firms.n)]).toEqual([...g.firms.sat.subarray(0, g.firms.n)]);
        expect(leeGuardado(new Uint8Array([1, 2, 3])).firms.n).toBe(0);
        expect(leeGuardado(null).hechas.size).toBe(0);
    });
});
