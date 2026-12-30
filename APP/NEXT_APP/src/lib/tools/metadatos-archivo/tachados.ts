/**
 * Tachados que no tapan: un rectángulo encima de un texto que sigue en el archivo y se puede copiar. Se sigue, en orden, lo que la página dibuja:
 * si una letra queda debajo de un relleno opaco y nadie la vuelve a escribir encima, está escondida a la vista y no en el archivo.
 * La idea es de x-ray, de Free Law Project (BSD); esta versión trabaja con la lista de operaciones de pdf.js y no necesita dibujar la página.
 */
type M = [number, number, number, number, number, number];
interface Caja { x0: number; y0: number; x1: number; y1: number }
interface Glifo { unicode: string; width: number; isSpace: boolean }
export interface Operaciones { fnArray: ArrayLike<number>; argsArray: ArrayLike<unknown> }
export interface Escondido { texto: string; caja: Caja }
const por = (a: M, b: M): M => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
const punto = (m: M, x: number, y: number) => ({ x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5] });
const seis = (v: unknown): M => { const a = v as ArrayLike<number>; return [a[0] ?? 1, a[1] ?? 0, a[2] ?? 0, a[3] ?? 1, a[4] ?? 0, a[5] ?? 0]; };
const cruza = (a: Caja, b: Caja): Caja => ({ x0: Math.max(a.x0, b.x0), y0: Math.max(a.y0, b.y0), x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1) });
const area = (c: Caja) => Math.max(0, c.x1 - c.x0) * Math.max(0, c.y1 - c.y0);
const TODO: Caja = { x0: -1e9, y0: -1e9, x1: 1e9, y1: 1e9 };
interface Estado { m: M; opaco: boolean; alfa: number; trazo: number; oscuro: boolean; multiplica: boolean; velo: boolean; corte: Caja; /** El recorte no es un rectángulo: no se sabe qué parte de lo dibujado se ve. */ raro: boolean; tam: number; letra: number; palabra: number; ancho: number; sube: number; escala: number }

