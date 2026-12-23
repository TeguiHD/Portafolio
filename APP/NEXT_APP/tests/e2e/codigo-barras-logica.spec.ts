import { expect, test } from "@playwright/test";
import { adivinar, aSvg, codificar, leerEtiquetas, simbolos128, TABLA_128, tramos, verificador, type Barras } from "../../src/lib/tools/codigo-barras";

const barras = (v: string, f: Parameters<typeof codificar>[1]): Barras => { const r = codificar(v, f); if (!r.ok) throw new Error(r.motivo); return r.barras; };

test("dígito verificador de GS1 con códigos conocidos", () => {
    expect(verificador("590123412345")).toBe(7);
    expect(verificador("400638133393")).toBe(1);
    expect(verificador("03600029145")).toBe(2);
    expect(verificador("9638507")).toBe(4);
});

test("EAN-13, EAN-8 y UPC-A dan las barras publicadas", () => {
    expect(barras("5901234123457", "ean13").modulos).toBe("10100010110100111011001100100110111101001110101010110011011011001000010101110010011101000100101");
    expect(barras("9638507", "ean8")).toMatchObject({ valor: "96385074", modulos: "1010001011010111101111010110111010101001110111001010001001011100101" });
    // Un UPC-A es el EAN-13 con un cero adelante.
    expect(barras("036000291452", "upca").modulos).toBe(barras("0036000291452", "ean13").modulos);
});

test("la tabla de Code 128 cumple la norma: 11 módulos, barras pares y ningún símbolo repetido", () => {
    expect(TABLA_128).toHaveLength(107);
    expect(new Set(TABLA_128).size).toBe(107);
    for (const s of TABLA_128.slice(0, 106)) {
        const a = [...s].map(Number);
        expect(a.reduce((x, y) => x + y, 0), s).toBe(11);
        expect((a[0]! + a[2]! + a[4]!) % 2, s).toBe(0);
    }
});

test("Code 128 verifica con el ejemplo conocido y junta los números en pares", () => {
    // «Wikipedia»: suma 88 en la tabla B.
    expect(simbolos128("Wikipedia")).toEqual([104, 55, 73, 75, 73, 80, 69, 68, 73, 65, 88, 106]);
    expect(simbolos128("123456")).toEqual([105, 12, 34, 56, (105 + 12 + 68 + 168) % 103, 106]);
    // Impar: el primer dígito va solo.
    expect(simbolos128("12345").slice(0, 5)).toEqual([104, 17, 99, 23, 45]);
    expect(simbolos128("AB12").slice(0, 5)).toEqual([104, 33, 34, 17, 18]);
    expect(simbolos128("AB123456C").slice(0, 8)).toEqual([104, 33, 34, 99, 12, 34, 56, 100]);
});

test("lo que no se puede codificar se explica", () => {
    const motivo = (v: string, f: Parameters<typeof codificar>[1]) => { const r = codificar(v, f); return r.ok ? "" : r.motivo; };
    expect(motivo("5901234123456", "ean13")).toContain("tiene que ser 7");
    expect(motivo("12345", "ean13")).toContain("Escribiste 5");
    expect(motivo("ABC", "ean8")).toContain("Code 128");
    expect(motivo("piñata", "code128")).toContain("tildes");
    expect(codificar("590 1234-12345", "ean13")).toMatchObject({ ok: true, completado: true });
    expect(codificar("590 1234 12345 7", "ean13")).toMatchObject({ ok: true, completado: false });
});

test("el SVG lleva su medida real y escapa el texto", () => {
    const b = barras('A&"<b>', "code128"), svg = aSvg(b, { modulo: 0.33, alto: 20, conTexto: true, color: "#000", fondo: "#fff" });
    expect(svg).not.toContain("<b>"); expect(svg).toContain("&#38;");
    expect(svg).toContain(`width="${Math.round((b.modulos.length + 20) * 330) / 1000}mm"`);
    expect(tramos("1101000111").map(([x, w]) => [x, w])).toEqual([[0, 2], [3, 1], [7, 3]]);
});

test("las etiquetas se leen de una planilla o con punto y coma, y cada código encuentra su formato", () => {
    expect(leerEtiquetas("7801234567894\tPan amasado\t$1.500\n\nBOD-01;Caja; ")).toEqual([{ codigo: "7801234567894", nombre: "Pan amasado", precio: "$1.500" }, { codigo: "BOD-01", nombre: "Caja", precio: "" }]);
    expect([adivinar("5901234123457"), adivinar("036000291452"), adivinar("96385074"), adivinar("5901234123456"), adivinar("BOD-01")]).toEqual(["ean13", "upca", "ean8", "code128", "code128"]);
});
