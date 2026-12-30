import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { alFilo, ECLIPSES, enLugar, FEBRERO, girada, km, lunaSobre, pasoEn, proximos, ruta, sombraEn, tapa, vistaEn, type DeLuna, type DeSol, type Lugar, type Punto } from "../../src/modules/eclipse/cuenta";
import { grandes } from "../../src/modules/eclipse/Grandes";
import { abrir, calendario, delEnlace, dura, enChile, enlace, fechaCorta, fechaLarga, hora, masCercano, punos, resumen, rumbo, tramo, type Fila } from "../../src/modules/eclipse/texto";
import lista from "../../src/modules/eclipse/datos/lugares.json" with { type: "json" };
import muestra from "./muestras/eclipse.json" with { type: "json" };
import otras from "./muestras/eclipses.json" with { type: "json" };

/** Lo que dice /eclipse contra cuentas hechas por otros caminos. Cómo se hicieron: scripts/eclipse. */
const eclipse = (l: Lugar) => enLugar(FEBRERO, l), POR = new Map(ECLIPSES.map((e) => [e.clave, e])), STGO = "America/Santiago";
const DIA = Date.UTC(2027, 1, 6), sitios = abrir(lista as unknown as Fila[]), de = (clave: string) => sitios.find((s) => s.clave === clave)!;

test("las horas, lo tapado y hacia dónde mirar calzan con Skyfield", () => {
    const peor = { hora: 0, anillo: 0, tapado: 0, altura: 0, azimut: 0 }, sube = (k: keyof typeof peor, x: number) => { peor[k] = Math.max(peor[k], Math.abs(x)); };
    for (const [la, lo, a, m, b, q, tapado, altura, azimut] of muestra.cielo as [number, number, number, number, number, [number, number] | null, number, number, number][]) {
        const e = eclipse({ la, lo })!, s = (ms: number) => (ms - DIA) / 1000;
        sube("hora", s(e.empieza) - a); sube("hora", s(e.maximo) - m); sube("hora", s(e.termina) - b); sube("tapado", e.vista.tapado * 100 - tapado); sube("altura", e.vista.altura - altura); sube("azimut", ((e.vista.azimut - azimut + 540) % 360) - 180);
        expect(!!e.centro, `anillo en ${la}, ${lo}`).toBe(q !== null); if (e.centro && q) { sube("anillo", s(e.centro.desde) - q[0]); sube("anillo", s(e.centro.hasta) - q[1]); }
    }
    expect(muestra.cielo.length).toBeGreaterThan(100);
    expect(peor.hora).toBeLessThan(0.1); expect(peor.anillo).toBeLessThan(1); expect(peor.tapado).toBeLessThan(0.2); expect(peor.altura).toBeLessThan(0.1); expect(peor.azimut).toBeLessThan(0.01);
});

test("la franja y la duración del anillo calzan con la tabla de la NASA", () => {
    let peor = 0, mal = 0;
    for (const [, nLa, nLo, sLa, sLo, cLa, cLo, dura] of muestra.nasa as [number, number, number, number, number, number, number, number][]) {
        const e = eclipse({ la: cLa, lo: cLo })!; peor = Math.max(peor, Math.abs((e.centro!.hasta - e.centro!.desde) / 1000 - dura));
        // Tres centésimas de grado, unos 3 km: hacia adentro de cada borde hay anillo y hacia afuera no.
        for (const [la, lo, h] of [[nLa, nLo, 1], [sLa, sLo, -1]] as const) { if (!eclipse({ la: la - h * 0.03, lo })?.centro) mal++; if (eclipse({ la: la + h * 0.03, lo })?.centro) mal++; }
    }
    expect(muestra.nasa.length).toBe(111); expect(peor).toBeLessThan(0.2); expect(mal).toBe(0);
});

test("el dibujo muerde el Sol por el lado que corresponde en ese lugar", () => {
    let peor = 0; for (const [la, lo, ms, dx, dy] of muestra.lado as [number, number, number, number, number][]) { const v = vistaEn(FEBRERO, { la, lo }, ms); peor = Math.max(peor, Math.hypot(v.dx - dx, v.dy - dy)); }
    expect(peor).toBeLessThan(0.005);
});

test("lo tapado va de nada a todo sin saltos", () => {
    expect(tapa(2, 1)).toBe(0); expect(tapa(0, 0.9)).toBeCloseTo(0.81, 9); expect(tapa(0.05, 1.05)).toBe(1); expect(tapa(1, 1)).toBeCloseTo(0.391, 3);
    let antes = tapa(0, 0.93); for (let s = 0; s <= 2; s += 0.01) { const x = tapa(s, 0.93); expect(x).toBeLessThanOrEqual(antes + 1e-12); expect(antes - x).toBeLessThan(0.02); antes = x; }
});

