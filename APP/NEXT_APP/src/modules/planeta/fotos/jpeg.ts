/**
 * Escribe un JPEG corriente (secuencial, sin submuestrear el color) con las tablas que propone la norma. El sitio no lleva una biblioteca de
 * imágenes en producción, y sin comprimir así las dos fotos pesarían seis veces más.
 */
const ZIGZAG = [0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63];
/** Cuánto se redondea cada frecuencia, en orden de fila: brillo y color (norma T.81, anexo K). */
const BRILLO = [16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62, 18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99];
const TINTE = [17, 18, 24, 47, 99, 99, 99, 99, 18, 21, 26, 66, 99, 99, 99, 99, 24, 26, 56, 99, 99, 99, 99, 99, 47, 66, 99, 99, 99, 99, 99, 99, ...new Array<number>(32).fill(99)];
/** Códigos de largo variable: cuántos hay de cada largo (1 a 16 bits) y qué valor lleva cada uno. */
const hex = (t: string) => Uint8Array.from(t.match(/../g)!, (x) => parseInt(x, 16));
const CODIGOS = [
    { clase: 0x00, largos: hex("00010501010101010100000000000000"), valores: hex("000102030405060708090a0b") },
    { clase: 0x10, largos: hex("0002010303020403050504040000017d"), valores: hex("01020300041105122131410613516107227114328191a1082342b1c11552d1f02433627282090a161718191a25262728292a3435363738393a434445464748494a535455565758595a636465666768696a737475767778797a838485868788898a92939495969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6b7b8b9bac2c3c4c5c6c7c8c9cad2d3d4d5d6d7d8d9dae1e2e3e4e5e6e7e8e9eaf1f2f3f4f5f6f7f8f9fa") },
    { clase: 0x01, largos: hex("00030101010101010101010000000000"), valores: hex("000102030405060708090a0b") },
    { clase: 0x11, largos: hex("00020102040403040705040400010277"), valores: hex("000102031104052131061241510761711322328108144291a1b1c109233352f0156272d10a162434e125f11718191a262728292a35363738393a434445464748494a535455565758595a636465666768696a737475767778797a82838485868788898a92939495969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6b7b8b9bac2c3c4c5c6c7c8c9cad2d3d4d5d6d7d8d9dae2e3e4e5e6e7e8e9eaf2f3f4f5f6f7f8f9fa") },
];
/** Por valor: el código y su largo. */
const tabla = ({ largos, valores }: (typeof CODIGOS)[number]) => { const t: [number, number][] = []; let c = 0, k = 0; largos.forEach((n, i) => { for (let j = 0; j < n; j++) t[valores[k++]!] = [c++, i + 1]; c <<= 1; }); return t; };
const [DC_B, AC_B, DC_T, AC_T] = CODIGOS.map(tabla) as [[number, number][], [number, number][], [number, number][], [number, number][]];
const COSENO = Float64Array.from({ length: 64 }, (_, i) => (i < 8 ? Math.SQRT1_2 : 1) * 0.5 * Math.cos((((i % 8) * 2 + 1) * Math.floor(i / 8) * Math.PI) / 16));

/** `rgb`: tres octetos por píxel, fila por fila. `calidad`: de 1 a 100, con la escala de siempre. */
export function jpeg(rgb: Uint8Array, ancho: number, alto: number, calidad = 85): Uint8Array<ArrayBuffer> {
    if (rgb.length !== ancho * alto * 3 || ancho < 1 || alto < 1 || ancho > 65_535 || alto > 65_535) throw new Error("medidas que no calzan");
    const k = calidad < 50 ? 5000 / calidad : 200 - 2 * calidad, escala = (t: number[]) => t.map((x) => Math.min(255, Math.max(1, Math.floor((x * k + 50) / 100)))), qb = escala(BRILLO), qt = escala(TINTE);
    let sale = new Uint8Array(rgb.length >> 2 | 4096), n = 0;
    const pone = (...l: number[]) => { if (n + l.length > sale.length) { const m = new Uint8Array(sale.length * 2 + l.length); m.set(sale); sale = m; } for (const x of l) sale[n++] = x; };
    const dos = (x: number) => [x >> 8, x & 255];
    pone(0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0);
    [qb, qt].forEach((q, i) => pone(0xff, 0xdb, 0, 67, i, ...ZIGZAG.map((z) => q[z]!)));
    pone(0xff, 0xc0, 0, 17, 8, ...dos(alto), ...dos(ancho), 3, 1, 0x11, 0, 2, 0x11, 1, 3, 0x11, 1);
    for (const c of CODIGOS) pone(0xff, 0xc4, ...dos(19 + c.valores.length), c.clase, ...c.largos, ...c.valores);
    pone(0xff, 0xda, 0, 12, 3, 1, 0, 2, 0x11, 3, 0x11, 0, 63, 0);

    let bits = 0, van = 0;
    const escribe = (v: number, largo: number) => { bits = (bits << largo) | v; van += largo; while (van >= 8) { const o = (bits >> (van - 8)) & 255; pone(o); if (o === 255) pone(0); van -= 8; } bits &= (1 << van) - 1; };
    const numero = (v: number, t: [number, number][], ceros: number) => { const a = Math.abs(v), l = a ? 32 - Math.clz32(a) : 0, [c, m] = t[(ceros << 4) | l]!; escribe(c, m); if (l) escribe(v < 0 ? v + (1 << l) - 1 : v, l); };
    const b = new Float64Array(64), m = new Float64Array(64), f = new Int32Array(64), previo = [0, 0, 0];
    const bloque = (q: number[], canal: number, dc: [number, number][], ac: [number, number][]) => {
        for (let u = 0; u < 8; u++) for (let y = 0; y < 8; y++) { let s = 0; for (let x = 0; x < 8; x++) s += COSENO[u * 8 + x]! * b[y * 8 + x]!; m[y * 8 + u] = s; }
        for (let u = 0; u < 8; u++) for (let v = 0; v < 8; v++) { let s = 0; for (let y = 0; y < 8; y++) s += COSENO[v * 8 + y]! * m[y * 8 + u]!; f[v * 8 + u] = Math.round(s / q[v * 8 + u]!); }
        numero(f[0]! - previo[canal]!, dc, 0); previo[canal] = f[0]!;
        let ceros = 0;
        for (let i = 1; i < 64; i++) { const x = f[ZIGZAG[i]!]!; if (!x) { ceros++; continue; } while (ceros > 15) { escribe(...ac[0xf0]!); ceros -= 16; } numero(x, ac, ceros); ceros = 0; }
        if (ceros) escribe(...ac[0]!);
    };
    for (let y = 0; y < alto; y += 8) for (let x = 0; x < ancho; x += 8) for (let c = 0; c < 3; c++) {
        for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
            const p = (Math.min(alto - 1, y + j) * ancho + Math.min(ancho - 1, x + i)) * 3, R = rgb[p]!, G = rgb[p + 1]!, B = rgb[p + 2]!;
            b[j * 8 + i] = c === 0 ? 0.299 * R + 0.587 * G + 0.114 * B - 128 : c === 1 ? -0.168736 * R - 0.331264 * G + 0.5 * B : 0.5 * R - 0.418688 * G - 0.081312 * B;
        }
        if (c) bloque(qt, c, DC_T, AC_T); else bloque(qb, 0, DC_B, AC_B);
    }
    if (van) escribe((1 << (8 - van)) - 1, 8 - van);
    pone(0xff, 0xd9);
    return sale.slice(0, n);
}
