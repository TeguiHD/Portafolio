/**
 * Datos ocultos de audio y video: lugar, fecha, equipo, títulos y autores. Se leen y se quitan sin recomprimir.
 *
 * El archivo nunca se carga entero: se leen solo las cabeceras, y la copia limpia es el mismo archivo con unos pocos trozos cambiados. En MP4,
 * AVI y MKV cada trozo se borra en su lugar y con su mismo largo, porque las tablas del video apuntan a posiciones fijas.
 * Un archivo puede venir armado para molestar: cada lectura revisa los límites y ninguna pieza se recorre dos veces.
 */
import { NoSePuede, VACIA, type Lectura } from "./tipos";

type Bytes = Uint8Array<ArrayBuffer>;
/** Un trozo que se reemplaza. Sin `por`, van ceros. Con `por` más corto que `largo`, el archivo se acorta. */
interface Cambio { en: number; largo: number; por?: Bytes }
interface Examen { lectura: Lectura; cambios: Cambio[] }
const TOPE = 64 * 1024 * 1024, latin = new TextDecoder("latin1"), utf8 = new TextDecoder();
const lee = async (b: Blob, en: number, largo: number): Promise<Bytes> => new Uint8Array(await b.slice(en, en + largo).arrayBuffer());
const vista = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);
const letras = (b: Uint8Array, en: number, n: number) => latin.decode(b.subarray(en, en + n));
const limpio = (t: string) => t.replace(/\p{Cc}+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 300);
const pon = (l: Lectura, nombre: string, valor: string, grupo: Lectura["datos"][number]["grupo"]) => { const v = limpio(valor); if (v && !l.datos.some((d) => d.nombre === nombre && d.valor === v) && l.datos.length < 200) l.datos.push({ nombre, valor: v, grupo }); };
const avisa = (l: Lectura, t: string) => { if (!l.avisos.includes(t) && l.avisos.length < 40) l.avisos.push(t); };
const fecha = (ms: number) => new Date(ms).toISOString().slice(0, 19).replace("T", " ") + " UTC";

/** Cómo se llama cada dato y de qué habla. Lo que no está en la lista se muestra con su nombre original. */
const CONOCIDOS: [RegExp, string, Lectura["datos"][number]["grupo"]][] = [
    [/^(©nam|tit2|title|inam|name|titl)$/i, "Título", "archivo"], [/^(©art|tpe1|artist|iart|auth|author|aart|tpe2|album_?artist|perf)$/i, "Autor", "quien"], [/^(©alb|talb|album|iprd)$/i, "Álbum", "archivo"],
    [/^(©cmt|comm|comment|icmt|anno|desc?|description|ldes|isbj|dscp)$/i, "Comentario", "quien"], [/^(©cpy|cprt|tcop|copyright|icop|\(c\) )$/i, "Derechos", "quien"], [/^(©day|tdrc|tyer|tdat|date|icrd|creation_time|year|yrrc|date_recorded)$/i, "Fecha", "cuando"],
    [/^(©mak|make|com\.apple\.quicktime\.make|com\.android\.manufacturer|manufacturer)$/i, "Marca", "equipo"], [/^(©mod|model|com\.apple\.quicktime\.model|com\.android\.model)$/i, "Modelo", "equipo"], [/^(©swr|©too|tsse|tenc|encoder|isft|software|com\.apple\.quicktime\.software|encoded_by|ienc)$/i, "Programa", "equipo"],
    [/^(com\.apple\.quicktime\.creationdate|com\.apple\.quicktime\.location\.date)$/i, "Fecha", "cuando"], [/^(com\.apple\.quicktime\.author|own|©aut|iown|©dir|©prd|©wrt|tcom|composer)$/i, "Autor", "quien"], [/^(com\.android\.version)$/i, "Versión de Android", "equipo"],
];
function dato(l: Lectura, clave: string, valor: string) {
    if (/xyz$|location\.iso6709|^loci$|^location$/i.test(clave)) { const p = /([+-]\d{1,3}(?:\.\d+)?)([+-]\d{1,3}(?:\.\d+)?)/.exec(valor); if (p) { lugar(l, Number(p[1]), Number(p[2])); return; } }
    const c = CONOCIDOS.find(([r]) => r.test(clave)); pon(l, c?.[1] ?? clave.replace(/^com\.apple\.quicktime\./, "").replace(/^©/, ""), valor, c?.[2] ?? "archivo");
}
/** Lo que la copia limpia ya no lleva y alguien podría querer: se dice con su nombre. */
const capitulos = (l: Lectura, nombres: string[]) => { const q = nombres.map(limpio).filter(Boolean); if (q.length) avisa(l, `Tenía capítulos o marcas con nombre: ${q.slice(0, 5).join(", ").slice(0, 200)}. La copia limpia ya no los lleva.`); };
const adjunto = (l: Lectura, nombre: string) => avisa(l, `Tenía un archivo adjunto${limpio(nombre) ? ` («${limpio(nombre).slice(0, 80)}»)` : ""}. La copia limpia ya no lo lleva.`);
function lugar(l: Lectura, lat: number, lon: number) { if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && (lat || lon)) l.lugar ??= { lat, lon }; }

/** La copia: los mismos bytes, con los trozos cambiados. */
function arma(archivo: Blob, cambios: Cambio[]): Blob {
    const l = [...cambios].sort((a, b) => a.en - b.en || b.largo - a.largo), partes: BlobPart[] = []; let va = 0;
    for (const c of l) {
        // Uno dentro de otro ya borrado no hace falta.
        if (c.en + c.largo <= va && c.en < va) continue;
        const en = Math.max(c.en, va), largo = c.en + c.largo - en; if (en > va) partes.push(archivo.slice(va, en));
        if (c.por) partes.push(c.por); else for (let q = largo; q > 0; q -= 1 << 20) partes.push(new Uint8Array(Math.min(q, 1 << 20)));
        va = en + largo;
    }
    if (va < archivo.size) partes.push(archivo.slice(va));
    return new Blob(partes, { type: archivo.type });
}