test("fuera de donde llega la sombra, o de noche, no hay eclipse", () => {
    expect(eclipse({ la: 40.4, lo: -3.7 })).toBeNull(); expect(eclipse({ la: -33.9, lo: 151.2 })).toBeNull();
    // Desde África el Sol se pone a mitad del eclipse: termina cuando se esconde.
    const alla = eclipse({ la: 6.5, lo: 3.4 })!; expect(alla.pone === null || alla.pone <= alla.termina).toBe(true);
});

test("la lista: las 346 comunas, cada una con su clave, y todas con eclipse", () => {
    expect(sitios.filter((s) => enChile(s.grupo!)).length).toBe(346); expect(new Set(sitios.map((s) => s.clave)).size).toBe(sitios.length);
    for (const s of sitios) { expect(s.clave, s.nombre).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/); expect(eclipse(s), s.nombre).not.toBeNull(); if (s.conSol !== null) { expect(s.conSol).toBeGreaterThanOrEqual(0); expect(s.conSol).toBeLessThanOrEqual(10); } }
    expect(de("isla-de-pascua").zona).toBe("Pacific/Easter"); expect(de("santiago").zona).toBe(STGO); expect(de("coyhaique").zona).toBe("America/Punta_Arenas"); expect(de("castro").nombre).toBe("Castro");
    expect(sitios.filter((s) => enChile(s.grupo!) && eclipse(s)!.centro).length).toBe(14);
});

test("los lugares junto al borde de la franja quedan marcados", () => {
    const [, nLa, nLo] = muestra.nasa[60] as [number, number, number]; expect(alFilo(FEBRERO, { la: nLa - 0.01, lo: nLo })).toBe(true); expect(alFilo(FEBRERO, { la: nLa + 0.01, lo: nLo })).toBe(true);
    expect(alFilo(FEBRERO, { la: nLa + 0.5, lo: nLo })).toBe(false); expect(alFilo(FEBRERO, de("santiago"))).toBe(false);
});

test("las horas, las duraciones y las alturas se dicen bien", () => {
    const e = eclipse(de("castro"))!; expect(hora(e.maximo, STGO)).toBe("11:52"); expect(hora(e.centro!.desde, STGO, true)).toBe("11:49:57"); expect(dura(e.centro!.hasta - e.centro!.desde)).toBe("4\u00a0min\u00a027\u00a0s");
    expect(dura(60_000)).toBe("1\u00a0min"); expect(dura(9_400)).toBe("9\u00a0s"); expect(hora(DIA + 1000, "Pacific/Easter")).toBe("19:00");
    expect(rumbo(0)).toBe("norte"); expect(rumbo(359)).toBe("norte"); expect(rumbo(58)).toBe("noreste"); expect(rumbo(270)).toBe("oeste");
    expect(punos(66)).toBe("seis puños y medio"); expect(punos(10)).toBe("un puño"); expect(punos(3)).toBe("medio puño");
    expect(km(de("santiago"), de("valparaiso"))).toBeGreaterThan(90); expect(km(de("santiago"), de("valparaiso"))).toBeLessThan(110);
});

test("el evento del calendario cumple la norma y avisa del cuidado de los ojos", () => {
    const s = de("mar-del-plata"), texto = calendario(s, eclipse(s)!, FEBRERO, new Date(Date.UTC(2026, 11, 30, 12))), renglones = texto.split("\r\n");
    for (const r of renglones) expect(new TextEncoder().encode(r).length, r).toBeLessThanOrEqual(75);
    const junto = texto.replace(/\r\n /g, ""); expect(junto).toContain("DTSTART:20270206T134500Z"); expect(junto).toContain("DTEND:20270206T171000Z"); expect(junto).toContain("DTSTAMP:20261230T120000Z");
    expect(junto).toContain("LOCATION:Mar del Plata"); expect(junto).toContain("El anillo dura 7\u00a0min"); expect(junto).toContain("ISO 12312-2"); expect(junto).toContain("URL:https://devnico.cl/eclipse#mar-del-plata"); expect(renglones.filter((r) => r.startsWith("BEGIN:")).length).toBe(renglones.filter((r) => r.startsWith("END:")).length);
    expect(junto).not.toMatch(/DESCRIPTION:.*[^\\],/);
});

