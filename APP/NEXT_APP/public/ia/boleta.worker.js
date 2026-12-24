// «Boleta»: encuentra los renglones de una foto y los lee con PP-OCRv6 (PaddlePaddle) en ONNX Runtime Web, en su propio
// hilo. Todo se sirve desde este sitio (scripts/modelos-ia.mjs) y nada sale del equipo.
//
// Recibe:   { tipo: "cargar" } y { tipo: "leer", id, datos: Uint8ClampedArray RGBA, ancho, alto }
// Responde: { tipo: "progreso", cargado }, { tipo: "listo" }, { tipo: "cajas", id, cajas },
//           { tipo: "renglon", id, n, caja, texto, seguro } por cada uno, de arriba abajo, { tipo: "leida", id }
//           y { tipo: "error", id?, mensaje }
//
// Una caja es { x, y, largo, alto, giro, nota }: su centro, lo que mide a lo largo y a lo alto, y cuánto está girada.
// Corre con la CSP de los Workers de IA (src/proxy.ts). Las cuentas se exportan para probarlas en Node (boleta-logica).

const MEDIA = [0.406, 0.456, 0.485], DESVIO = [0.225, 0.224, 0.229];
/** La entrada del detector: azul, verde y rojo, en ese orden, y lados múltiplos de 32. */
export function paraBuscar(f, w, h) {
    const datos = new Float32Array(3 * w * h), sx = f.width / w, sy = f.height / h, n = w * h;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
        // Promedia el pedazo de foto que cae en cada punto: al achicar mucho, tomar uno solo rompe las letras delgadas.
        const x0 = Math.floor(x * sx), x1 = Math.max(x0 + 1, Math.min(f.width, Math.floor((x + 1) * sx))), y0 = Math.floor(y * sy), y1 = Math.max(y0 + 1, Math.min(f.height, Math.floor((y + 1) * sy))); let r = 0, g = 0, b = 0, c = 0;
        for (let v = y0; v < y1; v++) for (let u = x0; u < x1; u++) { const k = (v * f.width + u) * 4; r += f.data[k]; g += f.data[k + 1]; b += f.data[k + 2]; c++; }
        datos[i] = (b / c / 255 - MEDIA[0]) / DESVIO[0]; datos[n + i] = (g / c / 255 - MEDIA[1]) / DESVIO[1]; datos[2 * n + i] = (r / c / 255 - MEDIA[2]) / DESVIO[2];
    }
    return datos;
}

/** El rectángulo girado más chico que contiene los puntos: uno de sus lados siempre va pegado a un lado del contorno convexo. */
function rectangulo(p) {
    p.sort((m, n) => m[0] - n[0] || m[1] - n[1]);
    const cruz = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), media = (l) => { const r = []; for (const q of l) { while (r.length > 1 && cruz(r.at(-2), r.at(-1), q) <= 0) r.pop(); r.push(q); } r.pop(); return r; };
    const c = [...media(p), ...media([...p].reverse())]; let mejor = { x: p[0][0], y: p[0][1], a: 1, b: 1, giro: 0 }, area = Infinity;
    for (let i = 0; i < c.length; i++) {
        const q = c[(i + 1) % c.length], g = Math.atan2(q[1] - c[i][1], q[0] - c[i][0]), co = Math.cos(g), se = Math.sin(g); let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
        for (const [x, y] of c) { const u = x * co + y * se, v = y * co - x * se; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
        const t = (u1 - u0 + 1) * (v1 - v0 + 1); if (t < area) { area = t; const u = (u0 + u1) / 2, v = (v0 + v1) / 2; mejor = { x: u * co - v * se, y: u * se + v * co, a: u1 - u0 + 1, b: v1 - v0 + 1, giro: g }; }
    }
    return mejor;
}
/** Del mapa de «aquí hay texto» a renglones, en coordenadas de la foto. El mapa sale más angosto que el texto, así que cada uno se agranda. */
export function cajas(mapa, w, h, ancho, alto, corte = 0.2, minima = 0.4, agranda = 1.4) {
    const visto = new Uint8Array(w * h), pila = [], r = [];
    for (let s = 0; s < w * h; s++) {
        if (visto[s] || mapa[s] < corte) continue;
        visto[s] = 1; pila.push(s); const borde = []; let suma = 0, n = 0;
        while (pila.length) {
            const i = pila.pop(), x = i % w, y = (i - x) / w; suma += mapa[i]; n++; let orilla = x === 0 || y === 0 || x === w - 1 || y === h - 1;
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + dx, v = y + dy; if (u < 0 || v < 0 || u >= w || v >= h) continue; const j = v * w + u; if (mapa[j] < corte) orilla = true; else if (!visto[j]) { visto[j] = 1; pila.push(j); } }
            if (orilla) borde.push([x, y]);
        }
        if (n < 12 || suma / n < minima) continue;
        const q = rectangulo(borde); let { a, b, giro } = q; if (b > a) { [a, b] = [b, a]; giro += Math.PI / 2; } while (giro > Math.PI / 2) giro -= Math.PI; while (giro <= -Math.PI / 2) giro += Math.PI;
        const crece = (a * b * agranda) / (2 * (a + b)); if (b < 3) continue; const ex = ancho / w, ey = alto / h, co = Math.cos(giro) * ex, se = Math.sin(giro) * ey, e = Math.hypot(co, se);
        r.push({ x: (q.x + 0.5) * ex, y: (q.y + 0.5) * ey, largo: (a + 2 * crece) * e, alto: (b + 2 * crece) * Math.sqrt(ex * ey), giro: Math.atan2(se, co), nota: suma / n });
    }
    return r;
}