/** Las figuras cerradas de un trazo que llenan casi todo su rectángulo. */
function rectangulos(datos: ArrayLike<number>, m: M): Caja[] {
    const l: Caja[] = []; let p: { x: number; y: number }[] = [];
    const cierra = () => { if (p.length >= 3) { let a = 0, c: Caja = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }; for (let i = 0; i < p.length; i++) { const u = p[i]!, v = p[(i + 1) % p.length]!; a += u.x * v.y - v.x * u.y; c = { x0: Math.min(c.x0, u.x), y0: Math.min(c.y0, u.y), x1: Math.max(c.x1, u.x), y1: Math.max(c.y1, u.y) }; } if (Math.abs(a) / 2 >= area(c) * 0.85 && area(c) > 4) l.push(c); } p = []; };
    for (let i = 0; i < datos.length && l.length < 5000;) { const op = datos[i++]; if (op === 0) { cierra(); p.push(punto(m, datos[i]!, datos[i + 1]!)); i += 2; } else if (op === 1) { p.push(punto(m, datos[i]!, datos[i + 1]!)); i += 2; } else if (op === 2) { p.push(punto(m, datos[i + 4]!, datos[i + 5]!)); i += 6; } else if (op === 3) { p.push(punto(m, datos[i + 2]!, datos[i + 3]!)); i += 4; } else if (op === 4) cierra(); else break; }
    cierra(); return l;
}
/** El texto que el escáner reconoció va invisible, y el que quedó fuera del borde no se ve: los dos se copian igual. */
export interface NoSeVe { invisible: boolean; afuera: string }
/** Las rayas derechas, a lo largo o a lo alto, con el ancho del plumón. */
function tramos(datos: ArrayLike<number>, m: M, g: number): Caja[] {
    const l: Caja[] = []; let a = { x: 0, y: 0 }; const raya = (b: { x: number; y: number }) => { const w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y); if (Math.max(w, h) > 4 && Math.min(w, h) < g) l.push({ x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y) - (w > h ? g : 0), x1: Math.max(a.x, b.x) + (w > h ? 0 : g), y1: Math.max(a.y, b.y) + (w > h ? g : 0) }); a = b; };
    for (let i = 0; i < datos.length && l.length < 5000;) { const op = datos[i++]; if (op === 0) { a = punto(m, datos[i]!, datos[i + 1]!); i += 2; } else if (op === 1) { raya(punto(m, datos[i]!, datos[i + 1]!)); i += 2; } else if (op === 2) { raya(punto(m, datos[i + 4]!, datos[i + 5]!)); i += 6; } else if (op === 3) { raya(punto(m, datos[i + 2]!, datos[i + 3]!)); i += 4; } }
    return l;
}
export function tachadosQueNoTapan(ops: Operaciones, OPS: Record<string, number>, pagina: Caja, aparte?: NoSeVe): Escondido[] {
    const letras: { t: string; x: number; y: number; dx: number; dy: number; tam: number; orden: number }[] = [], tapas: { c: Caja; orden: number }[] = [], pila: Estado[] = [], cual = new Map(Object.entries(OPS).map(([k, v]) => [v, k]));
    let e: Estado = { m: [1, 0, 0, 1, 0, 0], opaco: true, alfa: 1, trazo: 1, oscuro: true, multiplica: false, velo: false, corte: TODO, raro: false, tam: 0, letra: 0, palabra: 0, ancho: 1, sube: 0, escala: 0.001 }, tm: M = [1, 0, 0, 1, 0, 0], linea = { x: 0, y: 0 }, va = { x: 0, y: 0 }, salto = 0, corta = false; let modo = 0, invisibles = 0, grosor = 1;
    const guarda = () => { pila.push({ ...e }); }, vuelve = () => { e = pila.pop() ?? e; }, base = e.m;
    const escribe = (g: ArrayLike<unknown>) => {
        for (let i = 0; i < g.length; i++) {
            const c = g[i]; if (typeof c === "number") { va.x -= (c * e.tam * 0.001) * e.ancho; continue; } if (!c || typeof c !== "object") continue;
            const k = c as Glifo, w = (k.width * e.tam * e.escala + e.letra + (k.isSpace ? e.palabra : 0)) * e.ancho, t = por(e.m, tm), p = punto(t, va.x + w / 2, va.y + e.sube + Math.abs(e.tam) * 0.3), alto = Math.hypot(t[2], t[3]) * Math.abs(e.tam);
            if (modo === 3 && !k.isSpace) invisibles++; if (letras.length < 200_000) letras.push({ t: k.unicode, x: p.x, y: p.y, dx: t[0] / (Math.hypot(t[0], t[1]) || 1), dy: t[1] / (Math.hypot(t[0], t[1]) || 1), tam: alto, orden: letras.length + tapas.length }); va.x += w;
        }
    };
    const sigue = (x: number, y: number) => { linea = { x: linea.x + x, y: linea.y + y }; va = { ...linea }; };
    for (let i = 0; i < ops.fnArray.length; i++) {
        const a = (ops.argsArray[i] ?? []) as unknown[], n = (k: number) => Number(a[k] ?? 0);
        switch (cual.get(ops.fnArray[i]!)) {
            case "save": guarda(); break; case "restore": vuelve(); break;
            case "transform": e.m = por(e.m, seis(a)); break;
            case "paintFormXObjectBegin": guarda(); if (a[0]) e.m = por(e.m, seis(a[0])); if (a[1]) { const b = a[1] as number[], q = [punto(e.m, b[0]!, b[1]!), punto(e.m, b[2]!, b[3]!), punto(e.m, b[0]!, b[3]!), punto(e.m, b[2]!, b[1]!)]; e.corte = cruza(e.corte, { x0: Math.min(...q.map((z) => z.x)), y0: Math.min(...q.map((z) => z.y)), x1: Math.max(...q.map((z) => z.x)), y1: Math.max(...q.map((z) => z.y)) }); } break;
            case "paintFormXObjectEnd": case "endGroup": case "endAnnotation": vuelve(); break;
            case "beginGroup": { guarda(); const g = a[0] as { matrix?: number[] } | undefined; if (e.alfa < 0.95) e.velo = true; e.alfa = 1; if (g?.matrix) e.m = por(e.m, seis(g.matrix)); break; }
            case "beginAnnotation": { guarda(); const r = a[1] as number[] | undefined; e = { ...e, m: base, corte: TODO, raro: false, alfa: 1, trazo: 1, velo: false, multiplica: false }; if (r) e.corte = { x0: Math.min(r[0]!, r[2]!), y0: Math.min(r[1]!, r[3]!), x1: Math.max(r[0]!, r[2]!), y1: Math.max(r[1]!, r[3]!) }; if (a[2]) e.m = por(e.m, seis(a[2])); if (a[3]) e.m = por(e.m, seis(a[3])); break; }
            case "setGState": for (const par of (a[0] ?? []) as [string, unknown][]) { if (par[0] === "ca") e.alfa = Number(par[1]); else if (par[0] === "CA") e.trazo = Number(par[1]); else if (par[0] === "BM") e.multiplica = !/^(source-over|Normal|Compatible)$/.test(String(par[1])); else if (par[0] === "SMask") e.velo = !!par[1]; else if (par[0] === "Font" && Array.isArray(par[1])) e.tam = Number(par[1][1]); } break;
            case "setFillRGBColor": { const h = String(a[0]); e.opaco = true; e.oscuro = /^#[0-9a-f]{6}$/i.test(h) && [1, 3, 5].every((k) => parseInt(h.slice(k, k + 2), 16) < 70); break; }
            case "setFillColorN": case "setFillTransparent": e.opaco = false; break;
            case "setLineWidth": grosor = n(0); break;
            case "clip": case "eoClip": corta = true; break;
            case "constructPath": {
                const que = cual.get(n(0)) ?? "", datos = (a[1] as (ArrayLike<number> | null)[] | null)?.[0]; const l = datos ? rectangulos(datos, e.m) : [];
                // Un plumón grueso tapa igual que un rectángulo.
                const g = grosor * Math.sqrt(Math.abs(e.m[0] * e.m[3] - e.m[1] * e.m[2])); if (/stroke/i.test(que) && g >= 5 && e.trazo >= 0.95 && !e.raro && !e.velo && !e.multiplica && datos) for (const c of tramos(datos, e.m, g / 2)) { const v = cruza(c, e.corte); if (area(v) > 4 && area(v) < area(pagina) * 0.6 && tapas.length < 20_000) tapas.push({ c: v, orden: letras.length + tapas.length }); }
                if (/fill/i.test(que) && e.opaco && e.alfa >= 0.95 && !e.raro && !e.velo && (!e.multiplica || e.oscuro)) for (const c of l) { const v = cruza(c, e.corte); if (area(v) > 4 && area(v) < area(pagina) * 0.6 && tapas.length < 20_000) tapas.push({ c: v, orden: letras.length + tapas.length }); }
                if (corta) { corta = false; const m = a[2] as ArrayLike<number> | undefined; if (m && Number.isFinite(m[0])) { const q = [punto(e.m, m[0]!, m[1]!), punto(e.m, m[2]!, m[3]!), punto(e.m, m[0]!, m[3]!), punto(e.m, m[2]!, m[1]!)]; e.corte = cruza(e.corte, { x0: Math.min(...q.map((z) => z.x)), y0: Math.min(...q.map((z) => z.y)), x1: Math.max(...q.map((z) => z.x)), y1: Math.max(...q.map((z) => z.y)) }); if (area(e.corte) > 4 && !l.some((c) => area(cruza(c, e.corte)) >= area(e.corte) * 0.97)) e.raro = true; } } break;
            }
            // Una foto encima también tapa. Las de más de media página son el fondo de un escaneo.
            case "paintImageXObject": case "paintInlineImageXObject": { const q = [punto(e.m, 0, 0), punto(e.m, 1, 1), punto(e.m, 0, 1), punto(e.m, 1, 0)], v = cruza({ x0: Math.min(...q.map((k) => k.x)), y0: Math.min(...q.map((k) => k.y)), x1: Math.max(...q.map((k) => k.x)), y1: Math.max(...q.map((k) => k.y)) }, e.corte); if (e.alfa >= 0.95 && !e.raro && !e.velo && !e.multiplica && area(v) > 4 && area(v) < area(pagina) * 0.6 && tapas.length < 20_000) tapas.push({ c: v, orden: letras.length + tapas.length }); break; }
            case "beginText": tm = [1, 0, 0, 1, 0, 0]; linea = { x: 0, y: 0 }; va = { x: 0, y: 0 }; break;
            case "setFont": e.tam = n(1); break; case "setCharSpacing": e.letra = n(0); break; case "setWordSpacing": e.palabra = n(0); break; case "setHScale": e.ancho = n(0) > 5 ? n(0) / 100 : n(0); break; case "setTextRise": e.sube = n(0); break;
            case "setTextRenderingMode": modo = n(0); break; case "setLeading": salto = n(0) > 0 ? -n(0) : n(0); break; case "moveText": sigue(n(0), n(1)); break; case "setLeadingMoveText": salto = n(1); sigue(n(0), n(1)); break; case "nextLine": sigue(0, salto); break;
            case "setTextMatrix": tm = seis(a[0] && typeof a[0] === "object" ? a[0] : a); linea = { x: 0, y: 0 }; va = { x: 0, y: 0 }; break;
            case "showText": case "showSpacedText": escribe((a[0] ?? []) as ArrayLike<unknown>); break; case "nextLineShowText": sigue(0, salto); escribe((a[0] ?? []) as ArrayLike<unknown>); break; case "nextLineSetSpacingShowText": e.palabra = n(0); e.letra = n(1); sigue(0, salto); escribe((a[2] ?? []) as ArrayLike<unknown>); break;
        }
    }
    if (aparte) { aparte.invisible ||= invisibles > 5; const f = letras.filter((k) => k.x < pagina.x0 - 2 || k.x > pagina.x1 + 2 || k.y < pagina.y0 - 2 || k.y > pagina.y1 + 2).map((k) => k.t).join("").replace(/\s+/g, " ").trim(); if (/[\p{L}\p{N}]{3}/u.test(f) && !aparte.afuera) aparte.afuera = f.slice(0, 120); }
    const l: Escondido[] = [], dadas = new Set<number>();
    for (const { c, orden } of tapas) {
        let texto = "", antes: (typeof letras)[number] | null = null;
        for (let i = 0; i < letras.length; i++) {
            const k = letras[i]!; if (k.orden >= orden) break; if (dadas.has(i) || k.x < c.x0 || k.x > c.x1 || k.y < c.y0 || k.y > c.y1) continue;
            // La misma letra escrita de nuevo encima: el relleno era el fondo.
            if (letras.some((o, j) => j > i && o.orden > orden && o.t === k.t && Math.abs(o.x - k.x) < 2 && Math.abs(o.y - k.y) < 2)) continue;
            dadas.add(i); const ax = antes ? k.x - antes.x : 0, ay = antes ? k.y - antes.y : 0; if (antes && (Math.abs(ax * k.dy - ay * k.dx) > k.tam * 0.5 || ax * k.dx + ay * k.dy > k.tam * 1.6) && !texto.endsWith(" ")) texto += " "; texto += k.t; antes = k;
        }
        texto = texto.replace(/\s+/g, " ").trim(); if (/[\p{L}\p{N}].*[\p{L}\p{N}]/u.test(texto)) l.push({ texto: texto.slice(0, 200), caja: c });
    }
    return l;
}