test("el archivo CSV dice lo mismo que la página", () => {
    const csv = readFileSync("public/eclipse/eclipse-2027.csv", "utf8"), filas = csv.replace(/^\uFEFF/, "").trim().split(/\r?\n/); expect(filas.length).toBe(sitios.length + 1);
    sitios.forEach((s, i) => {
        const e = eclipse(s)!, c = filas[i + 1]!.split(";").map((x) => x.replace(/^"|"$/g, "")); expect(c[0]).toBe(s.nombre); expect(c[4]).toBe(hora(e.empieza, s.zona, true)); expect(c[5]).toBe(hora(e.maximo, s.zona, true));
        expect(c[7]).toBe((e.vista.tapado * 100).toFixed(1).replace(".", ",")); expect(c[8]).toBe(e.centro ? hora(e.centro.desde, s.zona, true) : ""); expect(c[12]).toBe(s.conSol === null ? "" : s.conSol.toFixed(1).replace(".", ","));
    });
});

test("de 2027 a 2075 están los mismos eclipses y del mismo tipo que en el catálogo de la NASA", () => {
    const T = { T: "total", A: "anular", H: "híbrido", P: "parcial", N: "penumbral" } as const;
    for (const de of ["sol", "luna"] as const) expect(ECLIPSES.filter((e) => e.de === de).map((e) => `${e.clave} ${e.tipo}`)).toEqual((otras.nasa[de] as [string, string][]).map(([c, t]) => `${c} ${T[t[0] as keyof typeof T]}`));
    expect(ECLIPSES.length).toBe(222);
});

test("en cualquier lugar y año, las horas y lo tapado calzan con Skyfield", () => {
    let hora = 0, centro = 0, tapado = 0; const s = (a: number, b: number) => Math.abs(a / 1000 - b);
    for (const [c, la, lo, a, b, q, t] of otras.sol as [string, number, number, number, number, [number, number] | null, number][]) {
        const v = enLugar(POR.get(c) as DeSol, { la, lo })!; hora = Math.max(hora, s(v.empieza, a), s(v.termina, b)); tapado = Math.max(tapado, Math.abs(v.vista.tapado * 100 - t));
        expect(!!v.centro, `${c} ${la} ${lo}`).toBe(!!q); if (q) centro = Math.max(centro, s(v.centro!.desde, q[0]), s(v.centro!.hasta, q[1]));
    }
    for (const [c, la, lo, parcial, total] of otras.luna as [string, number, number, [number, number] | null, [number, number] | null][]) {
        const v = enLugar(POR.get(c) as DeLuna, { la, lo })!; for (const [n, m] of [["parcial", parcial], ["total", total]] as const) { const f = v.fases.find((x) => x.fase === n); expect(!!f, `${c} ${n}`).toBe(!!m); if (f && m) hora = Math.max(hora, s(f.desde, m[0]), s(f.hasta, m[1])); }
    }
    expect(hora).toBeLessThan(0.2); expect(centro).toBeLessThan(0.2); expect(tapado).toBeLessThan(0.1);
    expect((otras.seVe as [string, number, number, boolean][]).filter(([c, la, lo, ve]) => !!enLugar(POR.get(c)!, { la, lo }) !== ve)).toEqual([]);
});

test("el centro de la franja pasa por donde dicen las tablas de la NASA", () => {
    // Con el giro de la Tierra que suponía cada tabla: distancia de cada punto suyo a la línea de aquí.
    const G = Math.PI / 180; let peor = 0, filas = 0;
    for (const [c, r] of Object.entries(otras.rutas)) {
        const linea = ruta(girada(POR.get(c) as DeSol, r.dt), 500)!.pasos;
        for (const [[la, lo]] of r.filas as [Punto, number][]) {
            let d = Infinity; const xy = (p: Lugar): [number, number] => [(((p.lo - lo + 540) % 360) - 180) * Math.cos(la * G) * 111.32, (p.la - la) * 111.2];
            for (let i = 1; i < linea.length; i++) { const [ax, ay] = xy(linea[i - 1]!), [bx, by] = xy(linea[i]!); if (Math.abs(ax - bx) > 3000) continue; const w = Math.max(0, Math.min(1, -(ax * (bx - ax) + ay * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1))); d = Math.min(d, Math.hypot(ax + w * (bx - ax), ay + w * (by - ay))); }
            peor = Math.max(peor, d); filas++;
        }
    }
    expect(filas).toBeGreaterThan(90); expect(peor).toBeLessThan(1.5);
});

