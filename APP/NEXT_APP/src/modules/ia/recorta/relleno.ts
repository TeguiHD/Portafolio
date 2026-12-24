import { difundir } from "./mascara";

/**
 * El hueco que deja el objeto se rellena copiando pedazos del resto de la foto: para cada punto se busca el lugar cuyo
 * alrededor más se parece al suyo (PatchMatch, de Barnes y otros) y se repite de lo chico a lo grande, así el suelo sigue siendo
 * suelo y el cielo, cielo. Al final se corrige el tono para que la costura no se note.
 */
/** Medio lado de los pedazos que se comparan (7 × 7) y el lado mayor con que se busca: en la foto entera solo se copia. */
const R = 3, TRABAJO = 300, ALTURA = 9000;

interface Plano { w: number; h: number; c: Float32Array; hueco: Uint8Array }

function azarDe(semilla: number) { let s = semilla >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** A W × H promediando lo conocido; un punto que toca el hueco es hueco. */
function achicar(a: Plano, W: number, H: number): Plano {
    const c = new Float32Array(W * H * 3), n = new Float32Array(W * H), hueco = new Uint8Array(W * H);
    for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
        const i = y * a.w + x, j = Math.min(H - 1, Math.floor((y * H) / a.h)) * W + Math.min(W - 1, Math.floor((x * W) / a.w));
        if (a.hueco[i]) { hueco[j] = 1; continue; } n[j]++; for (let k = 0; k < 3; k++) c[j * 3 + k] += a.c[i * 3 + k];
    }
    for (let j = 0; j < W * H; j++) if (n[j]) for (let k = 0; k < 3; k++) c[j * 3 + k] /= n[j];
    return { w: W, h: H, c, hueco };
}

/**
 * La primera idea, en el tamaño más chico: cada punto toma los colores que ve a los lados, arriba y abajo, y pesan más los de los lados.
 * En casi toda foto lo que está a la misma altura se parece (el horizonte, el piso, un muro).
 */
function esbozar(a: Plano) {
    const { w, h, c, hueco } = a, sale = c.slice(), falta = new Float32Array(w * h).fill(1);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x; if (!hueco[i]) continue; let peso = 0; const s = [0, 0, 0];
        for (const [dx, dy, fuerza] of [[-1, 0, 8], [1, 0, 8], [0, -1, 1], [0, 1, 1]]) {
            let u = x + dx, v = y + dy, d = 1; while (u >= 0 && v >= 0 && u < w && v < h && hueco[v * w + u]) { u += dx; v += dy; d++; }
            if (u < 0 || v < 0 || u >= w || v >= h) continue; const f = fuerza / (d * d); peso += f; for (let k = 0; k < 3; k++) s[k] += c[(v * w + u) * 3 + k] * f;
        }
        if (peso) for (let k = 0; k < 3; k++) sale[i * 3 + k] = s[k] / peso; else falta[i] = 0;
    }
    c.set(sale); difundir(c, falta, w, h);
}

/** De dónde se puede copiar: los puntos cuyo pedazo entero está dentro de la foto y fuera del hueco. */
function fuentes({ w, h, hueco }: Plano): { sirve: Uint8Array; lista: number[] } {
    const suma = new Int32Array((w + 1) * (h + 1)), sirve = new Uint8Array(w * h), lista: number[] = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) suma[(y + 1) * (w + 1) + x + 1] = hueco[y * w + x] + suma[y * (w + 1) + x + 1] + suma[(y + 1) * (w + 1) + x] - suma[y * (w + 1) + x];
    for (let y = R; y < h - R; y++) for (let x = R; x < w - R; x++) {
        const a = (y - R) * (w + 1), b = (y + R + 1) * (w + 1); if (suma[b + x + R + 1] - suma[a + x + R + 1] - suma[b + x - R] + suma[a + x - R] === 0) { sirve[y * w + x] = 1; lista.push(y * w + x); }
    }
    return { sirve, lista };
}

