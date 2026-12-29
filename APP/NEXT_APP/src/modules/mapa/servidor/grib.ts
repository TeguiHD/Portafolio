/**
 * Lector de GRIB edición 2 (OMM, manual 306, FM 92) para lo que publica el modelo GFS: malla regular de latitud y longitud (3.0),
 * campos de un instante o acumulados (4.0, 4.8), empaque simple (5.0), complejo (5.2) y con diferencias (5.3), y mapa de bits.
 * Lo que no conoce lo rechaza: un archivo cortado o con largos imposibles es un error, nunca un campo a medias.
 */
export class ErrorGrib extends Error { constructor(m: string) { super(`GRIB: ${m}`); this.name = "ErrorGrib"; } }

export interface CampoGrib {
    disciplina: number; categoria: number; numero: number;
    /** Tipo y valor de la superficie: 103 y 10 es «10 m sobre el suelo»; 1, la superficie. */
    nivelTipo: number; nivel: number;
    /** Milisegundos: hora de la corrida, y comienzo y fin del período que describe (iguales si es un instante). */
    corrida: number; desde: number; hasta: number;
    /** Esquina noroeste, separación en grados y tamaño. */
    lat0: number; lon0: number; pasoLat: number; pasoLon: number; nx: number; ny: number;
    /** De noroeste a sureste, por filas. NaN donde no hay dato. */
    valores: Float32Array;
}

const MS_UNIDAD: Record<number, number> = { 0: 60_000, 1: 3_600_000, 2: 86_400_000, 10: 3 * 3_600_000, 11: 6 * 3_600_000, 12: 12 * 3_600_000, 13: 1000 };
const falla = (m: string): never => { throw new ErrorGrib(m); };

class Bits {
    private bit = 0; private b: Uint8Array; private i: number; private fin: number;
    constructor(b: Uint8Array, i: number, fin: number) { this.b = b; this.i = i; this.fin = fin; }
    lee(n: number): number {
        let v = 0;
        while (n > 0) {
            if (this.i >= this.fin) falla("datos cortados");
            const libres = 8 - this.bit, toma = Math.min(libres, n);
            v = v * 2 ** toma + ((this.b[this.i]! >> (libres - toma)) & (2 ** toma - 1));
            this.bit += toma; n -= toma;
            if (this.bit === 8) { this.bit = 0; this.i++; }
        }
        return v;
    }
    alOcteto() { if (this.bit) { this.bit = 0; this.i++; } }
}

export function leerGrib(b: Uint8Array, { maxPuntos = 200_000, maxCampos = 200 } = {}): CampoGrib[] {
    const d = new DataView(b.buffer, b.byteOffset, b.byteLength), salen: CampoGrib[] = [];
    const conSigno = (o: number, n: number) => { let v = b[o]! & 127; for (let i = 1; i < n; i++) v = v * 256 + b[o + i]!; return b[o]! & 128 ? -v : v; };
    if (!b.length) falla("vacío");
    for (let p = 0; p < b.length;) {
        if (b.length - p < 16 || d.getUint32(p) !== 0x47524942) falla("no parte con GRIB");
        if (b[p + 7] !== 2) falla(`edición ${b[p + 7]}`);
        const disciplina = b[p + 6]!, largo = d.getUint32(p + 12);
        if (d.getUint32(p + 8) !== 0 || largo < 20 || p + largo > b.length) falla("mensaje cortado");
        const fin = p + largo - 4;
        if (d.getUint32(fin) !== 0x37373737) falla("sin cierre 7777");
        let corrida = NaN, malla: Malla | null = null, prod: Producto | null = null, emp: Empaque | null = null, mapa: Uint8Array | null = null, visto = 0;
        for (let s = p + 16; s < fin;) {
            if (fin - s < 5) falla("sección cortada");
            const l = d.getUint32(s), n = b[s + 4]!;
            if (l < 5 || s + l > fin) falla(`largo imposible en la sección ${n}`);
            const pide = (m: number) => { if (l < m) falla(`sección ${n} demasiado corta`); };
            if (n === 1) { pide(21); corrida = Date.UTC(d.getUint16(s + 12), b[s + 14]! - 1, b[s + 15], b[s + 16], b[s + 17], b[s + 18]); }
            else if (n === 2) { /* uso local */ }
            else if (n === 3) malla = leerMalla(d, s, l, conSigno, maxPuntos);
            else if (n === 4) prod = leerProducto(d, s, l, corrida, conSigno);
            else if (n === 5) { emp = leerEmpaque(d, s, l, conSigno); visto = 5; }
            else if (n === 6) {
                pide(6); const t = b[s + 5];
                if (t === 0) mapa = b.subarray(s + 6, s + l); else if (t === 255) mapa = null; else if (t !== 254 || !mapa) falla(`mapa de bits ${t}`);
                if (visto !== 5) falla("secciones en desorden"); visto = 6;
            } else if (n === 7) {
                if (!malla || !prod || !emp || visto !== 6) return falla("secciones en desorden");
                if (salen.length >= maxCampos) falla("demasiados campos");
                salen.push({ disciplina, ...prod, corrida, ...armar(malla, emp, mapa, desempacar(b, s + 5, s + l, emp, malla.nx * malla.ny)) }); visto = 0;
            } else falla(`sección ${n}`);
            s += l;
        }
        p += largo;
    }
    return salen;
}

