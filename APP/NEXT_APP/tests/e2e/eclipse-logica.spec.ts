import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { eclipse, enElBorde, km, tapa, vistaEn } from "../../src/modules/eclipse/cuenta";
import { abrir, calendario, dura, enChile, hora, punos, rumbo, type Fila } from "../../src/modules/eclipse/texto";
import lista from "../../src/modules/eclipse/datos/lugares.json" with { type: "json" };
import muestra from "./muestras/eclipse.json" with { type: "json" };

/** Lo que dice /eclipse contra cuentas hechas por otros caminos. Cómo se hicieron: scripts/eclipse. */
const DIA = Date.UTC(2027, 1, 6), sitios = abrir(lista as unknown as Fila[]), de = (clave: string) => sitios.find((s) => s.clave === clave)!;

test("las horas, lo tapado y hacia dónde mirar calzan con Skyfield", () => {
    const peor = { hora: 0, anillo: 0, tapado: 0, altura: 0, azimut: 0 }, sube = (k: keyof typeof peor, x: number) => { peor[k] = Math.max(peor[k], Math.abs(x)); };
    for (const [la, lo, a, m, b, q, tapado, altura, azimut] of muestra.cielo as [number, number, number, number, number, [number, number] | null, number, number, number][]) {
        const e = eclipse({ la, lo })!, s = (ms: number) => (ms - DIA) / 1000;
        sube("hora", s(e.empieza) - a); sube("hora", s(e.maximo) - m); sube("hora", s(e.termina) - b); sube("tapado", e.vista.tapado * 100 - tapado); sube("altura", e.vista.altura - altura); sube("azimut", ((e.vista.azimut - azimut + 540) % 360) - 180);
        expect(!!e.anillo, `anillo en ${la}, ${lo}`).toBe(q !== null); if (e.anillo && q) { sube("anillo", s(e.anillo.desde) - q[0]); sube("anillo", s(e.anillo.hasta) - q[1]); }
    }
    expect(muestra.cielo.length).toBeGreaterThan(100);
    expect(peor.hora).toBeLessThan(0.1); expect(peor.anillo).toBeLessThan(1); expect(peor.tapado).toBeLessThan(0.2); expect(peor.altura).toBeLessThan(0.1); expect(peor.azimut).toBeLessThan(0.01);
});

test("la franja y la duración del anillo calzan con la tabla de la NASA", () => {
    let peor = 0, mal = 0;
    for (const [, nLa, nLo, sLa, sLo, cLa, cLo, dura] of muestra.nasa as [number, number, number, number, number, number, number, number][]) {
        const e = eclipse({ la: cLa, lo: cLo })!; peor = Math.max(peor, Math.abs((e.anillo!.hasta - e.anillo!.desde) / 1000 - dura));
        // Tres centésimas de grado, unos 3 km: hacia adentro de cada borde hay anillo y hacia afuera no.
        for (const [la, lo, h] of [[nLa, nLo, 1], [sLa, sLo, -1]] as const) { if (!eclipse({ la: la - h * 0.03, lo })?.anillo) mal++; if (eclipse({ la: la + h * 0.03, lo })?.anillo) mal++; }
    }
    expect(muestra.nasa.length).toBe(111); expect(peor).toBeLessThan(0.2); expect(mal).toBe(0);
});

test("el dibujo muerde el Sol por el lado que corresponde en ese lugar", () => {
    let peor = 0; for (const [la, lo, ms, dx, dy] of muestra.lado as [number, number, number, number, number][]) { const v = vistaEn({ la, lo }, ms); peor = Math.max(peor, Math.hypot(v.dx - dx, v.dy - dy)); }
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
    expect(de("isla-de-pascua").resta).toBe(5); expect(de("santiago").resta).toBe(3); expect(de("castro").nombre).toBe("Castro");
    expect(sitios.filter((s) => enChile(s.grupo!) && eclipse(s)!.anillo).length).toBe(14);
});

test("los lugares junto al borde de la franja quedan marcados", () => {
    const [, nLa, nLo] = muestra.nasa[60] as [number, number, number]; expect(enElBorde({ la: nLa - 0.01, lo: nLo })).toBe(true); expect(enElBorde({ la: nLa + 0.01, lo: nLo })).toBe(true);
    expect(enElBorde({ la: nLa + 0.5, lo: nLo })).toBe(false); expect(enElBorde(de("santiago"))).toBe(false);
});

test("las horas, las duraciones y las alturas se dicen bien", () => {
    const e = eclipse(de("castro"))!; expect(hora(e.maximo, 3)).toBe("11:52"); expect(hora(e.anillo!.desde, 3, true)).toBe("11:49:57"); expect(dura(e.anillo!.hasta - e.anillo!.desde)).toBe("4\u00a0min\u00a027\u00a0s");
    expect(dura(60_000)).toBe("1\u00a0min"); expect(dura(9_400)).toBe("9\u00a0s"); expect(hora(DIA + 1000, 5)).toBe("19:00");
    expect(rumbo(0)).toBe("norte"); expect(rumbo(359)).toBe("norte"); expect(rumbo(58)).toBe("noreste"); expect(rumbo(270)).toBe("oeste");
    expect(punos(66)).toBe("seis puños y medio"); expect(punos(10)).toBe("un puño"); expect(punos(3)).toBe("medio puño");
    expect(km(de("santiago"), de("valparaiso"))).toBeGreaterThan(90); expect(km(de("santiago"), de("valparaiso"))).toBeLessThan(110);
});

test("el evento del calendario cumple la norma y avisa del cuidado de los ojos", () => {
    const s = de("mar-del-plata"), texto = calendario(s, eclipse(s)!, new Date(Date.UTC(2026, 11, 30, 12))), renglones = texto.split("\r\n");
    for (const r of renglones) expect(new TextEncoder().encode(r).length, r).toBeLessThanOrEqual(75);
    const junto = texto.replace(/\r\n /g, ""); expect(junto).toContain("DTSTART:20270206T134500Z"); expect(junto).toContain("DTEND:20270206T171000Z"); expect(junto).toContain("DTSTAMP:20261230T120000Z");
    expect(junto).toContain("LOCATION:Mar del Plata"); expect(junto).toContain("tampoco durante el anillo"); expect(junto).toContain("URL:https://devnico.cl/eclipse#mar-del-plata"); expect(renglones.filter((r) => r.startsWith("BEGIN:")).length).toBe(renglones.filter((r) => r.startsWith("END:")).length);
    expect(junto).not.toMatch(/DESCRIPTION:.*[^\\],/);
});

test("el archivo CSV dice lo mismo que la página", () => {
    const csv = readFileSync("public/eclipse/eclipse-2027.csv", "utf8"), filas = csv.replace(/^\uFEFF/, "").trim().split(/\r?\n/); expect(filas.length).toBe(sitios.length + 1);
    sitios.forEach((s, i) => {
        const e = eclipse(s)!, c = filas[i + 1]!.split(";").map((x) => x.replace(/^"|"$/g, "")); expect(c[0]).toBe(s.nombre); expect(c[4]).toBe(hora(e.empieza, s.resta, true)); expect(c[5]).toBe(hora(e.maximo, s.resta, true));
        expect(c[7]).toBe((e.vista.tapado * 100).toFixed(1).replace(".", ",")); expect(c[8]).toBe(e.anillo ? hora(e.anillo.desde, s.resta, true) : ""); expect(c[12]).toBe(s.conSol === null ? "" : s.conSol.toFixed(1).replace(".", ","));
    });
});