/** Endereza un renglón y lo deja de 48 puntos de alto, como lo pide el lector. */
export function recorte(f, c, alto = 48) {
    const w = Math.min(1600, Math.max(48, Math.ceil(((c.largo / c.alto) * alto) / 8) * 8)), datos = new Float32Array(3 * w * alto), co = Math.cos(c.giro), se = Math.sin(c.giro), n = w * alto, paso = c.alto / alto, vueltas = Math.max(1, Math.min(3, Math.round(paso)));
    for (let y = 0, i = 0; y < alto; y++) for (let x = 0; x < w; x++, i++) {
        let r = 0, g = 0, b = 0;
        for (let q = 0; q < vueltas; q++) for (let p = 0; p < vueltas; p++) {
            const u = ((x + (p + 0.5) / vueltas) / w - 0.5) * c.largo, v = ((y + (q + 0.5) / vueltas) / alto - 0.5) * c.alto, fx = Math.min(f.width - 1.001, Math.max(0, c.x + u * co - v * se - 0.5)), fy = Math.min(f.height - 1.001, Math.max(0, c.y + u * se + v * co - 0.5)), x0 = Math.floor(fx), y0 = Math.floor(fy), dx = fx - x0, dy = fy - y0, k = (y0 * f.width + x0) * 4, l = k + f.width * 4;
            const m = (o) => (f.data[k + o] * (1 - dx) + f.data[k + 4 + o] * dx) * (1 - dy) + (f.data[l + o] * (1 - dx) + f.data[l + 4 + o] * dx) * dy; r += m(0); g += m(1); b += m(2);
        }
        const t = vueltas * vueltas * 127.5; datos[i] = b / t - 1; datos[n + i] = g / t - 1; datos[2 * n + i] = r / t - 1;
    }
    return { datos, w };
}
/** Lo que dice el lector en cada franja, a texto: se queda con la mejor letra, junta las repetidas y salta los vacíos. */
export function decodificar(salida, franjas, clases, letras) {
    let texto = "", antes = 0, suma = 0, n = 0;
    for (let t = 0; t < franjas; t++) { let k = 0, v = -Infinity; for (let c = 0, o = t * clases; c < clases; c++, o++) if (salida[o] > v) { v = salida[o]; k = c; } if (k && k !== antes) { texto += letras[k - 1] ?? ""; suma += v; n++; } antes = k; }
    return { texto: texto.replace(/\s+/g, " ").trim(), seguro: n ? suma / n : 0 };
}

/** Las letras que conoce el lector, del inference.yml que publica el proyecto: una por línea, después de «character_dict:». */
export function letrasDe(yml) {
    const r = [];
    for (const l of yml.slice(yml.indexOf("character_dict:")).split("\n").slice(1)) {
        const q = l.match(/^\s*- (.*?)\r?$/); if (!q) break; const v = q[1];
        r.push(v === "''''" ? "'" : /^'.+'$/.test(v) ? v.slice(1, -1) : /^".+"$/.test(v) ? JSON.parse(v) : v);
    }
    return [...r, " "];
}

/** A qué tamaño mirar la foto: el lado corto manda (una boleta larga y angosta necesita más alto), con un tope de puntos. */
export function medida(ancho, alto) {
    const e = Math.min(1, Math.max(1280 / Math.max(ancho, alto), 800 / Math.min(ancho, alto)), Math.sqrt(2.4e6 / (ancho * alto))), a32 = (v) => Math.max(32, Math.round((v * e) / 32) * 32);
    return [a32(ancho), a32(alto)];
}