type Signo = (o: number, n: number) => number;
interface Malla { nx: number; ny: number; lat0: number; lon0: number; pasoLat: number; pasoLon: number; alSur: boolean }
function leerMalla(d: DataView, s: number, l: number, signo: Signo, maxPuntos: number): Malla {
    if (l < 72 || d.getUint16(s + 12) !== 0) falla("malla que no es de latitud y longitud");
    const total = d.getUint32(s + 6), nx = d.getUint32(s + 30), ny = d.getUint32(s + 34), base = d.getUint32(s + 38), modo = d.getUint8(s + 71);
    if (nx < 1 || ny < 1 || nx * ny !== total) falla("tamaño de malla");
    if (total > maxPuntos) falla(`malla de ${total} puntos, tope ${maxPuntos}`);
    if (base !== 0 && base !== 0xffffffff) falla("ángulo base");
    // Se aceptan filas de oeste a este, de norte a sur o al revés; cualquier otro barrido desordenaría los puntos.
    if (modo & 0b1011_1111) falla(`barrido ${modo}`);
    const la1 = signo(s + 46, 4) / 1e6, lo1 = signo(s + 50, 4) / 1e6, la2 = signo(s + 55, 4) / 1e6, lo2 = signo(s + 59, 4) / 1e6, alSur = !(modo & 64);
    const pasoLat = ny > 1 ? Math.abs(la2 - la1) / (ny - 1) : 0, pasoLon = nx > 1 ? (((lo2 - lo1) % 360) + 360) % 360 / (nx - 1) : 0;
    if (Math.abs(la1) > 90 || Math.abs(la2) > 90 || (ny > 1 && alSur !== la1 > la2) || (nx > 1 && !(pasoLon > 0))) falla("coordenadas de la malla");
    return { nx, ny, lat0: Math.max(la1, la2), lon0: lo1 > 180 ? lo1 - 360 : lo1, pasoLat, pasoLon, alSur };
}

type Producto = Pick<CampoGrib, "categoria" | "numero" | "nivelTipo" | "nivel" | "desde" | "hasta">;
function leerProducto(d: DataView, s: number, l: number, corrida: number, signo: Signo): Producto {
    const t = l >= 34 ? d.getUint16(s + 7) : -1;
    if ((t !== 0 && t !== 8) || d.getUint16(s + 5) !== 0) falla(`producto ${t}`);
    const ms = MS_UNIDAD[d.getUint8(s + 17)] ?? falla("unidad de tiempo"), desde = corrida + d.getUint32(s + 18) * ms;
    let hasta = desde;
    if (t === 8) { if (l < 58) falla("producto cortado"); hasta = Date.UTC(d.getUint16(s + 34), d.getUint8(s + 36) - 1, d.getUint8(s + 37), d.getUint8(s + 38), d.getUint8(s + 39), d.getUint8(s + 40)); }
    if (!Number.isFinite(desde) || !Number.isFinite(hasta) || hasta < desde) falla("horas del producto");
    return { categoria: d.getUint8(s + 9), numero: d.getUint8(s + 10), nivelTipo: d.getUint8(s + 22), nivel: signo(s + 24, 4) / 10 ** signo(s + 23, 1), desde, hasta };
}