/** Un nivel: busca de dónde copiar cada punto cercano al hueco y vuelve a pintar el hueco, `vueltas` veces. Devuelve ese mapa. */
function resolver(a: Plano, previo: { mapa: Int32Array; w: number; h: number } | null, vueltas: number, azar: () => number, final: boolean): Int32Array {
    const { w, h, c, hueco } = a, { sirve, lista } = fuentes(a), n = w * h, mapa = new Int32Array(n).fill(-1), costo = new Float32Array(n), blanco: number[] = [];
    if (!lista.length) return mapa;
    // Qué tan adentro del hueco está cada punto: cerca del borde se confía más en lo copiado.
    const hondo = new Float32Array(n); let frente: number[] = [];
    for (let i = 0; i < n; i++) if (hueco[i] && [i % w > 0 ? i - 1 : -1, i % w < w - 1 ? i + 1 : -1, i - w, i + w].some((j) => j >= 0 && j < n && !hueco[j])) { hondo[i] = 1; frente.push(i); }
    for (let d = 2; frente.length; d++) { const sig: number[] = []; for (const i of frente) for (const j of [i % w > 0 ? i - 1 : -1, i % w < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && hueco[j] && !hondo[j]) { hondo[j] = d; sig.push(j); } frente = sig; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let cerca = false; for (let v = Math.max(0, y - R); v <= Math.min(h - 1, y + R) && !cerca; v++) for (let u = Math.max(0, x - R); u <= Math.min(w - 1, x + R); u++) if (hueco[v * w + u]) { cerca = true; break; }
        if (cerca) blanco.push(y * w + x);
    }
    const distancia = (t: number, s: number, tope: number) => {
        const tx = t % w, ty = (t / w) | 0; let d = 0, m = 0;
        for (let v = -R; v <= R; v++) {
            if (ty + v < 0 || ty + v >= h) continue;
            for (let u = -R; u <= R; u++) { if (tx + u < 0 || tx + u >= w) continue; const p = (t + v * w + u) * 3, q = (s + v * w + u) * 3, r = c[p] - c[q], g = c[p + 1] - c[q + 1], b = c[p + 2] - c[q + 2]; d += r * r + g * g + b * b; m++; }
            if (d > tope * 49) return Infinity;
        }
        // Copiar de otra altura cuesta: sin esto el cielo que toca el techo del objeto baja hasta el suelo.
        const alto = (((s / w) | 0) - ty) / h; return d / m + ALTURA * alto * alto;
    };
    for (const t of blanco) {
        let s = -1;
        if (previo) {
            const px = Math.min(previo.w - 1, Math.floor(((t % w) * previo.w) / w)), py = Math.min(previo.h - 1, Math.floor((((t / w) | 0) * previo.h) / h)), q = previo.mapa[py * previo.w + px];
            if (q >= 0) { const x = (t % w) + Math.round((((q % previo.w) - px) * w) / previo.w), y = ((t / w) | 0) + Math.round(((((q / previo.w) | 0) - py) * h) / previo.h); if (x >= 0 && y >= 0 && x < w && y < h && sirve[y * w + x]) s = y * w + x; }
        }
        mapa[t] = s >= 0 ? s : lista[Math.floor(azar() * lista.length)];
    }
    for (let vuelta = 0; vuelta < vueltas; vuelta++) {
        for (const t of blanco) costo[t] = distancia(t, mapa[t], Infinity);
        for (let pasada = 0; pasada < 4; pasada++) {
            const atras = pasada % 2 === 1, paso = atras ? -1 : 1;
            for (let k = 0; k < blanco.length; k++) {
                const t = blanco[atras ? blanco.length - 1 - k : k], tx = t % w, probar = (s: number) => { if (s < 0 || s >= n || !sirve[s] || s === mapa[t]) return; const d = distancia(t, s, costo[t]); if (d < costo[t]) { costo[t] = d; mapa[t] = s; } };
                // Lo que le sirvió al vecino, corrido un punto.
                if (tx - paso >= 0 && tx - paso < w && mapa[t - paso] >= 0) probar(mapa[t - paso] + paso);
                const arriba = t - paso * w; if (arriba >= 0 && arriba < n && mapa[arriba] >= 0) probar(mapa[arriba] + paso * w);
                // Y al azar, cada vez más cerca de lo mejor que se tiene.
                for (let r = Math.max(w, h); r >= 1; r *= 0.5) { const m = mapa[t], x = Math.round((m % w) + (azar() * 2 - 1) * r), y = Math.round(((m / w) | 0) + (azar() * 2 - 1) * r); if (x >= 0 && y >= 0 && x < w && y < h) probar(y * w + x); }
            }
        }
        // Cada punto del hueco toma el promedio de lo que le proponen los pedazos que lo cubren, con más peso los que más se parecen.
        const orden = blanco.map((t) => costo[t]).sort((p, q) => p - q), sigma = Math.max(4, orden[Math.floor(orden.length * 0.6)]), nuevo = new Float32Array(blanco.length * 3);
        blanco.forEach((p, k) => {
            if (!hueco[p]) return; const px = p % w, py = (p / w) | 0; let s0 = 0, s1 = 0, s2 = 0, peso = 0;
            for (let v = Math.max(0, py - R); v <= Math.min(h - 1, py + R); v++) for (let u = Math.max(0, px - R); u <= Math.min(w - 1, px + R); u++) {
                const t = v * w + u; if (mapa[t] < 0) continue; const q = (mapa[t] + p - t) * 3, f = Math.exp(-costo[t] / sigma) * 1.25 ** -hondo[t] + 1e-12; s0 += c[q] * f; s1 += c[q + 1] * f; s2 += c[q + 2] * f; peso += f;
            }
            nuevo[k * 3] = s0 / peso; nuevo[k * 3 + 1] = s1 / peso; nuevo[k * 3 + 2] = s2 / peso;
        });
        blanco.forEach((p, k) => { if (hueco[p]) for (let i = 0; i < 3; i++) c[p * 3 + i] = nuevo[k * 3 + i]; });
    }
    if (!final) return mapa;
    // Para copiar en la foto entera, cada punto sigue al mejor pedazo de su alrededor: así zonas completas vienen de un mismo lugar y
    // no se forma un tramado. Dos veces, para que las zonas crezcan.
    let de = mapa, precio = costo;
    for (let vez = 0; vez < 2; vez++) {
        const a = de, b = precio, zonas = de.slice(), otros = precio.slice();
        for (const p of blanco) {
            const px = p % w, py = (p / w) | 0;
            for (let v = Math.max(0, py - R); v <= Math.min(h - 1, py + R); v++) for (let u = Math.max(0, px - R); u <= Math.min(w - 1, px + R); u++) {
                const t = v * w + u; if (a[t] < 0 || b[t] >= otros[p]) continue; const x = (a[t] % w) + px - u, y = ((a[t] / w) | 0) + py - v; if (x < 0 || y < 0 || x >= w || y >= h || hueco[y * w + x]) continue;
                zonas[p] = y * w + x; otros[p] = b[t];
            }
        }
        de = zonas; precio = otros;
    }
    return de;
}

/** La foto (RGBA) con el hueco relleno. Siempre da el mismo resultado para la misma foto. */
export function rellenarConTextura(px: Uint8ClampedArray, hueco: Uint8Array, w: number, h: number): Uint8ClampedArray<ArrayBuffer> {
    const n = w * h, foto: Plano = { w, h, c: new Float32Array(n * 3), hueco }, azar = azarDe(20261224);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) foto.c[i * 3 + k] = px[i * 4 + k];
    const niveles: Plano[] = [], e = Math.min(1, TRABAJO / Math.max(w, h)); let W = Math.max(1, Math.round(w * e)), H = Math.max(1, Math.round(h * e));
    while (true) { niveles.push(achicar(niveles.at(-1) ?? foto, W, H)); if (Math.min(W, H) < 36 || fuentes(niveles.at(-1)!).lista.length < 60) break; W = Math.round(W / 1.7); H = Math.round(H / 1.7); }
    while (niveles.length > 1 && fuentes(niveles.at(-1)!).lista.length < 60) niveles.pop();
    let previo: { mapa: Int32Array; w: number; h: number } | null = null;
    for (let i = niveles.length - 1; i >= 0; i--) {
        const a = niveles[i], b = niveles[i + 1];
        if (!b) esbozar(a);
        else for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) if (a.hueco[y * a.w + x]) { const q = Math.min(b.h - 1, Math.floor((y * b.h) / a.h)) * b.w + Math.min(b.w - 1, Math.floor((x * b.w) / a.w)); for (let k = 0; k < 3; k++) a.c[(y * a.w + x) * 3 + k] = b.c[q * 3 + k]; }
        previo = { mapa: resolver(a, previo, i === 0 ? 3 : 6, azar, i === 0), w: a.w, h: a.h };
    }
    // En la foto entera: cada punto copia del lugar que se encontró para su zona, mezclando las cuatro zonas vecinas.
    const chico = niveles[0], { mapa, w: mw, h: mh } = previo!, kx = w / mw, ky = h / mh, sale = new Uint8ClampedArray(px), dif = new Float32Array(n * 3), peso = new Float32Array(n).fill(0), copia = new Float32Array(n * 3);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x; if (!hueco[i]) continue;
        const u = Math.max(0, Math.min(mw - 1, (x + 0.5) / kx - 0.5)), v = Math.max(0, Math.min(mh - 1, (y + 0.5) / ky - 0.5)), x0 = Math.floor(u), y0 = Math.floor(v); let suma = 0;
        for (const [a, b, f] of [[x0, y0, (1 - u + x0) * (1 - v + y0)], [Math.min(mw - 1, x0 + 1), y0, (u - x0) * (1 - v + y0)], [x0, Math.min(mh - 1, y0 + 1), (1 - u + x0) * (v - y0)], [Math.min(mw - 1, x0 + 1), Math.min(mh - 1, y0 + 1), (u - x0) * (v - y0)]]) {
            if (f < 1e-4) continue; const j = b * mw + a, s = mapa[j]; let de = -1;
            if (s >= 0) { const X = Math.round(x + ((s % mw) - a) * kx), Y = Math.round(y + (((s / mw) | 0) - b) * ky); if (X >= 0 && Y >= 0 && X < w && Y < h && !hueco[Y * w + X]) de = Y * w + X; }
            for (let k = 0; k < 3; k++) copia[i * 3 + k] += (de >= 0 ? foto.c[de * 3 + k] : chico.c[j * 3 + k]) * f; suma += f;
        }
        for (let k = 0; k < 3; k++) copia[i * 3 + k] /= suma || 1;
    }
    // La costura: lo que le falta a la copia en el borde del hueco se reparte hacia adentro.
    for (let i = 0; i < n; i++) {
        if (!hueco[i]) continue; const x = i % w; let m = 0; const s = [0, 0, 0];
        for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !hueco[j]) { m++; for (let k = 0; k < 3; k++) s[k] += foto.c[j * 3 + k]; }
        if (m) { peso[i] = 1; for (let k = 0; k < 3; k++) dif[i * 3 + k] = Math.max(-40, Math.min(40, s[k] / m - copia[i * 3 + k])); }
    }
    difundir(dif, peso, w, h);
    for (let i = 0; i < n; i++) if (hueco[i]) { for (let k = 0; k < 3; k++) sale[i * 4 + k] = copia[i * 3 + k] + dif[i * 3 + k]; sale[i * 4 + 3] = 255; }
    return sale;
}
