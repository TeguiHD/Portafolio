import { expect, test } from "@playwright/test";
import { crearModelo, lote, paso, perdida, probabilidades, escribir, type Modelo } from "../../src/modules/investigacion/aprende/red";
import { alfabeto, partir, propio, TEXTOS } from "../../src/modules/investigacion/aprende/textos";
import { plano } from "../../src/modules/investigacion/aprende/plano";
import datosComuna from "../../src/modules/juegos/comuna/comunas.json" with { type: "json" };
import { azarCon } from "../../src/modules/juegos/comun/azar";

/** «Aprende»: el transformer chico que se entrena en el navegador. Lo primero es que su gradiente sea el correcto. */
const chico = (semilla = 7) => crearModelo({ letras: 9, largo: 8, ancho: 8, cabezas: 2, capas: 2 }, azarCon(semilla));

test("el gradiente calza con el que sale de mover cada peso un poquito", () => {
    const m = chico(), x = lote([[1, 2, 3, 4, 5], [6, 7, 1, 2]], m.forma.largo); perdida(m, x, true);
    const g = m.grad.slice(), azar = azarCon(3), h = 1e-3; let peor = 0;
    for (let k = 0; k < 160; k++) { const i = Math.floor(azar() * m.pesos.length), v = m.pesos[i]; m.pesos[i] = v + h; const a = perdida(m, x, false); m.pesos[i] = v - h; const b = perdida(m, x, false); m.pesos[i] = v; const n = (a - b) / (2 * h); peor = Math.max(peor, Math.abs(n - g[i]) / Math.max(0.02, Math.abs(n) + Math.abs(g[i]))); }
    expect(peor).toBeLessThan(0.03);
});

test("al partir no sabe nada: todas las letras le parecen casi igual de probables", () => {
    const m = chico(), l = perdida(m, lote([[1, 2, 3, 4], [5, 6, 7, 8]], m.forma.largo), false);
    expect(Math.abs(l - Math.log(9))).toBeLessThan(0.25); const p = probabilidades(m, [1, 2], 1); expect(p.reduce((s, v) => s + v, 0)).toBeCloseTo(1, 4); expect(Math.max(...p)).toBeLessThan(0.3);
});

test("no mira hacia adelante: cambiar una letra futura no cambia lo que dice de las anteriores", () => {
    const m = chico(), a = probabilidades(m, [1, 2, 3], 1), antes = m.atencion(); expect(antes.length).toBe(2 * 2);
    for (const cabeza of antes) for (let i = 0; i < cabeza.length; i++) { expect(cabeza[i].length).toBe(i + 1); expect(cabeza[i].reduce((s, v) => s + v, 0)).toBeCloseTo(1, 4); }
    probabilidades(m, [1, 2, 3, 8], 1); expect(probabilidades(m, [1, 2, 3], 1)).toEqual(a);
});

test("aprende: con las comunas de Chile, en pocos pasos baja la pérdida y escribe palabras que se pueden pronunciar", () => {
    test.setTimeout(60_000);
    const t = TEXTOS.comunas, abc = alfabeto(t.lineas), datos = partir(t.lineas, abc, azarCon(1)), azar = azarCon(5), m = crearModelo({ letras: abc.length, largo: 24, ancho: 32, cabezas: 4, capas: 1 }, azar);
    const mide = (l: number[][]) => perdida(m, lote(l.slice(0, 32), m.forma.largo), false), antes = mide(datos.prueba);
    for (let i = 0; i < 200; i++) paso(m, lote(Array.from({ length: 12 }, () => datos.entrena[Math.floor(azar() * datos.entrena.length)]), m.forma.largo), 0.006 * Math.min(1, (i + 1) / 40));
    const despues = mide(datos.prueba); expect(antes).toBeGreaterThan(3.2); expect(despues).toBeLessThan(2.5);
    const salen = Array.from({ length: 60 }, () => escribir(m, abc, "", 0.8, azar)); expect(salen.filter((s) => s.length >= 3 && s.length <= 24).length).toBeGreaterThan(48);
    // Casi nunca junta cuatro consonantes: al azar pasaría a cada rato.
    expect(salen.filter((s) => /[^aeiouáéíóúü ]{4}/i.test(s)).length).toBeLessThan(8); expect(escribir(m, abc, "San ", 0.7, azar)).toMatch(/^San /i);
});

test("los textos: cada uno trae lo suficiente, sin repetidos ni rarezas, y se separa una parte para la prueba", () => {
    for (const t of Object.values(TEXTOS)) { const abc = alfabeto(t.lineas); expect(t.lineas.length, t.nombre).toBeGreaterThan(80); expect(abc.length, t.nombre).toBeLessThan(60); expect(new Set(t.lineas).size, t.nombre).toBe(t.lineas.length); const d = partir(t.lineas, abc, azarCon(2)); expect(d.prueba.length / (d.prueba.length + d.entrena.length)).toBeCloseTo(0.1, 1); }
});

test("las comunas son las mismas del juego", () => {
    expect([...TEXTOS.comunas.lineas].sort()).toEqual(datosComuna.comunas.map((c) => c.n.toLowerCase()).sort());
});

test("un texto propio se limpia, se corta en líneas y se rechaza si es muy poco", () => {
    expect(propio("hola\nchao")).toBeNull(); const t = propio(Array.from({ length: 30 }, (_, i) => `Línea ${i} <b>con</b> cosas 😀`).join("\n"))!;
    expect(t.lineas.length).toBe(30); expect(t.lineas[3]).toBe("línea 3 b con b cosas"); expect(alfabeto(t.lineas).every((c) => c.length <= 1)).toBe(true);
    // Un solo párrafo se separa por frases, y ninguna se pasa de la ventana del modelo.
    const p = propio(Array.from({ length: 25 }, (_, i) => `Esta es la frase número ${i} y sigue ${"muy ".repeat(20)}larga.`).join(" "))!; expect(p.lineas.length).toBe(25); expect(Math.max(...p.lineas.map((l) => l.length))).toBeLessThan(p.largo + 1);
});

test("el mapa de las letras: dos ejes, centrado y siempre dentro del cuadro", () => {
    const m: Modelo = chico(), p = plano(m.pesos.subarray(0, 9 * 8), 9, 8); expect(p.length).toBe(9); for (const [x, y] of p) { expect(Math.abs(x)).toBeLessThanOrEqual(1); expect(Math.abs(y)).toBeLessThanOrEqual(1); } expect(Math.max(...p.map(([x]) => Math.abs(x)))).toBeCloseTo(1, 5);
});
