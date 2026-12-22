import { expect, test } from "@playwright/test";
import { bytesCifrado, cifrar, descifrar, estaCifrado } from "../../src/lib/tools/cifrado";
import { decodeMessage, encodeMessage, pixelesCambiados, planoDeBits } from "../../src/lib/stego-lsb";
import { procesarStego } from "../../src/lib/stego-proceso";

/** Imagen lisa, con la mitad izquierda transparente si se pide. */
function imagen(width: number, height: number, transparente = false) {
    const data = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < data.length; i += 4) data.set([28, 120, 102, transparente && (i / 4) % width < width / 2 ? 0 : 255], i);
    return { data, width, height };
}

test("cifrar y descifrar: solo con la misma contraseña, y nunca sale dos veces igual", async () => {
    const texto = "Ñandú 🚀 a las 8", uno = await cifrar(texto, "clave larga"), dos = await cifrar(texto, "clave larga");
    expect(uno).not.toBe(dos);
    expect(estaCifrado(uno)).toBe(true);
    expect(estaCifrado(texto)).toBe(false);
    expect(uno.length).toBe(bytesCifrado(new TextEncoder().encode(texto).length));
    expect(await descifrar(uno, "clave larga")).toBe(texto);
    expect(await descifrar(uno, "clave Larga")).toBeNull();
    // Cambiar un solo carácter del cifrado se nota: no se entrega un texto alterado.
    const i = uno.length - 6;
    expect(await descifrar(uno.slice(0, i) + (uno[i] === "A" ? "B" : "A") + uno.slice(i + 1), "clave larga")).toBeNull();
    expect(await descifrar("dncl1:no es base64", "x")).toBeNull();
    // Una ñ escrita en dos partes (como en el Mac) abre lo que se cifró con la ñ de una pieza.
    expect(await descifrar(await cifrar("hola", "ma\u00f1ana"), "man\u0303ana")).toBe("hola");
});

test("esconder cambia pocos píxeles, un tono cada uno, y el plano de bits lo muestra arriba", async () => {
    const antes = imagen(100, 40), pixeles = encodeMessage(antes, "hola") as Uint8ClampedArray<ArrayBuffer>, despues = { ...antes, data: pixeles };
    expect(decodeMessage(despues)).toEqual({ message: "hola", messageBytes: 4 });
    for (let i = 0; i < pixeles.length; i++) expect(Math.abs(pixeles[i]! - antes.data[i]!)).toBeLessThanOrEqual(1);
    const n = pixelesCambiados(antes.data, pixeles);
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThanOrEqual(32); // 12 bytes son 96 bits: 32 píxeles
    const plano = planoDeBits(despues, 50, 10);
    expect([plano.width, plano.height, plano.data.length]).toEqual([50, 10, 2000]);
    const fila = (y: number) => new Set(Array.from({ length: 50 }, (_, x) => plano.data.slice((y * 50 + x) * 4, (y * 50 + x) * 4 + 3).join()));
    expect(fila(0).size).toBeGreaterThan(1);
    expect(fila(5).size).toBe(1);
});

test("el proceso devuelve el plano también cuando no hay mensaje, y avisa si no cabe en lo opaco", async () => {
    const sin = await procesarStego({ op: "decode", blob: new Blob() }, imagen(20, 20), async () => null);
    expect(sin).toMatchObject({ ok: false, error: "No se encontró ningún mensaje oculto en esta imagen." });
    expect(!sin.ok && sin.plano?.width).toBe(20);
    const chico = await procesarStego({ op: "encode", blob: new Blob(), message: "x".repeat(60) }, imagen(20, 16, true), async () => new Blob());
    expect(!chico.ok && chico.error).toContain("las zonas transparentes no pueden guardar datos");
});
