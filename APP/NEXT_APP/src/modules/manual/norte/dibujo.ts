import { alarga, angulo, ESTRELLAS, estrella, hacia, sol, sombra, VECES, type EnElCielo, type Estrella, type Lugar, type V } from "./cielo";

/** Los tres dibujos de «Encontrar norte y sur», como texto SVG: el servidor los deja quietos en la página y el programa los mueve con las mismas funciones. */
const R = Math.PI / 180, n = (v: number) => String(Math.round(v * 10) / 10);
type XY = [number, number];
const traza = (l: XY[], cierra = true) => `M${l.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}${cierra ? "Z" : ""}`;
const vuelta = <T>(k: number, f: (a: number) => T) => Array.from({ length: k }, (_, i) => f((i * 2 * Math.PI) / k));

/* ── El palo y su sombra ─────────────────────────────────────────────── */
/** Mirado desde el sur y desde arriba: el norte queda al fondo, el este a la derecha. Un metro de palo. */
const MEDIO = 320;
export const PALO = { x: 50, w: 540, h: 470 } as const;
const OJO: V = [0, -4, 2.9], BAJA = 31 * R, LENTE = 690, RADIO = 1.45;
function enPantalla([x, y, z]: V): XY {
    const dy = y - OJO[1], dz = z - OJO[2], hondo = dy * Math.cos(BAJA) - dz * Math.sin(BAJA), sube = dy * Math.sin(BAJA) + dz * Math.cos(BAJA);
    return [MEDIO + (LENTE * (x - OJO[0])) / hondo, 225 - (LENTE * sube) / hondo];
}
const suelo = (x: number, y: number) => enPantalla([x, y, 0]);
export interface Escena { /** El sol ahora. */ ms: number; lugar: Lugar; /** Las puntas marcadas, en orden. */ piedras: readonly (readonly [number, number])[]; /** La línea entre las piedras y hacia dónde queda el norte según ella. */ linea?: boolean; /** La sombra más larga que hay que mostrar, en metros: si no cabe, todo se dibuja más chico. */ largo?: number }
export function palo({ ms, lugar, piedras: puntas, linea, largo: maximo = 0 }: Escena): string {
    const k0 = Math.min(1, 1.3 / Math.max(maximo, 0.01)), chica = ([x, y]: readonly [number, number]) => [x * k0, y * k0] as const, s = sol(ms, lugar), d = hacia(s), cae = sombra(ms, lugar), punta = cae && chica(cae), piedras = puntas.map(chica), l: string[] = [];
    // El suelo, con su canto.
    const borde = vuelta(56, (a) => [RADIO * Math.cos(a), RADIO * Math.sin(a)] as const);
    l.push(`<path fill="#5f4a39" d="${traza(borde.map(([x, y]) => enPantalla([x * 0.97, y * 0.97, -0.2])))}"/><path fill="#75583f" d="${traza(borde.map(([x, y]) => enPantalla([x, y, -0.09])))}"/><path fill="#a9b27a" d="${traza(borde.map(([x, y]) => suelo(x, y)))}"/><path fill="#b7bf88" d="${traza(vuelta(40, (a) => suelo(1.2 * Math.cos(a), 1.2 * Math.sin(a))))}"/>`);
    if (linea && piedras.length > 1) {
        const [a, b] = [piedras[0]!, piedras[1]!], w = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / w, (b[1] - a[1]) / w] as const, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const, v = [-u[1], u[0]] as const, p = (i: number, j: number) => suelo(m[0] + u[0] * i + v[0] * j, m[1] + u[1] * i + v[1] * j);
        l.push(`<path fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="7 6" d="${traza([p(-0.46, 0), p(0.46, 0)], false)}"/><path fill="#d8402b" d="${traza([p(-0.035, 0.06), p(-0.035, 0.44), p(-0.11, 0.44), p(0, 0.64), p(0.11, 0.44), p(0.035, 0.44), p(0.035, 0.06)])}"/>`);
        const letra = (t: string, [x, y]: XY, c = "#26331f") => `<text x="${n(x)}" y="${n(y + 7)}" text-anchor="middle" font-size="30" font-weight="800" fill="${c}">${t}</text>`;
        l.push(letra("N", p(0, 0.78), "#8f1f10"), letra("O", p(-0.56, 0)), letra("E", p(0.56, 0)));
    }
    if (punta) {
        // La sombra no pasa del borde: con el sol bajo se va mucho más allá.
        const largo = Math.hypot(...punta), tope = Math.min(largo, 1.38), u = [punta[0] / largo, punta[1] / largo] as const, g = 0.028, e = g * (1 - (0.55 * tope) / largo);
        l.push(`<path fill="#1f2a1c" fill-opacity=".5" d="${traza([suelo(-u[1] * g, u[0] * g), suelo(u[0] * tope - u[1] * e, u[1] * tope + u[0] * e), suelo(u[0] * tope + u[1] * e, u[1] * tope - u[0] * e), suelo(u[1] * g, -u[0] * g)])}"/>`);
    }
    // Con las piedras muy juntas, cada rótulo se abre hacia su lado.
    const juntas = piedras.length > 1 && Math.abs(suelo(...piedras[1]!)[0] - suelo(...piedras[0]!)[0]) < 48;
    piedras.forEach(([x, y], i) => {
        const [a, b] = suelo(x, y), k = LENTE / Math.hypot(y - OJO[1], OJO[2]) / 78;
        l.push(`<ellipse cx="${n(a)}" cy="${n(b + 2)}" rx="${n(7.5 * k)}" ry="${n(3.6 * k)}" fill="#1f2a1c" fill-opacity=".35"/><path fill="${i ? "#5b6b7a" : "#e9eef0"}" d="${traza([[a - 6.4 * k, b], [a - 4.6 * k, b - 4.6 * k], [a + 0.6 * k, b - 6.6 * k], [a + 5.2 * k, b - 4 * k], [a + 6.4 * k, b + 0.3 * k], [a + 1.6 * k, b + 2.4 * k], [a - 4 * k, b + 2 * k]])}"/><path fill="#fff" fill-opacity=".35" d="${traza([[a - 4.6 * k, b - 4.6 * k], [a + 0.6 * k, b - 6.6 * k], [a + 1 * k, b - 3.4 * k], [a - 3.4 * k, b - 2 * k]])}"/><text x="${n(juntas ? a + (i ? 2 : -2) : a)}" y="${n(b + 34)}" text-anchor="${juntas ? (i ? "start" : "end") : "middle"}" font-size="24" font-weight="700" fill="#26331f">${i ? "2.ª" : "1.ª"}</text>`);
    });
    // El palo, y el rayo que pasa por su punta y cae donde termina la sombra.
    const [bx, by] = suelo(0, 0), [tx, ty] = enPantalla([0, 0, k0]);
    l.push(`<path fill="#8a5a34" d="${traza([[bx - 6, by], [tx - 7, ty], [tx + 7, ty], [bx + 6, by], [bx, by + 3]])}"/><path fill="#6b4326" d="${traza([[bx + 1.5, by + 2], [tx + 2, ty], [tx + 7, ty], [bx + 6, by]])}"/><ellipse cx="${n(tx)}" cy="${n(ty)}" rx="7" ry="4" fill="#c99a68"/>`);
    if (punta) {
        const largo = Math.hypot(...punta), f = Math.min(1, 1.38 / largo), q = 0.72, [sx, sy] = enPantalla([d[0] * q, d[1] * q, k0 + d[2] * q]), fin = enPantalla([punta[0] * f, punta[1] * f, k0 * (1 - f)]);
        l.push(`<path fill="none" stroke="#e79a12" stroke-width="2" stroke-dasharray="2 7" stroke-linecap="round" d="${traza([[sx, sy], fin], false)}"/><circle cx="${n(sx)}" cy="${n(sy)}" r="34" fill="#ffc93c" fill-opacity=".28"/><circle cx="${n(sx)}" cy="${n(sy)}" r="21" fill="#ffb81f"/><circle cx="${n(sx - 5)}" cy="${n(sy - 5)}" r="13" fill="#ffd564"/>`);
    }
    return l.join("");
}