const ORT = "/ia/tararea/ort-1.31.0-dev.20260914/", MODELO = "/ia/documentos/ppocr-v6-tiny/";
let motor = null;
function cargar() {
    motor ??= (async () => {
        const van = {}, bajar = async (url) => {
            const r = await fetch(url); if (!r.ok || !r.body) throw new Error(`${url}: ${r.status}`); const partes = [], lector = r.body.getReader(); van[url] = 0;
            for (;;) { const { done, value } = await lector.read(); if (done) break; partes.push(value); van[url] += value.length; self.postMessage({ tipo: "progreso", cargado: Object.values(van).reduce((s, v) => s + v, 0) }); }
            return new Uint8Array(await new Blob(partes).arrayBuffer());
        };
        const [ort, wasm, busca, lee, letras] = await Promise.all([import("./tararea/ort-1.31.0-dev.20260914/ort.wasm.min.mjs"), bajar(`${ORT}ort-wasm-simd-threaded.wasm`), ...["busca.onnx", "lee.onnx", "letras.txt"].map((a) => bajar(MODELO + a))]);
        // Sin aislamiento entre orígenes no hay SharedArrayBuffer: un solo hilo, y sin el proxy de ONNX Runtime (otro Worker).
        Object.assign(ort.env.wasm, { numThreads: 1, proxy: false, wasmPaths: { mjs: `${ORT}ort-wasm-simd-threaded.mjs`, wasm: `${ORT}ort-wasm-simd-threaded.wasm` }, wasmBinary: wasm.buffer }); ort.env.logLevel = "error";
        const abrir = (m) => ort.InferenceSession.create(m, { executionProviders: ["wasm"], logSeverityLevel: 3 });
        return { ort, busca: await abrir(busca), lee: await abrir(lee), letras: letrasDe(new TextDecoder().decode(letras)) };
    })().catch((e) => { motor = null; throw e; });
    return motor;
}

/** Lee una foto entera con un motor ya cargado. Avisa las cajas apenas las tiene y cada renglón apenas lo lee. */
export async function leerFoto({ ort, busca, lee, letras }, f, alEncontrar = () => {}, alLeer = () => {}) {
    const correr = async (s, datos, medidas) => (await s.run({ [s.inputNames[0]]: new ort.Tensor("float32", datos, medidas) }))[s.outputNames[0]];
    const [w, h] = medida(f.width, f.height), mapa = await correr(busca, paraBuscar(f, w, h), [1, 3, h, w]), todas = cajas(mapa.data, w, h, f.width, f.height);
    const leer = async (c) => { const q = recorte(f, c), s = await correr(lee, q.datos, [1, 3, 48, q.w]); return decodificar(s.data, s.dims[1], s.dims[2], letras); };
    // Una foto de lado o de cabeza: los renglones más largos se leen en los dos sentidos y manda el que se entiende mejor.
    const largas = [...todas].sort((a, b) => b.largo - a.largo).slice(0, 4), alReves = (c) => ({ ...c, giro: c.giro + Math.PI }); let derecho = 0, reves = 0;
    for (const c of largas) { derecho += (await leer(c)).seguro; reves += (await leer(alReves(c))).seguro; }
    const puestas = reves > derecho ? todas.map(alReves) : todas, g = largas.length ? (reves > derecho ? alReves(largas[0]) : largas[0]).giro : 0;
    // De arriba abajo, según hacia dónde quedó el texto.
    puestas.sort((a, b) => (b.x - a.x) * Math.sin(g) + (a.y - b.y) * Math.cos(g)); alEncontrar(puestas);
    const r = []; for (const [n, caja] of puestas.entries()) { const t = { ...caja, ...(await leer(caja)) }; r.push(t); alLeer(n, t); }
    return r;
}

if (typeof WorkerGlobalScope !== "undefined" && self instanceof WorkerGlobalScope) {
    let vigente = 0;
    self.addEventListener("message", async ({ data: m = {} }) => {
        try {
            if (m.tipo === "cargar") { await cargar(); self.postMessage({ tipo: "listo" }); }
            else if (m.tipo === "leer") {
                if (!(m.datos instanceof Uint8ClampedArray) || m.datos.length !== m.ancho * m.alto * 4) throw new Error("foto inválida");
                vigente = m.id; const parar = () => { if (vigente !== m.id) throw new Error("otra foto"); };
                await leerFoto(await cargar(), { data: m.datos, width: m.ancho, height: m.alto }, (cajas) => { parar(); self.postMessage({ tipo: "cajas", id: m.id, cajas }); },
                    (n, { texto, seguro }) => { parar(); self.postMessage({ tipo: "renglon", id: m.id, n, texto, seguro }); });
                self.postMessage({ tipo: "leida", id: m.id });
            }
        } catch (e) { self.postMessage({ tipo: "error", id: m.id, mensaje: String(e?.message ?? e) }); }
    });
}