test("la sombra del mapa cubre justo los lugares donde se ve", () => {
    const dentro = (la: number, lo: number, ts: Punto[][]) => ts.reduce((si, t) => { let x = false; for (let i = 0, j = t.length - 1; i < t.length; j = i++) { const [a, b] = t[i]!, [c, d] = t[j]!; if (a > la !== c > la && lo < ((d - b) * (la - a)) / (c - a) + b) x = !x; } return si !== x; }, false);
    const e = POR.get("2064-08-12") as DeSol; let mal = 0, n = 0;
    for (const h of [-1, 0, 1]) { const ms = e.maximo + h * 3_600_000, p = sombraEn(e, ms)!.penumbra; for (let la = -80; la <= 80; la += 7) for (let lo = -177; lo < 180; lo += 9) { const v = vistaEn(e, { la, lo }, ms); if (Math.abs(v.altura) < 2) continue; for (const x of p) { if (Math.abs(v.tapado * 100 - x.tapado) < 2) continue; n++; if (dentro(la, lo, x.trozos) !== (v.altura > 0 && v.tapado * 100 > x.tapado)) mal++; } } }
    expect(n).toBeGreaterThan(3000); expect(mal).toBe(0);
    const l = POR.get("2029-06-26") as DeLuna, m = lunaSobre(l, l.maximo); for (let la = -80; la <= 80; la += 10) for (let lo = -175; lo < 180; lo += 10) { const v = vistaEn(l, { la, lo }, l.maximo); if (Math.abs(v.altura) > 2) expect(dentro(la, lo, m.trozos), `${la} ${lo}`).toBe(v.altura > 0); }
});

test("los que vienen en Santiago, con la hora y el día de su reloj", () => {
    const s = de("santiago"), l = proximos(s, Date.UTC(2026, 11, 30), 6, ({ visto: v }) => v.clase !== "penumbral" && v.vista.tapado >= 0.01);
    expect(l.map(({ eclipse: e, visto: v }) => `${fechaCorta(e.maximo, s.zona)}, ${hora(v.mejor, s.zona)}: ${resumen(v)}`.replaceAll("\u00a0", " "))).toEqual(["6 feb 2027, 12:05: El Sol, 62 %", "12 ene 2028, 01:13: La Luna, 2 %", "26 ene 2028, 10:45: El Sol, 5 %", "25 jun 2029, 23:22: La Luna entera", "20 dic 2029, 20:48: La Luna, 54 %", "9 may 2032, 07:56: El Sol, 5 %"]);
    expect(fechaLarga(FEBRERO.maximo, s.zona)).toBe("sábado 6 de febrero de 2027");
    // La Luna del 20 de diciembre de 2029 sale ya mordida: lo que se ve parte ahí.
    const v = l[4]!.visto; expect(v.sale).not.toBeNull(); expect(tramo(v)[0]).toBe(v.sale); expect(tramo(v)[1]).toBeGreaterThan(v.sale!);
});

test("las comunas que cruza cada franja, sin contar las que quedan en el borde", () => {
    const g = grandes(sitios), x = (c: string) => g.find((y) => y.e.clave === c)!;
    expect(g.map((y) => `${y.e.clave} ${y.clase}`)).toEqual(["2027-02-06 anular", "2034-09-12 anular", "2048-12-05 total", "2057-12-26 total", "2061-10-13 anular", "2064-08-12 total", "2071-03-31 anular", "2073-08-03 total", "2075-01-16 total"]);
    expect(x("2064-08-12").lugares.map((s) => s.nombre)).toEqual(["Santiago", "Valparaíso", "Viña del Mar"]);
    const stgo = enLugar(x("2064-08-12").e, de("santiago"))!; expect(stgo.clase).toBe("total"); expect(dura(stgo.centro!.hasta - stgo.centro!.desde)).toBe("2\u00a0min\u00a041\u00a0s");
    expect(alFilo(x("2075-01-16").e, de("la-serena"))).toBe(true); expect(alFilo(x("2064-08-12").e, de("santiago"))).toBe(false);
    expect(masCercano(FEBRERO, de("santiago"), sitios)!.s.nombre).toBeTruthy(); expect(pasoEn(x("2064-08-12").e, x("2064-08-12").e.maximo)!.clase).toBe("total");
});

test("la dirección guarda el eclipse y el lugar, y los enlaces de antes siguen sirviendo", () => {
    expect(enlace("2027-02-06", "castro")).toBe("castro"); expect(enlace("2064-08-12", "santiago")).toBe("2064-08-12-santiago"); expect(enlace("2064-08-12", "")).toBe("2064-08-12"); expect(enlace("2027-02-06", "")).toBe("2027-02-06");
    expect(delEnlace("castro")).toEqual({ eclipse: "2027-02-06", lugar: "castro" }); expect(delEnlace("2064-08-12-vina-del-mar")).toEqual({ eclipse: "2064-08-12", lugar: "vina-del-mar" }); expect(delEnlace("2064-08-12")).toEqual({ eclipse: "2064-08-12", lugar: null }); expect(delEnlace("")).toEqual({ eclipse: null, lugar: null });
});