/* ── El teléfono plano con un lápiz al centro ────────────────────────── */
export const ESFERA = { w: 360, h: 360 } as const;
/** La sombra apunta siempre hacia abajo: lo que gira es la rosa. Se busca calzar la sombra, no mirar el sol. */
export function esfera(s: EnElCielo | null): string {
    const c = 180, r = 158, en = (az: number, q: number): XY => [c + q * Math.sin(az * R), c - q * Math.cos(az * R)], l = [`<circle cx="${c}" cy="${c}" r="${r + 14}" fill="var(--sup)" stroke="var(--linea)" stroke-width="2"/>`];
    // Arriba de la esfera queda el sol: cada rumbo va a lo que le falta desde ahí.
    const az = s?.az ?? 0, a = (g: number) => g - az;
    for (let g = 0; g < 360; g += 10) l.push(`<path stroke="var(--mut)" stroke-width="${g % 30 ? 1.5 : 3}" d="${traza([en(a(g), r), en(a(g), r - (g % 30 ? 8 : 14))], false)}"/>`);
    if (s) {
        l.push(`<path fill="var(--txt)" fill-opacity=".2" d="${traza([[c - 9, c], [c - 13, c + r - 2], [c + 13, c + r - 2], [c + 9, c]])}"/><path stroke="var(--txt)" stroke-width="2.5" d="M${c} ${c + 12}V${c + r - 4}"/>`);
        const p = (g: number, q: number) => en(a(0) + g, q);
        l.push(`<path fill="#d8402b" d="${traza([p(0, 118), p(17, 76), p(6, 78), p(9, 0), p(-9, 0), p(-6, 78), p(-17, 76)])}"/>`);
        for (const [t, g] of [["N", 0], ["E", 90], ["S", 180], ["O", 270]] as const) { const [x, y] = en(a(g), g ? 128 : 134); l.push(`<text x="${n(x)}" y="${n(y + (g ? 8 : 11))}" text-anchor="middle" font-size="${g ? 22 : 32}" font-weight="800" fill="${g ? "var(--txt)" : "#d8402b"}" stroke="var(--sup)" stroke-width="5" paint-order="stroke">${t}</text>`); }
    }
    l.push(`<circle cx="${c}" cy="${c}" r="13" fill="var(--fondo)" stroke="var(--txt)" stroke-width="3"/><circle cx="${c}" cy="${c}" r="4" fill="var(--txt)"/>`);
    return l.join("");
}