// ── MP4, MOV, M4A y 3GP ──
const DENTRO = new Set(["moov", "trak", "mdia", "minf", "stbl", "moof", "traf", "edts", "dinf", "mvex"]), SE_BORRA = new Set(["udta", "meta", "uuid", "free", "skip", "wide", "prft", "pnot", "PICT", "©xyz"]);
/** Lo que un video lleva según la norma. Una caja con otro nombre la puso el fabricante. */
/** Pistas de letras o de datos: su descripción no se parece a la de una imagen ni a la de un sonido. */
const DE_TEXTO = /^(?:text|tx3g|wvtt|stpp|sbtt|stxt|c608|c708|tmcd|mebx|gpmd|mett|metx|mp4s)$/;
const SUYAS = new Set("ftyp styp moov moof mdat mfra sidx ssix emsg pdin mvhd trak mvex iods pssh tkhd edts mdia tref mdhd hdlr minf vmhd smhd nmhd gmhd sthd hmhd dinf stbl stsd stts ctts stss stsc stsz stz2 stco co64 sdtp sbgp sgpd cslg stps stsh padb subs saiz saio elst dref load tapt clef prof enof clip crgn matt kmat imap txas mehd trex trep leva mfhd traf tfhd trun tfdt senc rmra cmov ctab elng trgr gmin text code strk tfra mfro ludt imda".split(" "));
/** Pistas que no se ven ni se oyen: posición de la cámara segundo a segundo, sensores, la hora del día. */
const OCULTAS = new Set(["meta", "tmcd", "camm", "gpmd", "mebx", "GoPro", "hint"]);
/** Lo que un dron o una cámara de auto escribe como subtítulo o dentro de cada cuadro. */
const TELEMETRIA = /\[latitude|FrameCnt|GPS ?\(|\bGPS[: ]+[NS]?-?\d|\[iso ?:|\b[NS] ?\d{1,2}\.\d{3,}/i;
function lugarEscrito(l: Lectura, t: string) {
    const a = /lat(?:itude)?[^\d-]{1,3}(-?\d{1,2}\.\d+)[\s\S]{0,40}?lon(?:g|gitude)?[^\d-]{1,3}(-?\d{1,3}\.\d+)/i.exec(t); if (a) return lugar(l, Number(a[1]), Number(a[2]));
    const b = /\b([NS]) ?(\d{1,2}\.\d+)[\s,]+([EW]) ?(\d{1,3}\.\d+)/.exec(t); if (b) return lugar(l, Number(b[2]) * (b[1] === "S" ? -1 : 1), Number(b[4]) * (b[3] === "W" ? -1 : 1));
    const d = /GPS ?\((-?\d{1,3}\.\d+), ?(-?\d{1,2}\.\d+)/.exec(t); if (d) lugar(l, Number(d[2]), Number(d[1]));
}
interface Caja { tipo: string; en: number; largo: number; cabeza: number }
function cajas(b: Uint8Array, de: number, a: number, base = 0): Caja[] {
    const v = vista(b), l: Caja[] = [];
    while (de + 8 <= a && l.length < 20_000) {
        let largo = v.getUint32(de), cabeza = 8; const tipo = letras(b, de + 4, 4);
        if (largo === 1) { if (de + 16 > a) break; largo = Number(v.getBigUint64(de + 8)); cabeza = 16; } else if (largo === 0) largo = a - de;
        if (largo < cabeza || de + largo > a) break;
        l.push({ tipo, en: base + de, largo, cabeza }); de += largo;
    }
    return l;
}
const nombra = (n: number, tipo: string, largo: number, cabeza: number): Bytes => { const b = new Uint8Array(cabeza), v = vista(b); if (cabeza === 16) { v.setUint32(0, 1); v.setBigUint64(8, BigInt(largo)); } else v.setUint32(0, largo); for (let i = 0; i < 4; i++) b[4 + i] = tipo.charCodeAt(i); void n; return b; };
const aVacio = (c: Caja): Cambio[] => [{ en: c.en, largo: c.cabeza, por: nombra(0, "free", c.largo, c.cabeza) }, { en: c.en + c.cabeza, largo: c.largo - c.cabeza }];

async function mp4(f: Blob): Promise<Examen> {
    const l = VACIA(), cambios: Cambio[] = [], pistas: Pista[] = [], datos: { en: number; largo: number }[] = []; let en = 0, moov = false, partido = false;
    for (let i = 0; en + 8 <= f.size && i < 200_000; i++) {
        const h = await lee(f, en, 32), v = vista(h); let largo = v.getUint32(0), cabeza = 8; const tipo = letras(h, 4, 4);
        if (largo === 1 && h.length >= 16) { largo = Number(v.getBigUint64(8)); cabeza = 16; } else if (largo === 0) largo = f.size - en;
        if (largo < cabeza || en + largo > f.size) { if (!moov) throw new NoSePuede("danado"); break; }
        const c: Caja = { tipo, en, largo, cabeza };
        if (tipo === "moov" || tipo === "moof") {
            if (largo > TOPE) throw new NoSePuede("danado");
            const b = await lee(f, en, largo); moov ||= tipo === "moov"; partido ||= tipo === "moof"; pistas.push(...await moovDe(f, b, en, cabeza, l, cambios));
        } else if (tipo === "mdat") datos.push({ en: en + cabeza, largo: largo - cabeza });
        else if (tipo === "emsg") { const b = await lee(f, en, Math.min(largo, 1 << 20)), t = limpio(letras(b, cabeza + 4, b.length).replace(/[^\x20-\x7e]+/g, " ")); if (t) pon(l, "Mensaje de la transmisión", t, "archivo"); cambios.push(...aVacio(c)); }
        else if (SE_BORRA.has(tipo)) {
            if (tipo === "uuid" || tipo === "meta") { const b = await lee(f, en, Math.min(largo, 2 << 20)); textoXmp(l, latin.decode(b)); if (tipo === "meta") datosDeMeta(b, cabeza, b.length, l); }
            cambios.push(...aVacio(c));
        } else if (!SUYAS.has(tipo)) { pon(l, "Datos del fabricante", limpio(tipo) || "al final del archivo", "equipo"); cambios.push(...aVacio(c)); }
        en += largo;
    }
    if (!moov) throw new NoSePuede("danado");
    // Lo que quedó pegado después de la última caja. Si lo cortado es el video mismo, no se toca.
    if (en < f.size && !SUYAS.has(letras(await lee(f, en, 8), 4, 4))) { pon(l, "Datos pegados al final", `${f.size - en} bytes`, "archivo"); cambios.push({ en, largo: f.size - en, por: new Uint8Array(0) }); }
    if (!partido) await sobrantes(f, pistas, datos, l, cambios);
    return { lectura: l, cambios };
}
/** Trozos que ninguna pista usa: lo que dejó un programa al cortar. Solo si se entiende dónde está cada cuadro de cada pista. */
async function sobrantes(f: Blob, pistas: Pista[], datos: { en: number; largo: number }[], l: Lectura, cambios: Cambio[]) {
    if (!pistas.length || pistas.some((x) => !x.completa || (x.quien === "soun" && x.fijo > 0 && x.fijo <= 16))) return;
    const usados = pistas.flatMap((x) => x.trozos).sort((a, b) => a.en - b.en); let k = 0;
    for (const d of datos) {
        let va = d.en; const fin = d.en + d.largo, libres: { en: number; largo: number }[] = [];
        for (; k < usados.length && usados[k]!.en < fin; k++) { const u = usados[k]!; if (u.en > va) libres.push({ en: va, largo: u.en - va }); va = Math.max(va, u.en + u.largo); }
        if (va < fin) libres.push({ en: va, largo: fin - va });
        for (const x of libres.slice(0, 2000)) if ((await lee(f, x.en, Math.min(x.largo, 1 << 20))).some((y) => y !== 0)) { pon(l, "Restos de lo que se cortó", "siguen dentro del video", "archivo"); cambios.push(x); }
    }
}
async function moovDe(f: Blob, b: Bytes, base: number, cabeza: number, l: Lectura, cambios: Cambio[]): Promise<Pista[]> {
    const v = vista(b), borradas = new Set<number>(), refs: Caja[] = [], pistas: Pista[] = []; let escala = 0;
    const recorre = (de: number, a: number, hondo: number) => {
        for (const c of cajas(b, de, a)) {
            const d = c.en + c.cabeza, fin = c.en + c.largo;
            if (c.tipo === "trak") { const pista = tablas(b, d, fin); if (pista) pistas.push({ ...pista, caja: { ...c, en: base + c.en } }); const oculta = pista && queEsLaPista(pista); if (oculta && pista) { pon(l, oculta.nombre, "va grabada dentro del video", oculta.grupo); borradas.add(pista.id); for (const t of pista.trozos) cambios.push({ en: t.en, largo: t.largo }); cambios.push(...aVacio({ ...c, en: base + c.en })); continue; } }
            if (SE_BORRA.has(c.tipo)) { if (c.tipo === "udta") datosDeUdta(b, d, fin, l); else if (c.tipo === "meta") datosDeMeta(b, d, fin, l); else if (c.tipo === "uuid") textoXmp(l, letras(b, d, c.largo - c.cabeza)); cambios.push(...aVacio({ ...c, en: base + c.en })); continue; }
            if (!SUYAS.has(c.tipo)) { pon(l, "Datos del fabricante", limpio(c.tipo) || "sin nombre", "equipo"); cambios.push(...aVacio({ ...c, en: base + c.en })); continue; }
            if (c.tipo === "mvhd") escala = v.getUint32(d + (b[d] === 1 ? 20 : 12));
            if (c.tipo === "mvhd" || c.tipo === "tkhd" || c.tipo === "mdhd") {
                const ancho = b[d] === 1 ? 16 : 8; if (d + 4 + ancho > fin) continue;
                const s = ancho === 16 ? Number(v.getBigUint64(d + 4)) : v.getUint32(d + 4), ms = (s - 2_082_844_800) * 1000;
                if (s && ms > -2e12 && ms < 4e12) pon(l, "Grabado", fecha(ms), "cuando"); cambios.push({ en: base + d + 4, largo: ancho });
            } else if (c.tipo === "hdlr" && fin - d > 24) {
                const nombre = limpio(letras(b, d + 24, fin - d - 24)); if (nombre && !/^((video|sound|audio)?_?handler?|core media \w+)$/i.test(nombre)) pon(l, "Programa de la pista", nombre, "equipo");
                cambios.push({ en: base + d + 12, largo: 12 }); cambios.push({ en: base + d + 24, largo: fin - d - 24 });
            } else if (c.tipo === "stsd") {
                for (const e of cajas(b, d + 8, fin)) { const p = e.en + e.cabeza; if (e.largo < 40 || DE_TEXTO.test(e.tipo)) continue; compra(b, e, base, l, cambios); cambios.push({ en: base + p + 12, largo: 4 }); if (e.largo >= 86 && v.getUint16(p + 24) && v.getUint16(p + 26)) { const n = b[p + 42]!; if (n > 0 && n < 32) { pon(l, "Codificador", letras(b, p + 43, n), "equipo"); cambios.push({ en: base + p + 42, largo: 32 }); } } }
            } else if (c.tipo === "tref") refs.push(c);
            else if (DENTRO.has(c.tipo) && hondo < 12) recorre(d, fin, hondo + 1);
        }
    };
    recorre(cabeza, b.length, 0);
    const capitulos = new Set<number>(); for (const r of refs) for (const h of cajas(b, r.en + r.cabeza, r.en + r.largo)) if (h.tipo === "chap") for (let i = h.en + 8; i + 4 <= h.en + h.largo; i += 4) capitulos.add(v.getUint32(i));
    for (const x of pistas) {
        if (escala && x.dura > 0 && x.muestra > 0 && (x.dura - x.muestra / escala > 1.5 || x.antes > 0.6)) avisa(l, "Está recortado, pero lo que se cortó sigue dentro: quien lo abra en un editor puede verlo.");
        if (x.quien === "soun" && x.apagada && x.trozos.length) avisa(l, "Tiene una pista de sonido apagada: no se oye, pero está.");
        if (/^(text|sbtl|subt|clcp)$/.test(x.quien)) {
            const t: string[] = []; for (const y of x.trozos.slice(0, 60)) t.push(utf8.decode((await lee(f, y.en, Math.min(y.largo, 2048))).subarray(2)));
            const todo = limpio(t.join(" ").replace(/\ufffd/g, " ")); if (capitulos.has(x.id)) { if (todo) avisa(l, `Tiene capítulos con nombre: ${t.map((q) => limpio(q.split("\0")[0]!)).filter(Boolean).slice(0, 5).join(", ")}.`); continue; }
            if (TELEMETRIA.test(todo)) { lugarEscrito(l, todo); pon(l, "Datos del vuelo o del viaje, cuadro a cuadro", todo, "toma"); borradas.add(x.id); for (const y of x.trozos) cambios.push({ en: y.en, largo: y.largo }); cambios.push(...aVacio(x.caja!)); }
            else if (todo) avisa(l, SUBTITULOS);
        } else if (/^(avc[13]|hvc1|hev1|dvh[1e]|jpeg|mjp[ab])$/.test(x.formato) && x.completa) await enCadaCuadro(f, x, l, cambios);
    }
    for (const r of refs) { const hijas = cajas(b, r.en + r.cabeza, r.en + r.largo); if (hijas.some((h) => { for (let i = h.en + 8; i + 4 <= h.en + h.largo; i += 4) if (borradas.has(v.getUint32(i))) return true; return false; })) cambios.push(...aVacio({ ...r, en: base + r.en })); }
    return pistas;
}
/** Dónde está cada cuadro de una pista. `completa`: las tablas calzan entre sí y se puede confiar en ellas. */
interface Pista { id: number; quien: string; formato: string; apagada: boolean; antes: number; trozos: { en: number; largo: number; son: number }[]; largos: (i: number) => number; fijo: number; completa: boolean; dura: number; muestra: number; prefijo: number; caja?: Caja }
function tablas(b: Uint8Array, de: number, a: number): Pista | null {
    const v = vista(b), busca = (...camino: string[]): Caja | undefined => { let x = de, y = a, r: Caja | undefined; for (const t of camino) { r = cajas(b, x, y).find((c) => c.tipo === t); if (!r) return undefined; x = r.en + r.cabeza; y = r.en + r.largo; } return r; }, tabla = (t: string) => busca("mdia", "minf", "stbl", t);
    const tk = busca("tkhd"), h = busca("mdia", "hdlr"), s = tabla("stsd"), md = busca("mdia", "mdhd"), el = busca("edts", "elst"); if (!tk || !h || tk.largo < 40 || h.largo < 24) return null;
    const quien = letras(b, h.en + h.cabeza + 8, 4), formato = s && s.largo > 24 ? letras(b, s.en + s.cabeza + 12, 4) : "", id = v.getUint32(tk.en + tk.cabeza + (b[tk.en + tk.cabeza] === 1 ? 20 : 12)), trozos: Pista["trozos"] = [];
    let dura = 0, muestra = 0, antes = 0, prefijo = 4; const apagada = !(b[tk.en + tk.cabeza + 3]! & 1);
    if (md && md.largo >= 32) { const d = md.en + md.cabeza, uno = b[d] === 1, e = v.getUint32(d + (uno ? 20 : 12)), n = uno ? Number(v.getBigUint64(d + 24)) : v.getUint32(d + 16); if (e && n < 2 ** 52 && n !== 0xffffffff) dura = n / e; }
    if (el) { const d = el.en + el.cabeza, uno = b[d] === 1, paso = uno ? 20 : 12, n = Math.min(v.getUint32(d + 4), Math.floor((el.largo - el.cabeza - 8) / paso)); for (let i = 0; i < n; i++) { const q = d + 8 + i * paso, media = uno ? Number(v.getBigInt64(q + 8)) : v.getInt32(q + 4); if (media >= 0) { if (!muestra && md) antes = media / (v.getUint32(md.en + md.cabeza + (b[md.en + md.cabeza] === 1 ? 20 : 12)) || Infinity); muestra += uno ? Number(v.getBigUint64(q)) : v.getUint32(q); } } }
    if (s && /^(avc|hvc|hev|dvh)/.test(formato)) { const t = letras(b, s.en, s.largo), q = Math.max(t.indexOf("avcC"), t.indexOf("hvcC")); if (q > 0) { const p = s.en + q + 4 + (t[q] === "a" ? 4 : 21); if (p < s.en + s.largo) prefijo = (b[p]! & 3) + 1; } }
    const z = tabla("stsz"), k = tabla("stsc"), o = tabla("stco"), o64 = tabla("co64"), of = o ?? o64, d = (c: Caja) => c.en + c.cabeza + 4, sin = { id, quien, formato, apagada, antes, trozos, largos: () => 0, fijo: 0, completa: false, dura, muestra, prefijo }; if (!z || !k || !of) return sin;
    const fijo = v.getUint32(d(z)), n = v.getUint32(d(z) + 4), nk = v.getUint32(d(k)), dicho = v.getUint32(d(of)), no = Math.min(dicho, Math.floor((of.largo - of.cabeza - 8) / (o ? 4 : 8))), cabe = fijo > 0 || d(z) + 8 + n * 4 <= z.en + z.largo, largos = (i: number) => fijo || (d(z) + 8 + i * 4 + 4 <= z.en + z.largo ? v.getUint32(d(z) + 8 + i * 4) : 0); let m = 0, r = 0, bien = cabe && no === dicho && nk > 0;
    for (let i = 0; i < no; i++) {
        while (r + 1 < nk && d(k) + 4 + (r + 1) * 12 + 12 <= k.en + k.largo && v.getUint32(d(k) + 4 + (r + 1) * 12) <= i + 1) r++;
        if (d(k) + 4 + r * 12 + 8 > k.en + k.largo) { bien = false; break; }
        const por = v.getUint32(d(k) + 8 + r * 12); let largo = 0, son = 0; for (; son < por && m < n; son++, m++) largo += largos(m);
        const p = d(of) + 4 + i * (o ? 4 : 8); trozos.push({ en: o ? v.getUint32(p) : Number(v.getBigUint64(p)), largo, son });
    }
    return { ...sin, trozos, largos, fijo, completa: bien && m === n };
}
/** Una canción comprada lleva dentro de la descripción del sonido el nombre y la cuenta de quien la compró. */
function compra(b: Uint8Array, e: Caja, base: number, l: Lectura, cambios: Cambio[]) {
    const v = vista(b), fin = e.en + e.largo, version = v.getUint16(e.en + e.cabeza + 8); for (const salto of [28, version === 1 ? 44 : version === 2 ? 64 : 28]) for (const h of cajas(b, e.en + e.cabeza + salto, fin)) if (h.tipo === "pinf" && !cambios.some((x) => x.en === base + h.en)) {
        const busca = (de: number, a: number, hondo: number): void => { for (const c of cajas(b, de, a)) if (c.tipo === "schi" && hondo < 4) busca(c.en + c.cabeza, c.en + c.largo, hondo + 1); else if (c.tipo === "name" || c.tipo === "user") pon(l, "Quién compró el archivo", utf8.decode(b.subarray(c.en + c.cabeza, c.en + c.largo)), "quien"); };
        pon(l, "Datos de la compra", "van dentro del sonido", "quien"); busca(h.en + h.cabeza, h.en + h.largo, 0); cambios.push(...aVacio({ ...h, en: base + h.en }));
    }
}
/** Pistas que no se ven ni se oyen. */
function queEsLaPista({ quien, formato }: Pista): { nombre: string; grupo: "toma" | "cuando" } | null {
    if (!OCULTAS.has(quien) && !OCULTAS.has(formato)) return null;
    return quien === "tmcd" || formato === "tmcd" ? { nombre: "Hora de grabación, cuadro a cuadro", grupo: "cuando" } : { nombre: "Pista de sensores (puede traer la ubicación)", grupo: "toma" };
}
/** Los mensajes propios de un cuadro H.264 o HEVC. Devuelve cuántos tapó. */
async function cuadroVideo(f: Blob, en: number, largo: number, prefijo: number, hevc: boolean, l: Lectura, cambios: Cambio[]): Promise<number> {
    const cabeza = hevc ? 2 : 1, b = await lee(f, en, Math.min(largo, 8192)); let p = 0, van = 0;
    for (let k = 0; k < 12 && p + prefijo + 2 < b.length; k++) {
        let n = 0; for (let j = 0; j < prefijo; j++) n = n * 256 + b[p + j]!; p += prefijo; if (!n || p + n > largo) break;
        const tipo = hevc ? (b[p]! >> 1) & 63 : b[p]! & 31; if (hevc ? tipo < 32 : tipo >= 1 && tipo <= 5) break;
        if (hevc ? tipo === 39 || tipo === 40 : tipo === 6) for (const m of propios(p + n <= b.length ? b.subarray(p, p + n) : await lee(f, en + p, n), cabeza)) {
            van++; const dice = limpio(m.dice.replace(/[^\x20-\x7e]+/g, " ")); if (/^x26[45] /.test(dice)) pon(l, "Codificador", dice.slice(0, 60), "equipo"); else { lugarEscrito(l, dice); pon(l, "Datos dentro de cada cuadro", dice || "sin texto", "toma"); }
            cambios.push({ en: en + p + m.de, largo: m.por.length, por: m.por });
        }
        p += n;
    }
    return van;
}
/**
 * Un video H.264 o HEVC puede llevar datos propios dentro de cada cuadro (mensajes SEI de tipo 5): las cámaras de auto ponen ahí la posición y la patente.
 * Se tapan sin cambiar el largo: la imagen no los usa. Los «00 00 03» se respetan, porque el decodificador los cuenta.
 */
async function enCadaCuadro(f: Blob, x: Pista, l: Lectura, cambios: Cambio[]) {
    if (/^(jpeg|mjp[ab])$/.test(x.formato)) { let i = 0, van = 0; for (const t of x.trozos) { let en = t.en; for (let q = 0; q < t.son; q++, i++) { if ((i >= 150 && !van) || i > 400_000) return; const largo = x.largos(i); van += cuadroJpeg(await lee(f, en, Math.min(largo, 65_536)), en, l, cambios); en += largo; } } return; }
    const hevc = !x.formato.startsWith("avc"); let i = 0, van = 0;
    for (const t of x.trozos) {
        let en = t.en;
        for (let q = 0; q < t.son; q++, i++) {
            // Si en los primeros cuadros no hay, no se recorre una hora de video.
            if ((i >= 150 && van < 2) || i > 400_000) return;
            const largo = x.largos(i); van += await cuadroVideo(f, en, largo, x.prefijo, hevc, l, cambios);
            en += largo;
        }
    }
}
/** En MJPEG cada cuadro es una foto entera, con su comentario y su ficha. Se tapan con el mismo largo. */
function cuadroJpeg(b: Bytes, base: number, l: Lectura, cambios: Cambio[]): number {
    if (b[0] !== 0xff || b[1] !== 0xd8) return 0; let p = 2, van = 0;
    while (p + 4 < b.length && b[p] === 0xff) {
        const m = b[p + 1]!; if (m === 0xda || m === 0xd9) break; const n = (b[p + 2]! << 8) | b[p + 3]!; if (n < 2) break;
        // APP0 y APP14 dicen cómo mostrar el cuadro; APP2, sus colores.
        if (m === 0xfe || (m >= 0xe1 && m <= 0xef && m !== 0xe2 && m !== 0xee)) { const d = b.subarray(p + 4, p + 2 + n); if (d.some((x) => x !== 0)) { van++; const t = limpio(latin.decode(d.subarray(0, 300)).replace(/[^\x20-\x7e\xa0-\xff]+/g, " ")); if (/^Lavc/.test(t)) pon(l, "Codificador", t, "equipo"); else { lugarEscrito(l, t); pon(l, "Datos dentro de cada cuadro", t || "sin texto", "toma"); } cambios.push({ en: base + p + 1, largo: 1, por: new Uint8Array([0xfe]) }, { en: base + p + 4, largo: n - 2 }); } }
        p += 2 + n;
    }
    return van;
}
/** Los cuadros de un AVI van uno tras otro dentro de «movi», a veces en grupos. */
async function cuadrosAvi(f: Blob, de: number, a: number, l: Lectura, cambios: Cambio[]) {
    let en = de, i = 0, van = 0;
    while (en + 8 <= a && i < 400_000) {
        const h = await lee(f, en, 12), id = letras(h, 0, 4), n = vista(h).getUint32(4, true); if (id === "LIST") { en += 12; continue; } if (en + 8 + n > f.size) break;
        if (/^\d\dd[bc]$/.test(id) && n > 4) { i++; if (h[8] === 0xff && h[9] === 0xd8) van += cuadroJpeg(await lee(f, en + 8, Math.min(n, 65_536)), en + 8, l, cambios); if (i >= 150 && !van) return; }
        en += 8 + n + (n & 1);
    }
}
function propios(b: Bytes, cabeza: number): { de: number; por: Bytes; dice: string }[] {
    // Posición real de cada byte útil, saltando los que solo evitan confusiones.
    const pos: number[] = [], sale: { de: number; por: Bytes; dice: string }[] = []; for (let i = cabeza, ceros = 0; i < b.length; i++) { if (ceros >= 2 && b[i] === 3) { ceros = 0; continue; } pos.push(i); ceros = b[i] === 0 ? ceros + 1 : 0; }
    let q = 0;
    while (q + 2 < pos.length) {
        let tipo = 0, n = 0; while (b[pos[q]!] === 255) { tipo += 255; q++; } tipo += b[pos[q++]!] ?? 0; while (b[pos[q]!] === 255) { n += 255; q++; } n += b[pos[q++]!] ?? 0; if (!n || q + n > pos.length) break;
        if (tipo === 5) {
            const de = pos[q]!, por = b.slice(de, pos[q + n - 1]! + 1); let dice = ""; if (por.some((y) => y !== 0x55 && y !== 0 && y !== 3)) {
                for (let i = q + 16; i < q + n && dice.length < 600; i++) dice += String.fromCharCode(b[pos[i]!]!);
                for (let i = 0; i < por.length; i++) { if (por[i] === 0 && por[i + 1] === 0 && por[i + 2] === 3) { i += 2; continue; } por[i] = 0x55; } sale.push({ de, por, dice });
            }
        }
        q += n;
    }
    return sale;
}
function datosDeUdta(b: Uint8Array, de: number, a: number, l: Lectura) {
    const v = vista(b);
    for (const c of cajas(b, de, a)) {
        const d = c.en + c.cabeza, fin = c.en + c.largo;
        if (c.tipo === "meta") datosDeMeta(b, d, fin, l);
        else if (c.tipo === "loci" && fin - d > 20) { let i = d + 6; while (i < fin && b[i]) i++; i += 2; if (i + 8 <= fin) lugar(l, v.getInt32(i + 4) / 65536, v.getInt32(i) / 65536); }
        else if (c.tipo.startsWith("©") && fin - d > 4) dato(l, c.tipo, utf8.decode(b.subarray(d + 4, Math.min(fin, d + 4 + v.getUint16(d)))));
        else if (c.tipo === "chpl" && fin - d > 9) { const q: string[] = []; for (let i = d + 9; i + 9 < fin && q.length < 200;) { const n = b[i + 8]!; q.push(utf8.decode(b.subarray(i + 9, Math.min(fin, i + 9 + n)))); i += 9 + n; } capitulos(l, q); }
        else if (c.tipo === "XMP_") textoXmp(l, letras(b, d, fin - d));
        else if (/^(cprt|auth|titl|dscp|perf|gnre|albm|yrrc)$/.test(c.tipo) && fin - d > 6) dato(l, c.tipo, utf8.decode(b.subarray(d + 6, fin)));
        else if (fin - d > 1 && c.tipo !== "free") pon(l, "Datos del fabricante", c.tipo, "equipo");
    }
}
/** «meta»: la lista de iTunes (con o sin claves propias, como las de Apple y Android). */
function datosDeMeta(b: Uint8Array, de: number, a: number, l: Lectura) {
    const v = vista(b), dentro = cajas(b, de, a).some((c) => c.tipo === "hdlr") ? cajas(b, de, a) : cajas(b, de + 4, a), claves: string[] = [];
    const k = dentro.find((c) => c.tipo === "keys"); if (k) for (const c of cajas(b, k.en + k.cabeza + 8, k.en + k.largo)) claves.push(utf8.decode(b.subarray(c.en + 8, c.en + c.largo)));
    for (const lista of dentro.filter((c) => c.tipo === "ilst")) for (const c of cajas(b, lista.en + lista.cabeza, lista.en + lista.largo)) {
        const hijas = cajas(b, c.en + c.cabeza, c.en + c.largo), dd = hijas.find((x) => x.tipo === "data"), nm = hijas.find((x) => x.tipo === "name"); if (!dd || dd.largo < 17) continue;
        const clave = nm ? utf8.decode(b.subarray(nm.en + nm.cabeza + 4, nm.en + nm.largo)) : claves[v.getUint32(c.en + 4) - 1] ?? c.tipo, clase = v.getUint32(dd.en + 8) & 0xffffff, val = b.subarray(dd.en + 16, dd.en + dd.largo);
        if (clase === 1) dato(l, clave, utf8.decode(val)); else if (clase === 13 || clase === 14) pon(l, "Carátula", "una imagen", "archivo");
    }
}
function textoXmp(l: Lectura, t: string) {
    for (const [r, n, g] of [[/<(?:dc:creator|xmpDM:artist)>[\s\S]*?<rdf:li[^>]*>([^<]+)/, "Autor", "quien"], [/(?:xmp:CreatorTool(?:="|>))([^<"]+)/, "Programa", "equipo"], [/(?:xmp:CreateDate(?:="|>))([^<"]+)/, "Fecha", "cuando"], [/(?:photoshop:City(?:="|>))([^<"]+)/, "Ciudad", "quien"]] as const) { const m = r.exec(t); if (m) pon(l, n, m[1]!, g); }
    if (/<x:xmpmeta|<rdf:RDF/.test(t)) pon(l, "Ficha XMP", "del programa que lo editó", "archivo"); else if (/c2pa|jumb/.test(t)) pon(l, "Credenciales de contenido", "quién lo hizo y con qué, firmado", "quien");
}

// ── MKV y WebM ──
const SEGMENTO = 0x18538067, INFO = 0x1549A966, PISTAS = 0x1654AE6B, ETIQUETAS = 0x1254C367, ADJUNTOS = 0x1941A469, GRUPO = 0x1F43B675, CAPITULOS = 0x1043A770, VACIO = 0xEC;
function vint(b: Uint8Array, en: number, marca: boolean): { n: number; largo: number; sin: boolean } | null {
    const p = b[en]; if (!p) return null; const largo = Math.clz32(p) - 23; if (largo > 8 || en + largo > b.length) return null;
    let n = marca ? p : p & (0xff >> largo), unos = (p & (0xff >> largo)) === (0xff >> largo); for (let i = 1; i < largo; i++) { n = n * 256 + b[en + i]!; unos &&= b[en + i] === 0xff; }
    return { n, largo, sin: unos };
}
interface Pieza { id: number; en: number; cabeza: number; largo: number; sin: boolean }
function pieza(b: Uint8Array, en: number, base = 0): Pieza | null { const i = vint(b, en, true), t = i && vint(b, en + i.largo, false); return i && t ? { id: i.n, en: base + en, cabeza: i.largo + t.largo, largo: i.largo + t.largo + (t.sin ? 0 : t.n), sin: t.sin } : null; }
function piezas(b: Uint8Array, de: number, a: number, base = 0): Pieza[] { const l: Pieza[] = []; while (de < a && l.length < 50_000) { const p = pieza(b, de, base); if (!p || p.sin || de + p.largo > a) break; l.push(p); de += p.largo; } return l; }
/** «Void»: un hueco del mismo largo, que todo reproductor se salta. */
function hueco(en: number, largo: number): Cambio[] {
    if (largo < 2) return [{ en, largo }];
    if (largo <= 128) return [{ en, largo: 2, por: new Uint8Array([0xec, 0x80 | (largo - 2)]) }, { en: en + 2, largo: largo - 2 }];
    const b = new Uint8Array(9); b[0] = 0xec; b[1] = 1; let q = largo - 9; for (let i = 8; i > 1; i--) { b[i] = q % 256; q = Math.floor(q / 256); } return [{ en, largo: 9, por: b }, { en: en + 9, largo: largo - 9 }];
}
/** Un relleno debería venir en ceros. Si no, guarda lo que había antes ahí. */
async function relleno(f: Blob, en: number, largo: number, l: Lectura, cambios: Cambio[]) { const b = await lee(f, en, largo); if (b.some((x) => x !== 0)) { pon(l, "Restos de lo que se borró", limpio(utf8.decode(b).replace(/[^\p{L}\p{N}\p{P} ]+/gu, " ")).slice(0, 120) || "dentro del relleno", "archivo"); cambios.push({ en, largo }); } }
/** Cómo viene escrito el video de cada pista de un MKV, si es de los que pueden llevar datos en cada cuadro. */
const SUBTITULOS = "Tiene subtítulos en una pista aparte: se pueden leer aunque no se muestren.";
/** Lo que un sonido o unos subtítulos llevan escrito en su cabecera. Se cambia sin mover nada: mismo largo. */
function cabeceraPista(b: Uint8Array, pista: Pieza, base: number, l: Lectura, cambios: Cambio[]): boolean {
    const h = piezas(b, pista.en + pista.cabeza, pista.en + pista.largo), x = h.find((y) => y.id === 0x63A2), codec = h.find((y) => y.id === 0x86), como = codec ? latin.decode(b.subarray(codec.en + codec.cabeza, codec.en + codec.largo)).replace(/\0+$/, "") : "";
    const enciende = h.find((y) => y.id === 0xB9); if (como.startsWith("A_") && enciende && b.subarray(enciende.en + enciende.cabeza, enciende.en + enciende.largo).every((q) => q === 0)) avisa(l, "Tiene una pista de sonido apagada: no se oye, pero está.");
    if (como.startsWith("S_")) avisa(l, SUBTITULOS); if (!x || h.some((y) => y.id === 0x6D80)) return false;
    const de = x.en + x.cabeza, d = b.subarray(de, x.en + x.largo), v = vista(d);
    // Los comentarios de Vorbis: se deja una marca de espacios del mismo largo y ningún comentario.
    const comenta = (i: number, largo: number, marco: number): boolean => {
        if (largo < 8 + marco || i + largo > d.length) return false; const n = v.getUint32(i, true); if (n + 8 > largo) return false; let k = i + 4 + n; const cuantas = v.getUint32(k, true); k += 4; if (!cuantas) return false;
        for (let j = 0; j < Math.min(cuantas, 200) && k + 4 <= i + largo; j++) { const m = v.getUint32(k, true); if (k + 4 + m > i + largo) break; const t = utf8.decode(d.subarray(k + 4, k + 4 + m)), q = t.indexOf("="); dato(l, t.slice(0, q), t.slice(q + 1)); k += 4 + m; }
        const por = new Uint8Array(largo - marco).fill(32), w = new DataView(por.buffer); w.setUint32(0, por.length - 8, true); w.setUint32(por.length - 4, 0, true); cambios.push({ en: base + de + i, largo: por.length, por }); return true;
    };
    if (como === "A_VORBIS" && d[0] === 2) { let i = 1; const largos: number[] = []; for (let j = 0; j < 2; j++) { let n = 0; while (d[i] === 255) { n += 255; i++; } n += d[i++] ?? 0; largos.push(n); } const c = i + largos[0]!; return d[c] === 3 && comenta(c + 7, largos[1]! - 7, 1); }
    if (como === "A_FLAC" && letras(d, 0, 4) === "fLaC") {
        let toco = false; for (let i = 4; i + 4 <= d.length;) { const q = d[i]!, n = (d[i + 1]! << 16) | (d[i + 2]! << 8) | d[i + 3]!; if (i + 4 + n > d.length) break; if ((q & 127) === 4) toco = comenta(i + 4, n, 0) || toco; else if ((q & 127) === 6 || (q & 127) === 2) { pon(l, (q & 127) === 6 ? "Carátula" : "Datos de un programa", "dentro del sonido", "archivo"); cambios.push({ en: base + de + i, largo: 1, por: new Uint8Array([(q & 128) | 1]) }, { en: base + de + i + 4, largo: n }); toco = true; } i += 4 + n; if (q & 128) break; }
        return toco;
    }
    if (como === "S_TEXT/ASS" || como === "S_TEXT/SSA") {
        // Una línea que empieza con «;» es un comentario: se tapa entera y la hoja sigue igual.
        let i = 0, toco = false, parte = ""; while (i < d.length) {
            let j = i; while (j < d.length && d[j] !== 10 && d[j] !== 13) j++; const t = utf8.decode(d.subarray(i, j)).replace(/^\ufeff/, ""), k = /^\s*([^:;[\]]+):\s*(.*)$/.exec(t); if (/^\s*\[/.test(t)) parte = t.toLowerCase();
            const nota = /^\s*(?:;|!:)/.test(t), ajeno = parte.includes("garbage") || parte.includes("aegisub"), suya = k && /^(?:title|original .*|synch point|script updated by|update details|audio.*|video.*|keyframes.*|export .*|last style storage|automation .*|scroll position|active line)$/i.test(k[1]!.trim());
            if (j > i && !/^\s*\[/.test(t) && (nota || ajeno || suya)) { const q = limpio((k ? k[2]! : t).replace(/^\s*(?:;|!:)/, "")); if (q) { if (k && /^(?:audio|video|keyframes) file|^last style/i.test(k[1]!)) pon(l, "Carpeta o archivo de tu equipo", q, "quien"); else if (!k || !/^(?:scroll|active|video (?:ar|zoom|position))/i.test(k[1]!)) pon(l, k ? `Subtítulos, ${k[1]!.trim()}` : "Nota de los subtítulos", q, "quien"); const por = new Uint8Array(j - i).fill(32); por[0] = 59; cambios.push({ en: base + de + i, largo: por.length, por }); toco = true; } }
            i = j + 1;
        }
        return toco;
    }
    return false;
}
interface Escrito { foto: boolean; hevc: boolean; prefijo: number }
function escritura(b: Uint8Array, pista: Pieza): [number, Escrito] | null {
    const h = piezas(b, pista.en + pista.cabeza, pista.en + pista.largo), de = (id: number) => { const x = h.find((y) => y.id === id); return x ? b.subarray(x.en + x.cabeza, x.en + x.largo) : new Uint8Array(0); };
    const numero = de(0xD7).reduce((s, x) => s * 256 + x, 0), como = latin.decode(de(0x86)), propio = de(0x63A2); if (!numero || h.some((x) => x.id === 0x6D80)) return null;
    if (como === "V_MJPEG") return [numero, { foto: true, hevc: false, prefijo: 0 }]; const hevc = como === "V_MPEGH/ISO/HEVC", i = hevc ? 21 : 4; return (hevc || como === "V_MPEG4/ISO/AVC") && propio.length > i ? [numero, { foto: false, hevc, prefijo: (propio[i]! & 3) + 1 }] : null;
}
async function mkv(f: Blob): Promise<Examen> {
    const l = VACIA(), cambios: Cambio[] = [], cabeza = await lee(f, 0, 4096), e = pieza(cabeza, 0), s = e && pieza(cabeza, e.largo, 0); if (!e || !s || s.id !== SEGMENTO) throw new NoSePuede("danado");
    const fin = s.sin ? f.size : Math.min(f.size, s.en + s.largo); let en = s.en + s.cabeza, vio = false; const video = new Map<number, Escrito>(); let cuadros = 0, tapados = 0;
    /** Un bloque suelto o dentro de su grupo. */
    const bloque = async (en: number, p: Pieza): Promise<void> => {
        if (p.id === 0xA0) { let i = en + p.cabeza; while (i < en + p.largo) { const q = pieza(await lee(f, i, 16), 0); if (!q || q.sin) return; if (q.id === 0xA1) await bloque(i, q); i += q.largo; } return; }
        const h = await lee(f, en + p.cabeza, 12), t = vint(h, 0, false), que = t && video.get(t.n); if (!t || !que || h[t.largo + 2]! & 6 || (cuadros++ >= 150 && tapados < 2) || cuadros > 400_000) return;
        const de = en + p.cabeza + t.largo + 3, largo = p.largo - p.cabeza - t.largo - 3; tapados += que.foto ? cuadroJpeg(await lee(f, de, Math.min(largo, 65_536)), de, l, cambios) : await cuadroVideo(f, de, largo, que.prefijo, que.hevc, l, cambios);
    };
    for (let i = 0; en < fin && i < 500_000; i++) {
        const p = pieza(await lee(f, en, 16), 0); if (!p) break;
        // Lo que graba un navegador no dice cuánto mide cada grupo: se avanza por lo que trae dentro.
        if (p.sin) { if (p.id !== GRUPO) break; en += p.cabeza; continue; }
        if (p.id === 0xA3 || p.id === 0xA0) await bloque(en, p);
        if (p.id === GRUPO && video.size && (cuadros < 150 || tapados > 1)) { const antes = tapados; let suma: Pieza | null = null; for (let i = en + p.cabeza; i < en + p.largo && i < f.size;) { const q = pieza(await lee(f, i, 16), 0); if (!q || q.sin) break; if (q.id === 0xBF) suma = { ...q, en: i }; else if (q.id === 0xA3 || q.id === 0xA0) await bloque(i, q); i += q.largo; } if (suma && tapados > antes) cambios.push(...hueco(suma.en, suma.largo)); }
        if (en + p.largo > f.size) { if (!vio) throw new NoSePuede("danado"); break; }
        const c = { en, largo: p.largo };
        if (p.id === VACIO && p.largo <= TOPE) await relleno(f, en + p.cabeza, p.largo - p.cabeza, l, cambios);
        if (p.id === CAPITULOS && p.largo <= TOPE) { const b = await lee(f, en, p.largo), nombres: string[] = [], busca = (de: number, a: number, hondo: number) => { for (const h of piezas(b, de, a)) { if (h.id === 0x85) nombres.push(limpio(utf8.decode(b.subarray(h.en + h.cabeza, h.en + h.largo)))); else if ([0x45B9, 0xB6, 0x80].includes(h.id) && hondo < 6) busca(h.en + h.cabeza, h.en + h.largo, hondo + 1); } }; busca(p.cabeza, b.length, 0); if (nombres.length) avisa(l, `Tiene capítulos con nombre: ${nombres.slice(0, 5).join(", ")}.`); }
        if ([INFO, PISTAS, ETIQUETAS, ADJUNTOS].includes(p.id)) {
            if (p.id !== ADJUNTOS && p.largo > TOPE) throw new NoSePuede("danado");
            const b = p.id === ADJUNTOS ? await lee(f, en, Math.min(p.largo, 1 << 20)) : await lee(f, en, p.largo); vio ||= p.id === PISTAS;
            if (p.id === ADJUNTOS) { pon(l, "Archivos adjuntos", "dentro del video", "archivo"); let k = p.cabeza, van = 0; for (; k + 12 < b.length && van < 50; van++) { const q = pieza(b, k); if (!q || q.sin || q.id !== 0x61A7) break; let i = q.en + q.cabeza, nombre = ""; while (i < Math.min(b.length, q.en + q.largo)) { const h = pieza(b, i); if (!h || h.sin) break; if (h.id === 0x466E) { nombre = utf8.decode(b.subarray(h.en + h.cabeza, Math.min(b.length, h.en + h.largo))); break; } i += h.largo; } if (/^(small_)?cover/i.test(nombre)) pon(l, "Carátula", "una imagen", "archivo"); else adjunto(l, nombre); k = q.en + q.largo; } if (!van) adjunto(l, ""); cambios.push(...hueco(c.en, c.largo)); }
            else if (p.id === ETIQUETAS) {
                for (const t of piezas(b, p.cabeza, b.length)) for (const st of piezas(b, t.en + t.cabeza, t.en + t.largo).filter((x) => x.id === 0x67C8)) { const h = piezas(b, st.en + st.cabeza, st.en + st.largo), de = (id: number) => { const x = h.find((y) => y.id === id); return x ? utf8.decode(b.subarray(x.en + x.cabeza, x.en + x.largo)) : ""; }; if (!/^(DURATION|BPS|NUMBER_OF|_STAT)/.test(de(0x45A3))) dato(l, de(0x45A3), de(0x4487)); }
                cambios.push(...hueco(c.en, c.largo));
            } else {
                for (const h of piezas(b, p.cabeza, b.length)) if (h.id === VACIO) await relleno(f, en + h.en + h.cabeza, h.largo - h.cabeza, l, cambios);
                if (p.id === PISTAS) for (const h of piezas(b, p.cabeza, b.length)) { const q = h.id === 0xAE ? escritura(b, h) : null; if (q) video.set(...q); }
                const hijas = piezas(b, p.cabeza, b.length); let toco = false; if (p.id === PISTAS) for (const h of hijas) if (h.id === 0xAE && cabeceraPista(b, h, en, l, cambios)) toco = true;
                const todas = p.id === INFO ? hijas : hijas.flatMap((h) => (h.id === 0xAE ? piezas(b, h.en + h.cabeza, h.en + h.largo) : [h]));
                for (const h of todas) {
                    const texto = () => utf8.decode(b.subarray(h.en + h.cabeza, h.en + h.largo));
                    if (h.id === 0x7BA9) { dato(l, "title", texto()); toco = true; cambios.push(...hueco(en + h.en, h.largo)); }
                    else if (h.id === 0x4461) { const x = vista(b); if (h.largo - h.cabeza === 8) pon(l, "Grabado", fecha(Date.UTC(2001, 0, 1) + Number(x.getBigInt64(h.en + h.cabeza) / 1_000_000n)), "cuando"); toco = true; cambios.push(...hueco(en + h.en, h.largo)); }
                    else if (p.id === INFO && [0x7384, 0x3C83AB, 0x3E83BB, 0x73A4, 0x3CB923, 0x3EB923, 0x4444].includes(h.id)) { if ([0x7384, 0x3C83AB, 0x3E83BB].includes(h.id)) pon(l, "Nombre original del archivo", texto(), "archivo"); toco = true; cambios.push(...hueco(en + h.en, h.largo)); }
                    else if (p.id === PISTAS && h.id === 0x536E) { pon(l, "Nombre de la pista", texto(), "archivo"); toco = true; cambios.push(...hueco(en + h.en, h.largo)); }
                    // El programa es obligatorio en el formato: queda vacío.
                    else if (p.id === INFO && (h.id === 0x4D80 || h.id === 0x5741)) { dato(l, "encoder", texto()); toco = true; cambios.push({ en: en + h.en + h.cabeza, largo: h.largo - h.cabeza }); }
                }
                if (toco) for (const h of hijas) if (h.id === 0xBF) cambios.push(...hueco(en + h.en, h.largo));
            }
        }
        en += p.largo;
    }
    if (!vio) throw new NoSePuede("danado");
    return { lectura: l, cambios };
}

// ── MP3 y las etiquetas que otros audios le copian ──
const seguro = (b: Uint8Array, i: number) => ((b[i]! & 127) << 21) | ((b[i + 1]! & 127) << 14) | ((b[i + 2]! & 127) << 7) | (b[i + 3]! & 127);
function textoId3(b: Uint8Array): string { const t = b.subarray(1); return (b[0] === 1 ? new TextDecoder(t[0] === 0xfe ? "utf-16be" : "utf-16le") : b[0] === 2 ? new TextDecoder("utf-16be") : b[0] === 3 ? utf8 : latin).decode(t).replace(/^\ufeff/, ""); }
async function id3(f: Blob, en: number, l: Lectura): Promise<number> {
    const h = await lee(f, en, 10); if (h.length < 10 || letras(h, 0, 3) !== "ID3") return 0;
    const largo = 10 + seguro(h, 6) + (h[5]! & 16 ? 10 : 0), b = await lee(f, en, Math.min(largo, TOPE)), v2 = h[3] === 2, v = vista(b), marcas: string[] = []; let i = 10; if (h[5]! & 64 && b.length > 14) i += h[3] === 4 ? seguro(b, 10) : v.getUint32(10) + 4;
    while (i + (v2 ? 6 : 10) < b.length) {
        const id = letras(b, i, v2 ? 3 : 4), n = v2 ? (b[i + 3]! << 16) | (b[i + 4]! << 8) | b[i + 5]! : h[3] === 4 ? seguro(b, i + 4) : v.getUint32(i + 4), d = i + (v2 ? 6 : 10); if (!/^[A-Z0-9]{3,4}$/.test(id) || n < 1 || d + n > b.length) break;
        const c = b.subarray(d, d + n); if (/^(APIC|PIC)$/.test(id)) pon(l, "Carátula", "una imagen", "archivo"); else if (/^(COMM|COM|USLT|ULT)$/.test(id)) dato(l, "comment", textoId3(new Uint8Array([c[0]!, ...c.subarray(4)]))); else if (/^T(XXX|XX)$/.test(id)) { const [k, ...r] = textoId3(c).split("\0"); dato(l, k || "Texto", r.join(" ")); } else if (id.startsWith("T")) dato(l, { TT2: "TIT2", TP1: "TPE1", TAL: "TALB", TYE: "TYER", TEN: "TENC" }[id] ?? id, textoId3(c)); else if (id === "GEOB" || id === "GEO") { const p = c.indexOf(0, 1); pon(l, "Archivo adjunto", "dentro de la etiqueta", "archivo"); adjunto(l, p < 0 ? "" : textoId3(new Uint8Array([c[0]!, ...c.subarray(p + 1, p + 300)])).split("\0")[0]!); } else if (id === "CHAP") { let p = c.indexOf(0) + 17; while (p > 16 && p + 10 < n) { const m = h[3] === 4 ? seguro(c, p + 4) : vista(c).getUint32(p + 4); if (m < 1 || p + 10 + m > n) break; if (letras(c, p, 4) === "TIT2") marcas.push(textoId3(c.subarray(p + 10, p + 10 + m))); p += 10 + m; } } else if (id === "PRIV" || id === "UFID") pon(l, "Datos del programa", letras(c, 0, 60), "equipo"); else if (id === "GPS ") pon(l, "Ubicación", "", "quien");
        i = d + n;
    }
    capitulos(l, marcas); return Math.min(largo, f.size - en);
}
/** Las etiquetas que van pegadas al final. */
async function cola(f: Blob, en: number, l: Lectura, cambios: Cambio[]) {
    let fin = f.size;
    for (let i = 0; i < 6; i++) {
        const t = await lee(f, Math.max(en, fin - 256), Math.min(256, fin - en)), n = t.length, c128 = n >= 128 ? letras(t, n - 128, 3) : "";
        if (c128 === "TAG") { const p = n - 128; dato(l, "title", letras(t, p + 3, 30)); dato(l, "artist", letras(t, p + 33, 30)); dato(l, "album", letras(t, p + 63, 30)); dato(l, "date", letras(t, p + 93, 4)); dato(l, "comment", letras(t, p + 97, 28)); fin -= 128; if (fin >= 227 + en && letras(await lee(f, fin - 227, 4), 0, 4) === "TAG+") fin -= 227; }
        else if (n >= 32 && letras(t, n - 32, 8) === "APETAGEX") { const v = vista(t), largo = v.getUint32(n - 20, true) + (v.getUint32(n - 12, true) & 0x80000000 ? 32 : 0); if (largo < 32 || largo > fin - en) break; ape(l, await lee(f, fin - largo, largo)); fin -= largo; }
        else if (n >= 9 && letras(t, n - 9, 9) === "LYRICS200") { const largo = Number(letras(t, n - 15, 6)) + 15; if (!(largo > 15) || largo > fin - en) break; pon(l, "Letra de la canción", "dentro del archivo", "archivo"); fin -= largo; }
        else if (n >= 10 && letras(t, n - 10, 3) === "3DI") { fin -= seguro(t, n - 4) + 20; if (fin <= en) throw new NoSePuede("danado"); }
        else break;
    }
    if (fin < f.size) cambios.push({ en: fin, largo: f.size - fin, por: new Uint8Array(0) });
}
async function mp3(f: Blob): Promise<Examen> {
    const l = VACIA(), cambios: Cambio[] = []; let en = 0; for (let i = 0; i < 8; i++) { const n = await id3(f, en, l); if (!n) break; en += n; } if (en) cambios.push({ en: 0, largo: en, por: new Uint8Array(0) });
    const g = await lee(f, en, 4096), k = g.findIndex((x, i) => x === 0xff && (g[i + 1]! & 0xe0) === 0xe0 && (g[i + 1]! & 0x18) !== 8); if (k < 0) throw new NoSePuede("danado");
    if (k > 0 && k < 4096) cambios.push({ en, largo: k, por: new Uint8Array(0) });
    await cola(f, en, l, cambios);
    return { lectura: l, cambios };
}
function ape(l: Lectura, b: Uint8Array) { const v = vista(b); let i = letras(b, 0, 8) === "APETAGEX" ? 32 : 0; while (i + 9 < b.length - 32) { const n = v.getUint32(i, true); let k = i + 8; while (k < b.length && b[k]) k++; if (k + 1 + n > b.length) break; dato(l, letras(b, i + 8, k - i - 8), utf8.decode(b.subarray(k + 1, k + 1 + Math.min(n, 400)))); i = k + 1 + n; } }

// ── WAV, AVI y AIFF ──
const DE_WAV = new Set(["fmt ", "data", "fact", "ds64", "smpl", "cue ", "wavl", "slnt", "plst", "inst"]), DE_AIFF = new Set(["COMM", "SSND", "FVER", "MARK", "INST", "MIDI"]);
function listaInfo(b: Uint8Array, de: number, a: number, l: Lectura) { const v = vista(b); while (de + 8 <= a) { const n = v.getUint32(de + 4, true); if (de + 8 + n > a) break; dato(l, letras(b, de, 4), utf8.decode(b.subarray(de + 8, de + 8 + n))); de += 8 + n + (n & 1); } }
async function riff(f: Blob, avi: boolean, aiff: boolean): Promise<Examen> {
    const l = VACIA(), cambios: Cambio[] = [], h = await lee(f, 0, 12), chico = !aiff; let en = 12, sonido = false, quitado = 0;
    for (let i = 0; en + 8 <= f.size && i < 100_000; i++) {
        const c = await lee(f, en, 12), id = letras(c, 0, 4), v = vista(c); let n = v.getUint32(4, chico); if (id === "data" && n === 0xffffffff) n = f.size - en - 8;
        const largo = Math.min(8 + n + (n & 1), f.size - en), clase = c.length >= 12 ? letras(c, 8, 4) : ""; if (8 + n > f.size - en && !sonido && id !== "data" && id !== "SSND" && clase !== "movi") throw new NoSePuede("danado");
        if (avi) {
            if (id === "LIST" && clase === "hdrl") aviDentro(await lee(f, en, Math.min(largo, TOPE)), en, 12, l, cambios);
            else if (id === "LIST" && clase === "movi") { sonido = true; await cuadrosAvi(f, en + 12, en + largo, l, cambios); }
            else if (id !== "idx1" && !(id === "RIFF")) { if (clase === "INFO") listaInfo(await lee(f, en, Math.min(largo, TOPE)), 12, largo, l); else if (id !== "JUNK") pon(l, "Datos del fabricante", id, "equipo"); cambios.push({ en, largo: 4, por: new Uint8Array([74, 85, 78, 75]) }, { en: en + 8, largo: largo - 8 }); }
            if (id === "RIFF") { en += 12; continue; }
        } else {
            sonido ||= id === "data" || id === "SSND";
            if (aiff && id === "MARK" && largo < 1 << 20) { const b = await lee(f, en, largo), q: string[] = [], m = vista(b).getUint16(8); for (let k = 10, j = 0; j < m && k + 7 <= b.length; j++) { const s = b[k + 6]!; q.push(utf8.decode(b.subarray(k + 7, k + 7 + s))); k += 7 + s + ((s + 1) & 1); } const con = q.map(limpio).filter(Boolean); if (con.length) avisa(l, `Tiene marcas con nombre: ${con.slice(0, 5).join(", ").slice(0, 200)}.`); }
            if (!(aiff ? DE_AIFF : DE_WAV).has(id)) {
                const b = await lee(f, en, Math.min(largo, 4 << 20));
                if (clase === "INFO") listaInfo(b, 12, b.length, l);
                else if (clase === "adtl") { const q: string[] = []; for (let k = 12; k + 12 <= b.length;) { const m = vista(b).getUint32(k + 4, true); if (/^(labl|note|ltxt)$/.test(letras(b, k, 4)) && m > 4) q.push(utf8.decode(b.subarray(k + 12, Math.min(b.length, k + 8 + m)))); k += 8 + m + (m & 1); } capitulos(l, q); }
                else if (id === "bext" && b.length > 350) { dato(l, "comment", letras(b, 8, 256)); pon(l, "Grabado por", letras(b, 264, 32), "quien"); pon(l, "Equipo", letras(b, 296, 32), "equipo"); pon(l, "Grabado", letras(b, 328, 18), "cuando"); }
                else if (/^id3 $/i.test(id)) await id3(f, en + 8, l);
                else if (/^(NAME|AUTH|\(c\) |ANNO)$/.test(id)) dato(l, id, utf8.decode(b.subarray(8, 8 + n)));
                else if (id === "iXML") pon(l, "Ficha del grabador", letras(b, 8, 200).replace(/<[^>]+>/g, " "), "equipo"); else if (id === "_PMX") textoXmp(l, latin.decode(b));
                else if (!/^(JUNK|PAD |FLLR)$/.test(id)) pon(l, "Datos del programa", id, "equipo");
                cambios.push({ en, largo, por: new Uint8Array(0) }); quitado += largo;
            }
        }
        en += largo;
    }
    if (!sonido) throw new NoSePuede("danado");
    if (quitado && letras(h, 0, 4) !== "RF64") { const b = new Uint8Array(4); vista(b).setUint32(0, f.size - quitado - 8, chico); cambios.push({ en: 4, largo: 4, por: b }); }
    return { lectura: l, cambios };
}
function aviDentro(b: Uint8Array, base: number, de: number, l: Lectura, cambios: Cambio[]) {
    const v = vista(b);
    while (de + 8 <= b.length) {
        const id = letras(b, de, 4), n = v.getUint32(de + 4, true), fin = Math.min(b.length, de + 8 + n); if (de + 8 + n > b.length) break;
        if (id === "LIST") { const s = letras(b, de + 8, 4); if (s === "strl" || s === "odml") aviDentro(b.subarray(0, fin), base, de + 12, l, cambios); }
        else if (!["avih", "strh", "strf", "indx", "dmlh", "vprp"].includes(id)) { if (id === "IDIT") pon(l, "Grabado", letras(b, de + 8, n), "cuando"); else if (id !== "JUNK") pon(l, "Datos del fabricante", letras(b, de + 8, Math.min(n, 60)), "equipo"); cambios.push({ en: base + de, largo: 4, por: new Uint8Array([74, 85, 78, 75]) }, { en: base + de + 8, largo: n }); }
        de += 8 + n + (n & 1);
    }
}

// ── FLAC y OGG (también las notas de voz de WhatsApp) ──
function comentarios(b: Uint8Array, de: number, l: Lectura) { const v = vista(b); if (de + 4 > b.length) return; const n = v.getUint32(de, true); let i = de + 4 + n; if (i + 4 > b.length) return; pon(l, "Programa", utf8.decode(b.subarray(de + 4, i)), "equipo"); const m = v.getUint32(i, true), marcas: string[] = []; i += 4; for (let k = 0; k < m && i + 4 <= b.length; k++) { const t = v.getUint32(i, true); if (i + 4 + t > b.length) break; const s = utf8.decode(b.subarray(i + 4, i + 4 + Math.min(t, 600))), p = s.indexOf("="); if (/^CHAPTER\d+NAME=/i.test(s)) marcas.push(s.slice(p + 1)); if (/^METADATA_BLOCK_PICTURE/i.test(s)) pon(l, "Carátula", "una imagen", "archivo"); else if (p > 0) dato(l, s.slice(0, p), s.slice(p + 1)); i += 4 + t; } capitulos(l, marcas); }
async function flac(f: Blob): Promise<Examen> {
    const l = VACIA(), cambios: Cambio[] = []; let en = await id3(f, 0, l); if (en) cambios.push({ en: 0, largo: en, por: new Uint8Array(0) }); en += 4; const quedan: { en: number; tipo: number }[] = [];
    for (let i = 0; i < 1000; i++) {
        const h = await lee(f, en, 4); if (h.length < 4) throw new NoSePuede("danado"); const tipo = h[0]! & 127, n = (h[1]! << 16) | (h[2]! << 8) | h[3]!, ultimo = h[0]! >> 7; if (en + 4 + n > f.size) throw new NoSePuede("danado");
        if (tipo === 0 || tipo === 3) quedan.push({ en, tipo }); else { if (tipo === 4) comentarios(await lee(f, en + 4, n), 0, l); else if (tipo === 6) pon(l, "Carátula", "una imagen", "archivo"); else if (tipo !== 1) pon(l, "Datos del programa", `bloque ${tipo}`, "equipo"); cambios.push({ en, largo: 4 + n, por: new Uint8Array(0) }); }
        en += 4 + n; if (ultimo) break;
    }
    if (!quedan.length || quedan[0]!.tipo !== 0) throw new NoSePuede("danado"); quedan.forEach((q, i) => cambios.push({ en: q.en, largo: 1, por: new Uint8Array([q.tipo | (i === quedan.length - 1 ? 128 : 0)]) })); await cola(f, en, l, cambios);
    return { lectura: l, cambios };
}
let tabla: Uint32Array | null = null;
function crcOgg(b: Uint8Array): number { if (!tabla) { tabla = new Uint32Array(256); for (let i = 0; i < 256; i++) { let r = i << 24; for (let j = 0; j < 8; j++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1; tabla[i] = r >>> 0; } } let c = 0; for (const x of b) c = ((c << 8) ^ tabla[((c >>> 24) ^ x) & 255]!) >>> 0; return c; }
async function ogg(f: Blob): Promise<Examen> {
    const l = VACIA(), cambios: Cambio[] = []; let en = await tramoOgg(f, 0, l, cambios);
    // Una radio grabada junta varios audios, uno tras otro, cada uno con su ficha. La página que abre uno lleva la marca 2.
    for (let van = 0; en < f.size && van < 2000;) {
        const b = await lee(f, en, 1 << 20); let halla = -1; for (let i = 0; i + 6 < b.length; i++) if (b[i] === 0x4f && b[i + 1] === 0x67 && b[i + 2] === 0x67 && b[i + 3] === 0x53 && b[i + 4] === 0 && b[i + 5]! & 2) { halla = i; break; }
        if (halla >= 0) { en = await tramoOgg(f, en + halla, l, cambios); van++; } else en += Math.max(1, b.length - 6);
        if (b.length < 7) break;
    }
    return { lectura: l, cambios };
}
async function tramoOgg(f: Blob, desde: number, l: Lectura, cambios: Cambio[]): Promise<number> {
    let en = desde; const estado = new Map<number, { paquete: number; trozos: { b: Bytes; en: number; de: number; a: number }[]; hecho: boolean; vacio?: (n: number) => Bytes; de?: number }>();
    for (let i = 0; i < 5000 && en + 27 <= f.size; i++) {
        const h = await lee(f, en, 282); if (letras(h, 0, 4) !== "OggS") { if (!i) throw new NoSePuede("danado"); break; }
        const n = h[26]!, serie = vista(h).getUint32(14, true); let cuerpo = 0; for (let k = 0; k < n; k++) cuerpo += h[27 + k]!; const b = await lee(f, en, 27 + n + cuerpo), e = estado.get(serie) ?? { paquete: 0, trozos: [], hecho: false }; estado.set(serie, e);
        let p = 27 + n, ini = p;
        for (let k = 0; k < n && !e.hecho; k++) {
            p += h[27 + k]!; const cierra = h[27 + k]! < 255; if (!cierra && k < n - 1) continue;
            if (e.paquete === 0 && !e.vacio) { const t = letras(b, ini, 9); if (t.startsWith("\x01vorbis")) { e.de = 7; e.vacio = (q) => paquete("\x03vorbis", q, true); } else if (t.startsWith("OpusHead")) { e.de = 8; e.vacio = (q) => paquete("OpusTags", q, false); } else if (t.startsWith("\x7fFLAC")) { e.de = 4; e.vacio = (q) => { const r = paquete("\x04\0\0\0", q, false); r[0] = 0x84; r[1] = (q - 4) >> 16; r[2] = (q - 4) >> 8; r[3] = q - 4; return r; }; } else if (t.startsWith("Speex")) { e.de = 0; e.vacio = (q) => paquete("", q, false); } else e.hecho = true; }
            else if (e.paquete === 1) e.trozos.push({ b, en, de: ini, a: p });
            if (cierra) { if (e.paquete === 1) e.hecho = true; e.paquete++; } ini = p;
        }
        en += b.length; if ([...estado.values()].every((x) => x.hecho) && i > 0) break;
    }
    for (const e of estado.values()) {
        if (!e.vacio || !e.trozos.length) continue; const n = e.trozos.reduce((s, t) => s + t.a - t.de, 0), todo = new Uint8Array(n); let q = 0; for (const t of e.trozos) { todo.set(t.b.subarray(t.de, t.a), q); q += t.a - t.de; }
        comentarios(todo, e.de!, l); if (n < e.de! + 9) continue; const nuevo = e.vacio(n); q = 0;
        for (const t of e.trozos) { t.b.set(nuevo.subarray(q, q + t.a - t.de), t.de); q += t.a - t.de; }
        for (const t of new Set(e.trozos.map((x) => x.b))) { const v = vista(t); v.setUint32(22, 0, true); v.setUint32(22, crcOgg(t), true); cambios.push({ en: e.trozos.find((x) => x.b === t)!.en, largo: t.length, por: t }); }
    }
    return en;
}
/** Los comentarios vacíos y, hasta completar el largo que había, ceros. */
function paquete(marca: string, largo: number, vorbis: boolean): Bytes { const b = new Uint8Array(largo); for (let i = 0; i < marca.length; i++) b[i] = marca.charCodeAt(i); if (vorbis) b[marca.length + 8] = 1; return b; }

export type Medio = "mp4" | "mkv" | "mp3" | "wav" | "avi" | "aiff" | "flac" | "ogg";
/** Qué es por sus primeros bytes: el nombre puede mentir. */
export async function queMedio(f: Blob): Promise<Medio | null> {
    const b = await lee(f, 0, 16), t = letras(b, 0, 12); if (b.length < 12) return null;
    if (/^....(ftyp|moov|mdat|wide|free|skip|pnot)/s.test(t)) return /^....ftyp(hei|hev|mif1|avif|msf1)/s.test(t) ? null : "mp4";
    if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return "mkv";
    if (/^(RIFF|RF64)....WAVE/s.test(t)) return "wav"; if (/^RIFF....AVI /s.test(t)) return "avi"; if (/^FORM....AIF[FC]/s.test(t)) return "aiff"; if (t.startsWith("OggS")) return "ogg"; if (t.startsWith("fLaC")) return "flac";
    if (t.startsWith("ID3")) { const n = 10 + seguro(b, 6), s = await lee(f, n, 4); return letras(s, 0, 4) === "fLaC" ? "flac" : "mp3"; }
    return b[0] === 0xff && (b[1]! & 0xe0) === 0xe0 ? "mp3" : null;
}
/**
 * Si es solo sonido. El limpiador pasó su examen con audio y no con video: ante la duda se contesta que no.
 * Un M4A es un MP4 sin imagen, y un OGG puede traer video: se mira qué pistas declara.
 */
export async function soloSonido(f: Blob, que: Medio): Promise<boolean> {
    if (que === "ogg") {
        const b = await lee(f, 0, 65_536); let en = 0, pistas = 0;
        while (en + 28 <= b.length && letras(b, en, 4) === "OggS" && b[en + 5]! & 2) {
            const n = b[en + 26]!; let cuerpo = 0; for (let k = 0; k < n; k++) cuerpo += b[en + 27 + k] ?? 0;
            const abre = letras(b, en + 27 + n, 9); if (!["\x01vorbis", "OpusHead", "\x7fFLAC", "Speex   "].some((x) => abre.startsWith(x))) return false;
            pistas++; en += 27 + n + cuerpo;
        }
        return pistas > 0;
    }
    if (que !== "mp4") return que === "mp3" || que === "wav" || que === "aiff" || que === "flac";
    for (let en = 0, i = 0; en + 8 <= f.size && i < 10_000; i++) {
        const h = await lee(f, en, 16), v = vista(h); let largo = v.getUint32(0); if (largo === 1 && h.length >= 16) largo = Number(v.getBigUint64(8)); else if (largo === 0) largo = f.size - en;
        if (largo < 8 || en + largo > f.size) return false;
        if (letras(h, 4, 4) === "moov") {
            if (largo > TOPE) return false;
            // Las fichas de datos (mdir, mdta) también se declaran así: no son pistas.
            const pistas = [...letras(await lee(f, en, largo), 0, largo).matchAll(/hdlr[^]{8}([^]{4})/g)].map((m) => m[1]!).filter((t) => !/^(mdir|mdta|ID32|url |alis|dhlr)$/.test(t));
            return pistas.length > 0 && pistas.every((t) => t === "soun");
        }
        en += largo;
    }
    return false;
}
const examina = (f: Blob, que: Medio): Promise<Examen> => (que === "mp4" ? mp4(f) : que === "mkv" ? mkv(f) : que === "mp3" ? mp3(f) : que === "flac" ? flac(f) : que === "ogg" ? ogg(f) : riff(f, que === "avi", que === "aiff"));
export async function leerMedio(f: Blob, que: Medio): Promise<Lectura> { return (await examina(f, que)).lectura; }
export async function limpiarMedio(f: Blob, que: Medio): Promise<Blob> { return arma(f, (await examina(f, que)).cambios); }
