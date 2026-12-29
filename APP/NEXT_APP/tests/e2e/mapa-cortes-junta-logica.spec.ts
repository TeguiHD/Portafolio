import { expect, test } from "@playwright/test";
import { corte, type Parte } from "../../src/modules/mapa/cortes/base";
import { FUENTES } from "../../src/modules/mapa/cortes/fuentes";
import { anota, junta, plazo, toca, TOPE, type Guardado } from "../../src/modules/mapa/cortes/junta";
import { leeCortes } from "../../src/modules/mapa/cortes/tipos-mundo";
import type { Corte } from "../../src/modules/mapa/cortes/tipos";

/** De lo que dijo cada fuente a lo que se escribe para la web. */
const T = 29_975_000, F = FUENTES.filter((f) => ["es-dgt", "nl-ndw", "ar-rutas", "ar-pasos"].includes(f.id));
let i = 0;
const pon = (id: string, x: Partial<Parte> = {}): Corte => corte({ id, familia: id, clase: "camino", pais: id.slice(0, 2) }, { id: `c${++i}`, estado: "cortado", causa: "derrumbe", via: `A-${i}`, puntos: [[-3 - i / 10, 42]], avisado: T - 20, ...x });
const con = (...l: Corte[]): Guardado => { const g: Guardado = {}; for (const c of l) (g[c.fuente] ??= { leido: T, cambio: T - 10, huella: "x", cortes: [] }).cortes.push(c); return g; };

test("las obras y las salidas no tapan lo que pasó hoy: se cuentan aparte", () => {
    const x = junta(F, con(pon("es-dgt"), pon("es-dgt", { causa: "obra" }), pon("es-dgt", { causa: "evento" }), pon("es-dgt", { parte: "ramal" }), pon("es-dgt", { estado: "parcial", causa: "nieve" }), pon("es-dgt", { puntos: [] })), T);
    expect(x).toMatchObject({ cerrados: 1, aMedias: 1, obras: 2, sinLugar: 1, miradas: 1, paises: ["es"] });
    expect(x.lista.map((c) => c.titulo)).toEqual(["No se pasa: derrumbe", "Se pasa a medias: nieve"]);
});
test("una fuente que deja de contestar conserva lo suyo hasta su plazo; después se nombra y no parece sin cortes", () => {
    const dgt = F.find((f) => f.id === "es-dgt")!, g = con(pon("es-dgt")); expect(plazo(dgt)).toBe(60);
    expect(junta(F, g, T + 60)).toMatchObject({ cerrados: 1, miradas: 1, hasta: T });
    const x = junta(F, g, T + 61); expect(x).toMatchObject({ cerrados: 0, miradas: 0, hasta: null, paises: [] }); expect(x.caidas).toContain("la DGT");
});
test("a cada fuente se le pide a su ritmo, y la hora del cambio es la del cambio de verdad", () => {
    const f = { cada: 15 }, a = pon("es-dgt"), uno = anota(undefined, [a], null, T); expect(uno.cambio).toBe(T - 20);
    expect(toca(f, undefined, T)).toBe(true); expect(toca(f, uno, T + 10)).toBe(false); expect(toca(f, uno, T + 14)).toBe(true);
    const igual = anota(uno, [{ ...a }], T + 30, T + 30); expect(igual).toMatchObject({ leido: T + 30, cambio: T - 20 });
    expect(anota(igual, [{ ...a, estado: "parcial" }], null, T + 60).cambio).toBe(T + 60);
    expect(anota(undefined, [], T + 500, T).cambio, "una hora que todavía no llega no prueba nada").toBeNull();
});
test("una lista quieta hace más de un día se cuenta en pasado", () => {
    const g = con(pon("es-dgt")); g["es-dgt"]!.cambio = T - 2000; const [c] = junta(F, g, T).lista;
    expect(c!.titulo).toBe("Se informó que no se pasa: derrumbe"); expect(c!.nota).toContain("no sabemos si sigue");
});
test("lo que Argentina dice de sus rutas y pasos hacia Chile va aparte, aunque no traiga el punto", () => {
    const x = junta(F, con(
        pon("ar-rutas", { via: "Ruta Nacional 150", region: "San Juan", causa: null, puntos: [], detalle: "Las Flores - Arrequintin. CIERRE TOTAL" }),
        pon("ar-rutas", { via: "Ruta Nacional 150", region: "San Juan", causa: null, puntos: [], detalle: "Arrequintin - Lte. Con Chile. CIERRE TOTAL" }),
        pon("ar-rutas", { via: "Ruta Nacional 3", region: "Santa Cruz", puntos: [], detalle: "Tres Cerros - El Salado. Corte" }),
        pon("ar-pasos", { via: "Paso Cristo Redentor", region: "Mendoza", causa: null, puntos: [[-70.07, -32.82]] }),
        pon("ar-pasos", { via: "Paso Clorinda", region: "Formosa", causa: null, puntos: [[-57.7, -25.2]] }),
        pon("ar-pasos", { via: "Paso La Quiaca", region: "Jujuy", causa: null, puntos: [[-65.6, -22.1]] }),
    ), T);
    expect(x.aChile.map((c) => c.lugar).sort()).toEqual(["Paso Cristo Redentor, Mendoza", "Ruta Nacional 150, San Juan, Arrequintin a límite con Chile"]);
});
test("de una protesta sale el corte y nunca el texto de la fuente", () => {
    const s = JSON.stringify(junta(F, con(pon("es-dgt", { causa: "manifestacion", detalle: "Convoca la Agrupación Inventada" })), T)); expect(s).toContain("manifestación"); expect(s).not.toMatch(/Agrupación|onvoca/);
});
test("lo que se escribe se puede leer de vuelta; lo dañado o hecho a mano, no", () => {
    const x = junta(F, con(...Array.from({ length: TOPE + 50 }, () => pon("es-dgt"))), T), s = JSON.stringify(x); expect(x.lista).toHaveLength(TOPE); expect(x.cerrados).toBe(TOPE + 50); expect(leeCortes(s)).toEqual(x);
    for (const malo of ["", "{}", "null", s.slice(0, 500), s.replace('"cerrados":450', '"cerrados":-1'), s.replace('"enlace":null', '"enlace":"javascript:alert(1)"'), s.replace('"la":42', '"la":142'), s.replace(/"lista":\[/, '"lista":{"a":[')]) expect(() => leeCortes(malo), malo.slice(0, 30)).toThrow();
});