/* ── El cielo del sur ────────────────────────────────────────────────── */
export const CIELO = { w: 640, h: 560 } as const;
/** Proyección estereográfica mirando al sur: conserva la forma de la cruz en cualquier parte del dibujo. Caben el horizonte y la vuelta entera que da la cruz. De frente al sur, el este queda a la izquierda. */
const mira = (la: number) => { const h0 = ((Math.abs(la) + 36) / 2) * R, escala = 480 / (4 * Math.tan(h0 / 2)), medio = 20 + escala * 2 * Math.tan(h0 / 2); return (p: EnElCielo): XY | null => {
    const a = (p.az - 180) * R, h = p.alt * R, c = Math.sin(h0) * Math.sin(h) + Math.cos(h0) * Math.cos(h) * Math.cos(a); if (c < -0.35) return null;
    const k = 2 / (1 + c); return [CIELO.w / 2 + escala * k * Math.cos(h) * Math.sin(a), medio - escala * k * (Math.cos(h0) * Math.sin(h) - Math.sin(h0) * Math.cos(h) * Math.cos(a))];
}; };
const CON_NOMBRE: Partial<Record<Estrella, string>> = { canopus: "Canopus", achernar: "Achernar" };
/** Unas pocas estrellas de fondo, siempre las mismas: dan cielo, no se nombran. */
const FONDO = Array.from({ length: 70 }, (_, i) => [(i * 137.5) % 360, -20 - ((i * 61.8) % 65), 0.5 + ((i * 7) % 10) / 12] as const);
export interface Noche { ms: number; lugar: Lugar; /** Cuánto se ve de la línea que lleva al sur, de 0 a 1. */ linea: number }
export function cielo({ ms, lugar, linea }: Noche): string {
    const celeste = mira(lugar.la), l: string[] = [`<linearGradient id="noche" x2="0" y2="1"><stop stop-color="#0d1731"/><stop offset="1" stop-color="#2a4070"/></linearGradient><rect width="${CIELO.w}" height="${CIELO.h}" fill="url(#noche)"/>`], en = (e: Estrella) => estrella(e, ms, lugar), punto = (e: EnElCielo, r: number, c = "#fff", o = 1) => { const q = celeste(e); return q && e.alt > -4 ? `<circle cx="${n(q[0])}" cy="${n(q[1])}" r="${n(r)}" fill="${c}"${o < 1 ? ` fill-opacity="${o}"` : ""}/>` : ""; };
    const giro = (ms / 86_164_091) * 360; for (const [ar, dec, r] of FONDO) { const h = (giro - ar) * R, d = dec * R, f = lugar.la * R; l.push(punto({ alt: Math.asin(Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(h)) / R, az: Math.atan2(-Math.cos(d) * Math.sin(h), Math.sin(d) * Math.cos(f) - Math.cos(d) * Math.cos(h) * Math.sin(f)) / R + 360 }, r, "#c9d6ff", 0.55)); }
    const une = (a: EnElCielo, b: EnElCielo, extra: string) => { const p = celeste(a), q = celeste(b); return p && q ? `<path fill="none" ${extra} d="${traza([p, q], false)}"/>` : ""; };
    l.push(une(en("gacrux"), en("acrux"), 'stroke="#8fb4ff" stroke-width="2"'), une(en("mimosa"), en("imai"), 'stroke="#8fb4ff" stroke-width="2"'), une(en("aspidiske"), en("alsephina"), 'stroke="#7d86a3" stroke-width="1.5" stroke-dasharray="3 5"'), une(en("markeb"), en("avior"), 'stroke="#7d86a3" stroke-width="1.5" stroke-dasharray="3 5"'));
    const a = en("gacrux"), b = en("acrux"), polo = alarga(a, b, VECES), P = celeste(polo)!;
    if (linea > 0) {
        const pasos = Array.from({ length: 25 }, (_, i) => celeste(alarga(a, b, (VECES * linea * i) / 24))).filter((q): q is XY => !!q); l.push(`<path fill="none" stroke="#ffc93c" stroke-width="3" d="${traza(pasos, false)}"/>`);
        for (let i = 1; i <= Math.floor(VECES * linea + 1e-6); i++) { const q = celeste(alarga(a, b, i)); if (q) l.push(`<circle cx="${n(q[0])}" cy="${n(q[1])}" r="15" fill="#ffc93c"/><text x="${n(q[0])}" y="${n(q[1] + 7)}" text-anchor="middle" font-size="21" font-weight="800" fill="#101b38">${i}</text>`); }
    }
    for (const e of Object.keys(ESTRELLAS) as Estrella[]) l.push(punto(en(e), Math.max(2, 6.4 - 1.5 * ESTRELLAS[e][2]), ["avior", "aspidiske", "markeb", "alsephina"].includes(e) ? "#c4cbe0" : "#fff"));
    const dice = (e: EnElCielo, t: string, dx: number, dy: number, c = "#dfe8ff", ancla = "start") => { const q = celeste(e); return q && e.alt > 1 && q[0] > 30 && q[0] < CIELO.w - 24 - t.length * 12 ? `<text x="${n(q[0] + dx)}" y="${n(q[1] + dy)}" text-anchor="${ancla}" font-size="23" font-weight="600" fill="${c}">${t}</text>` : ""; };
    // Los nombres van por fuera, del lado contrario a la línea que se cuenta.
    const fuera = (e: EnElCielo, desdeQue: EnElCielo, t: string) => { const q = celeste(e), o = celeste(desdeQue); if (!q || !o || e.alt < 1) return ""; const w = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1, u = (q[0] - o[0]) / w, v = (q[1] - o[1]) / w; const m = t.length * 7.4, x = q[0] + (Math.abs(u) > 0.35 ? Math.sign(u) * (16 + m) : 0), cabe = Math.min(CIELO.w - m - 8, Math.max(m + 8, x)); return `<text x="${n(cabe)}" y="${n(Math.max(20, cabe === x ? q[1] + v * 32 + 8 : q[1] - 28))}" text-anchor="middle" font-size="26" font-weight="700" fill="#fff" stroke="#1a2a4f" stroke-width="6" paint-order="stroke">${t}</text>`; };
    const falsa = (["aspidiske", "markeb", "avior", "alsephina"] as const).map(en), F = falsa.map(celeste); if (falsa.every((e) => e.alt > 3) && F.every((q) => q)) { const y = Math.max(...F.map((q) => q![1])) + 28, x = F.reduce((t, q) => t + q![0], 0) / 4; if (x > 70 && x < CIELO.w - 70) l.push(`<text x="${n(x)}" y="${n(y)}" text-anchor="middle" font-size="23" font-weight="600" fill="#aab3cc">Cruz Falsa</text>`); } for (const [e, t] of Object.entries(CON_NOMBRE)) l.push(dice(en(e as Estrella), t, 11, 5, "#aab3cc"));
    // El horizonte: una curva suave, con cerros encima.
    const base = Array.from({ length: 41 }, (_, i) => { const az = 90 + i * 4.5, q = celeste({ az, alt: 1.6 + 1.5 * Math.sin(i * 1.3) + 1.1 * Math.sin(i * 0.47 + 1) })!; return q; }); l.push(`<path fill="#0b1226" d="${traza([...base, [CIELO.w + 900, CIELO.h], [-900, CIELO.h]])}"/>`);
    if (linea === 1) { const pie = celeste({ az: polo.az, alt: 0 })!; l.push(`<path stroke="#ffc93c" stroke-width="3" stroke-dasharray="3 8" stroke-linecap="round" d="${traza([P, pie], false)}"/><path fill="#ffc93c" d="M${n(pie[0])} ${n(pie[1] + 2)}l-11 20h22Z"/><text x="${n(pie[0])}" y="${n(pie[1] + 46)}" text-anchor="middle" font-size="30" font-weight="800" fill="#ffc93c">SUR</text>`); }
    l.push(fuera(a, b, "Cruz del Sur"), fuera(en("rigil"), en("mimosa"), "Las dos guías"));
    return l.join("");
}
/** La cruz sirve si sus cuatro estrellas asoman sobre cerros bajos. */
export const seVeLaCruz = (ms: number, p: Lugar) => (["acrux", "gacrux", "mimosa", "imai"] as const).every((e) => estrella(e, ms, p).alt > 8);
export { angulo };
