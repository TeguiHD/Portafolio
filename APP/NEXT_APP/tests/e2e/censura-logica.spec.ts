import { expect, test } from "@playwright/test";
import { agrandar, ajustar, azarFijo, azarSeguro, buscarTexto, cubierto, datosSensibles, ladoBloque, mezclar, unir, type Palabra } from "../../src/lib/tools/censura";

/** Censurar una imagen (src/lib/tools/censura.ts): qué texto leído es un dato y dónde queda tapado. */
/** Una línea leída: cada palabra ocupa 10 px por letra y un espacio de 10. */
const linea = (t: string, y = 0): Palabra[] => { let x = 0; return t.split(" ").map((texto) => { const p = { texto, x, y, w: texto.length * 10, h: 20 }; x += p.w + 10; return p; }); };
const que = (t: string) => datosSensibles([linea(t)]).map((h) => h.que);
const tapado = (t: string) => { const l = linea(t), c = datosSensibles([l]).map((h) => h.caja); return l.filter((p) => c.some((q) => cubierto(p, q) > 0.99)).map((p) => p.texto).join(" "); };

test("reconoce cada dato y tapa justo sus palabras", () => {
    const casos: [string, string, string][] = [
        ["RUT 12.345.678-5 vigente", "RUT", "12.345.678-5"], ["RUN 7.654.321 - K", "RUT", "7.654.321 - K"], ["12345678-5", "RUT", "12345678-5"],
        ["Fono +56 9 1234 5678 casa", "Teléfono", "+56 9 1234 5678"], ["llama al 912345678", "Teléfono", "912345678"], ["oficina +56 2 2345 6789", "Teléfono", "+56 2 2345 6789"], ["(+56) 9 8765 4321", "Teléfono", "(+56) 9 8765 4321"],
        ["escribe a ana.perez@correo.cl hoy", "Correo", "ana.perez@correo.cl"], ["tarjeta 4111 1111 1111 1111 débito", "Tarjeta", "4111 1111 1111 1111"], ["patente BBCL·23 roja", "Patente", "BBCL·23"], ["auto BB CL 23", "Patente", "BB CL 23"], ["camioneta AB-12-34", "Patente", "AB-12-34"],
        ["vive en Calle Las Flores 1234, depto 56 desde", "Dirección", "Calle Las Flores 1234, depto 56"], ["Av. Libertador Bernardo O'Higgins 1058 Santiago", "Dirección", "Av. Libertador Bernardo O'Higgins 1058"],
        ["Cuenta 00123456789 vista", "Número largo", "00123456789"], ["Documento 123.456.789 emitido", "Número de documento", "123.456.789"],
    ];
    for (const [texto, tipo, palabras] of casos) { expect(que(texto), texto).toEqual([tipo]); expect(tapado(texto), texto).toBe(palabras); }
});

test("lo que no es un dato queda a la vista", () => {
    for (const t of ["Total $1.250.000 a pagar", "Transferencia por $123.456.789 pesos", "23-12-2026 a las 17:45", "Ley 21.561 de 2023", "Boleta 45.678 del 12", "Camino al sur", "Feliz Navidad 2026", "Tel de la tienda", "Pan 1.500 leche 990"]) expect(que(t), t).toEqual([]);
});

test("los errores típicos del lector no esconden un dato", () => {
    expect(que("RUT 12.3O5.678-5")).toEqual(["RUT"]); expect(que("fono 9 l234 5678")).toEqual(["Teléfono"]); expect(que("fono 9 1234 56I8")).toEqual(["Teléfono"]); expect(que("RUT 12.345.678-9")).toEqual(["RUT"]);
    // Sin guion solo vale si el dígito verificador calza.
    expect(que("12.345.6785")).toEqual(["RUT"]); expect(que("12.345.6784")).toEqual([]);
});

