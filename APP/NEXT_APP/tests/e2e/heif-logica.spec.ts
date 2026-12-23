import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { datosDeHeif, esHeif, esP3 } from "../../src/lib/tools/heif";
import { formatoPorBytes } from "../../src/lib/tools/firmas-imagen";
import { leerFoto, loQueDice } from "../../src/lib/tools/metadatos-foto";

/** Lo que trae un HEIC por dentro (src/lib/tools/heif.ts), sin decodificar la imagen. */
const archivo = readFileSync("tests/fixtures/foto-celular.heic"), copia = () => new Uint8Array(archivo), vista = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);

test("reconoce el HEIC, su ubicación, su equipo y que sus colores son Display P3", () => {
    expect(formatoPorBytes(copia().subarray(0, 64))).toBe("image/heic"); expect(esHeif(vista(copia()))).toBe(true); expect(esP3(vista(copia()))).toBe(true);
    const l = leerFoto(copia().buffer as ArrayBuffer);
    expect(l.gps!.latitude).toBeCloseTo(-33.437817, 5); expect(l.gps!.longitude).toBeCloseTo(-70.650478, 5);
    expect(loQueDice(l)).toContain("Con qué equipo: Marca de ejemplo Celular X.");
});

test("con otros colores (nclx de sRGB) no dice que es P3; con el nombre en su perfil ICC, sí", () => {
    const b = copia(), i = Buffer.from(b).indexOf("nclx"); b[i + 5] = 1; expect(esP3(vista(b))).toBe(false);
    const icc = copia(); icc.set(Buffer.from("prof"), i); expect(esP3(vista(icc))).toBe(false);
});

test("cortado en cualquier byte, o con números imposibles, no se cae ni lee fuera", () => {
    for (let n = 0; n < archivo.length; n += 3) { const b = copia().slice(0, n); expect(() => { if (esHeif(vista(b))) { datosDeHeif(vista(b)); esP3(vista(b)); } leerFotoSegura(b); }, `cortado en ${n}`).not.toThrow(); }
    for (let i = 24; i < 420; i++) for (const malo of [0, 0xFF]) { const b = copia(); b[i] = malo; expect(() => { datosDeHeif(vista(b)); esP3(vista(b)); }, `byte ${i} = ${malo}`).not.toThrow(); }
});
/** leerFoto avisa con un error si no reconoce el archivo; con uno que sí parte como HEIC no puede fallar. */
function leerFotoSegura(b: Uint8Array) { if (esHeif(vista(b))) leerFoto(b.slice().buffer as ArrayBuffer); }

test("un JPEG no es HEIF y un HEIF sin EXIF no trae datos", () => {
    expect(esHeif(vista(new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0, ...new Uint8Array(20)])))).toBe(false);
    const b = copia(), i = Buffer.from(b).indexOf("Exif"); b.set(Buffer.from("otra"), i); expect(datosDeHeif(vista(b)).exif).toBeNull(); expect(leerFoto(b.buffer as ArrayBuffer).datos).toEqual([]);
});