interface Empaque {
    plantilla: number; n: number; r: number; e: number; dec: number; bits: number;
    grupos: number; anchoRef: number; anchoBits: number; largoRef: number; largoInc: number; largoUltimo: number; largoBits: number; orden: number; extra: number;
}
function leerEmpaque(d: DataView, s: number, l: number, signo: Signo): Empaque {
    const t = l >= 21 ? d.getUint16(s + 9) : -1;
    if (t !== 0 && t !== 2 && t !== 3) falla(`empaque ${t}`);
    if (l < (t === 3 ? 49 : t === 2 ? 47 : 21)) falla("empaque cortado");
    const o: Empaque = { plantilla: t, n: d.getUint32(s + 5), r: d.getFloat32(s + 11), e: signo(s + 15, 2), dec: signo(s + 17, 2), bits: d.getUint8(s + 19), grupos: 0, anchoRef: 0, anchoBits: 0, largoRef: 0, largoInc: 0, largoUltimo: 0, largoBits: 0, orden: 0, extra: 0 };
    // Hay otra forma de marcar huecos, dentro de los grupos: el GFS no la usa y no hubo archivo con que probarla.
    if (t >= 2 && d.getUint8(s + 22) !== 0) falla("huecos marcados dentro de los grupos");
    if (t >= 2) Object.assign(o, {
        grupos: d.getUint32(s + 31), anchoRef: d.getUint8(s + 35), anchoBits: d.getUint8(s + 36),
        largoRef: d.getUint32(s + 37), largoInc: d.getUint8(s + 41), largoUltimo: d.getUint32(s + 42), largoBits: d.getUint8(s + 46),
    });
    if (t === 3) { o.orden = d.getUint8(s + 47); o.extra = d.getUint8(s + 48); if ((o.orden !== 1 && o.orden !== 2) || o.extra < 1 || o.extra > 4) falla("orden de diferencias"); }
    if (!Number.isFinite(o.r) || Math.abs(o.e) > 126 || Math.abs(o.dec) > 30 || o.bits > 32 || o.anchoBits > 32 || o.largoBits > 32) falla("empaque imposible");
    return o;
}

function desempacar(b: Uint8Array, ini: number, fin: number, m: Empaque, tope: number): Float64Array {
    // Este número viene aparte del tamaño de la malla: sin compararlos, el archivo pediría memoria a gusto.
    if (m.n > tope) falla("cantidad de valores");
    const x = new Float64Array(m.n), dos = 2 ** m.e, diez = 10 ** -m.dec, real = (v: number) => (m.r + v * dos) * diez, bits = new Bits(b, ini, fin);
    if (m.plantilla === 0) {
        if (m.bits && Math.ceil(m.n * m.bits / 8) > fin - ini) falla("datos cortados");
        for (let i = 0; i < m.n; i++) x[i] = real(m.bits ? bits.lee(m.bits) : 0);
        return x;
    }
    if (m.grupos > m.n || (m.n > 0 && !m.grupos)) falla("cantidad de grupos");
    const previos: number[] = []; let minimo = 0;
    if (m.plantilla === 3) {
        for (let i = 0; i < m.orden; i++) previos.push(bits.lee(m.extra * 8));
        const signo = bits.lee(1), v = bits.lee(m.extra * 8 - 1); minimo = signo ? -v : v;
    }
    const lista = (n: number) => { const s = new Float64Array(m.grupos); if (n) for (let i = 0; i < m.grupos; i++) s[i] = bits.lee(n); bits.alOcteto(); return s; };
    const refs = lista(m.bits), anchos = lista(m.anchoBits), largos = lista(m.largoBits);
    let suma = 0;
    for (let g = 0; g < m.grupos; g++) {
        anchos[g]! += m.anchoRef; largos[g] = g === m.grupos - 1 ? m.largoUltimo : m.largoRef + largos[g]! * m.largoInc; suma += largos[g]!;
        if (anchos[g]! > 32) falla("ancho de grupo");
    }
    if (suma !== m.n) falla("los grupos no suman los valores");
    let i = 0;
    for (let g = 0; g < m.grupos; g++) {
        const a = anchos[g]!, ref = refs[g]!;
        for (let k = 0; k < largos[g]!; k++) x[i++] = ref + (a ? bits.lee(a) : 0);
    }
    if (m.plantilla === 3) {
        let uno = 0, dosAtras = 0;
        for (let q = 0; q < m.n; q++) {
            const v = q < m.orden ? previos[q]! : m.orden === 1 ? x[q]! + minimo + uno : x[q]! + minimo + 2 * uno - dosAtras;
            dosAtras = uno; uno = v; x[q] = v;
        }
    }
    for (let q = 0; q < m.n; q++) x[q] = real(x[q]!);
    return x;
}

function armar(g: Malla, m: Empaque, mapa: Uint8Array | null, x: Float64Array) {
    const n = g.nx * g.ny, v = new Float32Array(n); let j = 0;
    if (mapa ? mapa.length * 8 < n : m.n !== n) falla("los valores no calzan con la malla");
    for (let i = 0; i < n; i++) {
        const fila = (i / g.nx) | 0, q = g.alSur ? i : (g.ny - 1 - fila) * g.nx + (i % g.nx);
        if (mapa && !(mapa[i >> 3]! & (128 >> (i & 7)))) { v[q] = NaN; continue; }
        if (j >= x.length) falla("los valores no calzan con el mapa de bits");
        const y = x[j++]!; if (!Number.isFinite(y)) falla("valor imposible");
        v[q] = y;
    }
    if (j !== x.length) falla("sobran valores");
    return { lat0: g.lat0, lon0: g.lon0, pasoLat: g.pasoLat, pasoLon: g.pasoLon, nx: g.nx, ny: g.ny, valores: v };
}