test("el lector confunde la arroba con una Q o una O: el correo se tapa igual", () => {
    for (const t of ["francisca Qejemplo.cl", "francisca QOejemplo.cl", "francisca Oejemplo.cl", "ana.perez©correo.com", "franciscaQejemplo.cl"]) expect(que(t), t).toEqual(["Correo"]);
    expect(datosSensibles([linea("francisca Qejemplo.cl")])[0]!.caja.w).toBe(210);
    for (const t of ["Que ejemplo. Claro", "visita ejemplo.cl", "Quillota.", "O el lunes. Comen", "ver Quilpué.cl"]) expect(que(t), t).toEqual([]);
});

test("varios datos en una línea, cada uno con su caja, y sin leer dos veces el mismo", () => {
    const h = datosSensibles([linea("Ana 12.345.678-5 912345678 ana@x.cl"), linea("nada aquí", 40), linea("RUT 9.876.543-3", 80)]); expect(h.map((x) => x.que)).toEqual(["Correo", "RUT", "Teléfono", "RUT"]); expect(h.at(-1)!.caja).toEqual({ x: 40, y: 80, w: 110, h: 20 });
    expect(datosSensibles([])).toEqual([]); expect(datosSensibles([[]])).toEqual([]);
});

test("tapar un texto: sin mirar tildes ni mayúsculas, en todas partes y con varias palabras", () => {
    const l = [linea("Francisca Ejemplo Rojas"), linea("firma: FRANCISCA ejemplo.", 40), linea("José Núñez", 80)];
    expect(buscarTexto(l, "francisca ejemplo")).toHaveLength(2); expect(buscarTexto(l, "jose nunez")).toEqual([unir(l[2]!)]); expect(buscarTexto(l, "Rojas")[0]).toEqual({ x: 180, y: 0, w: 50, h: 20 });
    // Un trozo corto no calza dentro de otra palabra; uno largo sí.
    expect(buscarTexto(l, "ro")).toEqual([]); expect(buscarTexto(l, "ejemp")).toHaveLength(2); expect(buscarTexto(l, " .. ")).toEqual([]); expect(buscarTexto(l, "Pedro")).toEqual([]);
});

test("las cajas: enteras hacia afuera, dentro de la foto y sin lados negativos", () => {
    expect(ajustar({ x: 10.7, y: 5.2, w: 4.1, h: 3 }, 100, 50)).toEqual({ x: 10, y: 5, w: 5, h: 4 }); expect(ajustar({ x: 30, y: 30, w: -20, h: -10 }, 100, 50)).toEqual({ x: 10, y: 20, w: 20, h: 10 });
    expect(ajustar({ x: -10, y: -10, w: 500, h: 500 }, 100, 50)).toEqual({ x: 0, y: 0, w: 100, h: 50 }); expect(ajustar({ x: 200, y: 0, w: 5, h: 5 }, 100, 50)).toBeNull();
    expect(cubierto({ x: 0, y: 0, w: 10, h: 10 }, agrandar({ x: 0, y: 0, w: 10, h: 10 }, 2))).toBe(1); expect(cubierto({ x: 0, y: 0, w: 10, h: 10 }, { x: 5, y: 0, w: 10, h: 10 })).toBe(0.5);
});

test("pixelar: pocos bloques, y cada copia sale con otro cambio al azar", () => {
    for (const c of [{ w: 300, h: 40 }, { w: 200, h: 260 }, { w: 20, h: 12 }]) { const l = ladoBloque({ x: 0, y: 0, ...c }, 1400, 900); expect(Math.min(c.w, c.h) / l).toBeLessThanOrEqual(7); expect(l).toBeGreaterThanOrEqual(1400 / 90); }
    const gris = () => new Uint8ClampedArray(Array.from({ length: 64 }, (_, i) => (i % 4 === 3 ? 0 : 128))), a = gris(), b = gris(), c = gris(); mezclar(a, azarFijo(3)); mezclar(b, azarFijo(3)); mezclar(c, azarSeguro());
    expect([...a]).toEqual([...b]); expect([...a]).not.toEqual([...c]); for (const x of [a, c]) for (let i = 0; i < 64; i++) if (i % 4 === 3) expect(x[i]).toBe(255); else expect(Math.abs(x[i]! - 128)).toBeLessThanOrEqual(15);
});
