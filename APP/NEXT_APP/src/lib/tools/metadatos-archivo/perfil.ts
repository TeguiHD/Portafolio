/**
 * El perfil de color de una pantalla lleva su nombre, y a veces el de su dueño o la fecha en que se calibró. Los colores salen de otras
 * partes del perfil: borrar esos textos no cambia lo que se ve. ICC.1:2022, sección 7.
 */
const latin = new TextDecoder("latin1"), DE_FABRICA = /^(?:s?rgb|adobe|apple rgb|display p3|p3|dci|prophoto|romm|rec\.?|bt\.?|itu|generic|gen[eé]rico|uncalibrated|calibrated|gray|grey|dot gain|gris|colormatch|wide gamut|e-?srgb|ecirgb|image p3|hdtv|sdtv|pal|ntsc|cie|lcms|built-in|c2|color lcd|linear|black)/i;
/** Lo que solo describe el equipo. Los nombres del perfil y de quién es son obligatorios: quedan, vacíos. */
const SOBRA = new Set(["dmnd", "dmdd", "vued", "targ", "meta", "mmod", "ndin", "MS00", "psid", "psd0", "psd1", "psd2", "psd3"]);

export function sinNombreDePantalla(b: Uint8Array, visto: (nombre: string) => void): Uint8Array | null {
    if (b.length < 160 || latin.decode(b.subarray(36, 40)) !== "acsp" || latin.decode(b.subarray(12, 16)) !== "mntr") return null;
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), n = v.getUint32(128); if (n > 100 || 132 + n * 12 > b.length) return null;
    const partes = Array.from({ length: n }, (_, i) => ({ q: latin.decode(b.subarray(132 + i * 12, 136 + i * 12)), en: v.getUint32(136 + i * 12), largo: v.getUint32(140 + i * 12) })); if (partes.some((x) => x.en + x.largo > b.length)) return null;
    const texto = (x: { en: number; largo: number }) => { const d = b.subarray(x.en, x.en + x.largo), t = latin.decode(d.subarray(0, 4)); return (t === "desc" ? latin.decode(d.subarray(12, 12 + new DataView(d.buffer, d.byteOffset).getUint32(8))) : t === "mluc" ? new TextDecoder("utf-16be").decode(d.subarray(28)) : t === "text" ? latin.decode(d.subarray(8)) : "").replace(/\p{Cc}+/gu, " ").trim(); };
    const nombre = partes.filter((x) => x.q === "desc").map(texto)[0] ?? ""; if (!nombre || DE_FABRICA.test(nombre)) return null;
    visto(nombre); const sale = b.slice(), s = new DataView(sale.buffer), quedan = partes.filter((x) => !SOBRA.has(x.q)), usa = (x: { en: number; largo: number }) => quedan.some((y) => y.en < x.en + x.largo && x.en < y.en + y.largo);
    for (const x of partes) {
        if (SOBRA.has(x.q)) { if (!usa(x)) sale.fill(0, x.en, x.en + x.largo); continue; }
        if (x.q !== "desc" && x.q !== "cprt") continue; const t = latin.decode(b.subarray(x.en, x.en + 4));
        if (t === "text") sale.fill(32, x.en + 8, x.en + x.largo - 1); else if (t === "desc") { const m = v.getUint32(x.en + 8); sale.fill(32, x.en + 12, x.en + 11 + Math.min(m, x.largo - 12)); sale.fill(0, x.en + 12 + m, x.en + x.largo); }
        else if (t === "mluc") for (let i = x.en + 16 + v.getUint32(x.en + 8) * 12; i + 1 < x.en + x.largo; i += 2) { sale[i] = 0; sale[i + 1] = 32; }
    }
    sale.fill(0, 132, 132 + n * 12); s.setUint32(128, quedan.length); quedan.forEach((x, i) => { sale.set(b.subarray(132 + partes.indexOf(x) * 12, 144 + partes.indexOf(x) * 12), 132 + i * 12); });
    // La fecha en que se hizo y la huella del original, que permitiría reconocerlo.
    sale.fill(0, 84, 100); for (const [i, x] of [2000, 1, 1, 0, 0, 0].entries()) s.setUint16(24 + i * 2, x);
    return sale;
}

/** Una foto JPEG 2000 guarda su ficha en cajas sueltas. Se sacan las que solo describen: «xml », «uuid» y las de etiqueta. */
export function sinFichaJpeg2000(b: Uint8Array, visto: (que: string) => void): Uint8Array | null {
    if (b.length < 24 || latin.decode(b.subarray(4, 8)) !== "jP  ") return null; const v = new DataView(b.buffer, b.byteOffset, b.byteLength), quedan: Uint8Array[] = []; let toco = false;
    for (let i = 0; i < b.length;) { if (i + 8 > b.length) return null; let largo = v.getUint32(i); const t = latin.decode(b.subarray(i + 4, i + 8)); if (largo === 1 && i + 16 <= b.length) largo = Number(v.getBigUint64(i + 8)); else if (largo === 0) largo = b.length - i; if (largo < 8 || i + largo > b.length) return null; if (/^(xml |uuid|uinf|asoc|lbl |nlst|jp2i)$/.test(t)) { toco = true; if (t !== "jp2i") visto(t); } else quedan.push(b.subarray(i, i + largo)); i += largo; }
    if (!toco) return null; const sale = new Uint8Array(quedan.reduce((s, x) => s + x.length, 0)); let k = 0; for (const x of quedan) { sale.set(x, k); k += x.length; } return sale;
}
