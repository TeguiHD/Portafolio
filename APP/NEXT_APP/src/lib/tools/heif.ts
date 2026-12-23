/**
 * Lo que trae por dentro un HEIC (las fotos de iPhone) sin decodificar la imagen: dónde está su EXIF y su XMP, y si sus
 * colores son Display P3. Es un archivo de cajas (ISO-BMFF): «meta» dice qué cosas hay (iinf) y en qué bytes está cada una
 * (iloc). Un archivo puede venir armado para molestar: nada se lee fuera de los límites. Sin DOM.
 */
export interface Tramo { desde: number; fin: number }

const letras = (v: DataView, o: number, n = 4) => { let t = ""; for (let i = o; i < Math.min(o + n, v.byteLength); i++) t += String.fromCharCode(v.getUint8(i)); return t; };

function* cajas(v: DataView, desde: number, fin: number): Generator<Tramo & { tipo: string }> {
    for (let o = desde, n = 0; o + 8 <= fin && n < 4096; n++) {
        let largo = v.getUint32(o), cabeza = 8;
        if (largo === 1) { if (o + 16 > fin) return; largo = v.getUint32(o + 8) * 2 ** 32 + v.getUint32(o + 12); cabeza = 16; }
        if (largo === 0) largo = fin - o;
        if (largo < cabeza || o + largo > fin) return;
        yield { tipo: letras(v, o + 4), desde: o + cabeza, fin: o + largo };
        o += largo;
    }
}
const hija = (v: DataView, en: Tramo | undefined, tipo: string, salta = 0) => { if (en) for (const c of cajas(v, en.desde + salta, en.fin)) if (c.tipo === tipo) return c; return undefined; };

export const esHeif = (v: DataView) => v.byteLength >= 16 && letras(v, 4) === "ftyp";
const meta = (v: DataView) => hija(v, { desde: 0, fin: v.byteLength }, "meta");

/** El número y el tipo de cada cosa guardada («Exif», «mime» con su contenido, «hvc1»). */
function inventario(v: DataView, m: Tramo): Map<number, string> {
    const iinf = hija(v, m, "iinf", 4), salida = new Map<number, string>(); if (!iinf) return salida;
    for (const c of cajas(v, iinf.desde + (v.getUint8(iinf.desde) === 0 ? 6 : 8), iinf.fin)) {
        if (c.tipo !== "infe" || c.fin - c.desde < 12) continue;
        const version = v.getUint8(c.desde); if (version < 2) continue;
        const ancho = version === 2 ? 2 : 4, tipo = letras(v, c.desde + 4 + ancho + 2);
        salida.set(ancho === 2 ? v.getUint16(c.desde + 4) : v.getUint32(c.desde + 4), tipo === "mime" ? `mime ${letras(v, c.desde + 4 + ancho + 6, c.fin - c.desde - 10 - ancho)}` : tipo);
    }
    return salida;
}

/** En qué bytes del archivo está cada cosa. Solo las guardadas de corrido, que es como van el EXIF y el XMP. */
function ubicaciones(v: DataView, m: Tramo): Map<number, Tramo> {
    const c = hija(v, m, "iloc", 4), salida = new Map<number, Tramo>(); if (!c || c.fin - c.desde < 8) return salida;
    const version = v.getUint8(c.desde), anchos = v.getUint16(c.desde + 4), [off, lar, bas, ind] = [anchos >> 12, (anchos >> 8) & 15, (anchos >> 4) & 15, version ? anchos & 15 : 0] as const;
    let o = c.desde + 6; const lee = (n: number) => { if (o + n > c.fin) throw new RangeError("iloc"); let x = 0; for (let i = 0; i < n; i++) x = x * 256 + v.getUint8(o + i); o += n; return x; };
    try {
        for (let quedan = lee(version < 2 ? 2 : 4); quedan > 0; quedan--) {
            const id = lee(version < 2 ? 2 : 4), metodo = version ? lee(2) & 15 : 0; lee(2);
            const base = lee(bas), tramos = lee(2);
            for (let k = 0; k < tramos; k++) { lee(ind); const desde = base + lee(off), fin = desde + lee(lar); if (tramos === 1 && metodo === 0 && fin <= v.byteLength) salida.set(id, { desde, fin }); }
        }
    } catch { /* cortado: vale lo que se alcanzó a leer */ }
    return salida;
}

/** El bloque TIFF del EXIF (sin los bytes que dicen dónde parte) y el texto XMP. */
export function datosDeHeif(v: DataView): { exif: Tramo | null; xmp: Tramo | null } {
    const m = meta(v); let exif: Tramo | null = null, xmp: Tramo | null = null; if (!m) return { exif, xmp };
    const lugares = ubicaciones(v, m);
    for (const [id, tipo] of inventario(v, m)) {
        const t = lugares.get(id); if (!t) continue;
        if (tipo === "Exif" && t.fin - t.desde > 12) { const desde = t.desde + 4 + v.getUint32(t.desde); if (desde + 8 <= t.fin) exif ??= { desde, fin: t.fin }; }
        else if (tipo.startsWith("mime application/rdf+xml")) xmp ??= t;
    }
    return { exif, xmp };
}

/** ¿Los colores son Display P3, como los de un iPhone? Lo dice «colr»: con números (nclx) o con el nombre de su perfil ICC. */
export function esP3(v: DataView): boolean {
    const ipco = hija(v, hija(v, meta(v), "iprp", 4), "ipco"); if (!ipco) return false;
    for (const c of cajas(v, ipco.desde, ipco.fin)) {
        if (c.tipo !== "colr" || c.fin - c.desde < 6) continue;
        const clase = letras(v, c.desde);
        if (clase === "nclx") return v.getUint16(c.desde + 4) === 12;
        if (clase === "prof" || clase === "rICC") return /D.?i.?s.?p.?l.?a.?y.? .?P.?3/s.test(letras(v, c.desde + 4, Math.min(c.fin - c.desde, 4096)));
    }
    return false;
}
