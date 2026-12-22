import { expect, test } from "@playwright/test";
import { azarCon } from "../../src/modules/juegos/comun/azar";
import { pensarDeUna } from "../../src/modules/juegos/pool/bot";
import { armar, cabe, copiar, FILOS, hastaQuieta, mirar, MX, MY, paso, pegar, PIE_X, R, TRONERAS, V_MAX, type Mesa, type Suceso, type Tiro } from "../../src/modules/juegos/pool/motor";
import { cerrarTiro, legales, nuevoJuego, ponerBlanca, resumir, type Juego } from "../../src/modules/juegos/pool/reglas";
import { desempacarApunte, desempacarMesa, desempacarTiro, empacarApunte, empacarMesa, empacarTiro, redondear, vale } from "../../src/modules/juegos/pool/red";

/** El pool sin pantalla: la física, las reglas de la bola 8 y el bot. */
const mesaCon = (...b: [number, number, number][]): Mesa => ({ bolas: b.map(([n, x, y]) => ({ n, x, y, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0, fuera: 0 })) });
const tiro = (o: Partial<Tiro> = {}): Tiro => ({ dx: 1, dy: 0, v: 2, lado: 0, alto: 0, ...o });
const jugar = (m: Mesa, t: Tiro) => { const s: Suceso[] = []; pegar(m, t); hastaQuieta(m, s); return s; };
const de = (m: Mesa, n: number) => m.bolas.find((b) => b.n === n)!;

test("la mesa armada: quince bolas sin encimarse, la 8 al centro y una de cada grupo atrás", () => {
    for (let s = 1; s < 40; s++) {
        const m = armar(azarCon(s)), por = [...m.bolas].filter((b) => b.n).sort((a, b) => a.x - b.x);
        expect(new Set(m.bolas.map((b) => b.n)).size).toBe(16);
        for (const a of m.bolas) for (const b of m.bolas) if (a.n < b.n) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(2 * R);
        const ocho = de(m, 8); expect(Math.abs(ocho.y)).toBeLessThan(0.001);
        const atras = por.slice(-5).sort((a, b) => a.y - b.y); expect(atras[0].n < 8).not.toBe(atras[4].n < 8);
    }
});
test("el mismo tiro da exactamente la misma mesa", () => {
    const a = armar(azarCon(7)), b = copiar(a), t = tiro({ v: 8, dy: 0.02, lado: 0.4, alto: 0.3 });
    jugar(a, t); jugar(b, t); expect(b).toEqual(a);
});
test("nada gana velocidad solo, nada se sale y todo termina quieto", () => {
    for (let s = 1; s <= 25; s++) {
        const z = azarCon(s), m = armar(z); let energia = Infinity;
        const an = z() * 6.28; pegar(m, tiro({ dx: s % 3 ? 1 : Math.cos(an), dy: s % 3 ? 0.03 * (z() - 0.5) : Math.sin(an), v: 3 + z() * 5.5, lado: z() * 2 - 1, alto: z() * 2 - 1 }));
        let n = 0, sube = 0, sale = 0;
        while (paso(m) && n < 12_000) {
            n++; const e = m.bolas.reduce((t, b) => t + b.vx ** 2 + b.vy ** 2 + 0.4 * R * R * (b.wx ** 2 + b.wy ** 2 + b.wz ** 2), 0);
            sube = Math.max(sube, e - energia); energia = e;
            for (const b of m.bolas) if (!b.fuera && (Math.abs(b.x) > MX + 0.05 || Math.abs(b.y) > MY + 0.075)) sale++;
        }
        expect(sube, `semilla ${s}`).toBeLessThan(1e-6); expect(sale).toBe(0); expect(n, "se detiene").toBeLessThan(12_000);
        const vivas = m.bolas.filter((b) => !b.fuera);
        for (const a of vivas) for (const b of vivas) if (a.n < b.n) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(2 * R - 1e-6);
    }
});
test("el saque abre la mesa", () => {
    // Sesenta saques a fuerza completa, cada uno desde otro punto de la línea y con la puntería apenas corrida.
    let metidas = 0, apertura = 0; const total = 60;
    for (let s = 1; s <= total; s++) {
        const z = azarCon(s), m = armar(z), y = (z() - 0.5) * 0.3, dx = PIE_X - m.bolas[0].x, l = Math.hypot(dx, y); m.bolas[0].y = y;
        metidas += jugar(m, tiro({ dx: dx / l, dy: -y / l + (z() - 0.5) * 0.004, v: V_MAX })).filter((x) => x.que === "entra" && x.a).length;
        const v = m.bolas.filter((b) => b.n && !b.fuera), cx = v.reduce((t, b) => t + b.x, 0) / v.length, cy = v.reduce((t, b) => t + b.y, 0) / v.length;
        apertura += v.reduce((t, b) => t + Math.hypot(b.x - cx, b.y - cy), 0) / v.length / total;
    }
    expect(apertura, "armada mide 0,1").toBeGreaterThan(0.36);
    expect(metidas / total, "una cada cinco saques, como poco").toBeGreaterThan(0.2); expect(metidas / total, "ni una lluvia").toBeLessThan(1.5);
});
test("de lleno al centro, la blanca se queda; con retroceso vuelve y corrida sigue", () => {
    // La otra bola entra al medio, así no vuelve a molestar. Se mira cuánto se mueve la blanca después del choque.
    const deja = (alto: number) => { const m = mesaCon([0, 0, -0.35], [1, 0, 0.1]); pegar(m, tiro({ dx: 0, dy: 1, v: 2.2, alto })); let lejos = 0; const s: Suceso[] = []; while (paso(m, s)) { const y = m.bolas[0].y - (0.1 - 2 * R); if (s.some((x) => x.que === "choque") && Math.abs(y) > Math.abs(lejos)) lejos = y; } expect(de(m, 1).fuera).toBe(2); return lejos; };
    expect(Math.min(...[-0.4, -0.35, -0.3, -0.25, -0.2].map((a) => Math.abs(deja(a)))), "pegándole un poco bajo queda casi clavada").toBeLessThan(0.04); expect(deja(-1)).toBeLessThan(-0.4); expect(deja(0.9)).toBeGreaterThan(0.25);
});
test("una bola recta a la tronera entra, y el filo de la banda la rechaza", () => {
    for (const t of TRONERAS) {
        const ux = t.x ? Math.sign(t.x) * Math.SQRT1_2 : 0, uy = Math.sign(t.y) * (t.x ? Math.SQRT1_2 : 1), m = mesaCon([0, t.x * 0.98 - ux * 0.45, t.y * 0.98 - uy * 0.45], [3, t.x * 0.98 - ux * 0.2, t.y * 0.98 - uy * 0.2]);
        expect(jugar(m, tiro({ dx: ux, dy: uy, v: 1.8, alto: -0.6 })).some((s) => s.que === "entra" && s.a === 3), `tronera ${t.x}, ${t.y}`).toBe(true);
    }
    const m = mesaCon([0, 0.5, 0]); const s = jugar(m, tiro({ dx: 0, dy: 1, v: 1 }));
    expect(s.filter((x) => x.que === "banda").length).toBeGreaterThan(0); expect(m.bolas[0].fuera).toBe(0); expect(Math.abs(m.bolas[0].x - 0.5)).toBeLessThan(0.01);
});
test("el giro de lado cambia la salida de la banda", () => {
    const sale = (lado: number) => { const m = mesaCon([0, 0.4, 0]); pegar(m, tiro({ dx: 0, dy: 1, v: 2, lado })); hastaQuieta(m); return m.bolas[0].x; };
    expect(sale(1)).toBeGreaterThan(0.45); expect(sale(-1)).toBeLessThan(0.35); expect(Math.abs(sale(0) - 0.4)).toBeLessThan(0.005);
});
test("las bandas miran hacia adentro y no dejan huecos", () => {
    expect(FILOS).toHaveLength(18);
    for (const f of FILOS.filter((q) => q.largo > 0.1)) expect(f.nx * f.ax + f.ny * f.ay).toBeLessThan(0);
});
test("la mira dice a qué bola le pega y hacia dónde sale", () => {
    const m = mesaCon([0, -0.5, 0], [5, 0, 0.02], [9, 0.4, 0]), v = mirar(m, 1, 0), s = v.sale!;
    expect(v.bola).toBe(5); const l = Math.hypot(...s); pegar(m, tiro({ v: 1.5 })); while (paso(m) && !de(m, 5).vx); const b = de(m, 5);
    expect(Math.abs(s[0] / l - b.vx / Math.hypot(b.vx, b.vy))).toBeLessThan(0.002); expect(Math.sign(s[1])).toBe(Math.sign(b.vy));
    expect(mirar(mesaCon([0, 0, 0]), 0, 1)).toMatchObject({ bola: 0, sale: null });
});

const juego = (o: Partial<Juego> = {}): Juego => ({ ...nuevoJuego(azarCon(3)), saque: false, mano: false, ...o });
const saca = (j: Juego, ...n: number[]) => { const m = copiar(j.mesa); for (const x of n) de(m, x).fuera = 1; return m; };
test("reglas: el primero que mete reparte los grupos y sigue tirando", () => {
    const j = juego(), { juego: k, parte } = cerrarTiro(j, saca(j, 11), { primera: 11, entraron: [11] });
    expect(k).toMatchObject({ grupo: "rayadas", turno: 0, mano: false, gana: null }); expect(parte).toMatchObject({ reparte: true, sigue: true, falta: null });
    const s = juego({ saque: true }), t = cerrarTiro(s, saca(s, 2), { primera: 1, entraron: [2] }); expect(t.juego).toMatchObject({ grupo: null, turno: 0 });
});
test("reglas: meter solo una del rival pasa el turno, y las faltas dejan la blanca en la mano", () => {
    const j = juego({ grupo: "lisas" });
    expect(cerrarTiro(j, saca(j, 12), { primera: 2, entraron: [12] }).juego).toMatchObject({ turno: 1, mano: false });
    for (const [r, falta] of [[{ primera: 12, entraron: [] }, "ajena"], [{ primera: 0, entraron: [] }, "nada"], [{ primera: 8, entraron: [] }, "ocho"], [{ primera: 2, entraron: [2, 0] }, "blanca"]] as const) {
        const { juego: k, parte } = cerrarTiro(j, saca(j, ...r.entraron), { primera: r.primera, entraron: [...r.entraron] });
        expect(parte.falta).toBe(falta); expect(k).toMatchObject({ turno: 1, mano: true }); expect(k.mesa.bolas[0].fuera, "la blanca vuelve").toBe(0); expect(cabe(k.mesa, k.mesa.bolas[0].x, k.mesa.bolas[0].y)).toBe(true);
    }
});
test("reglas: la 8 gana al final, pierde antes de tiempo y vuelve en el saque", () => {
    const j = juego({ grupo: "lisas" }), fin = { ...j, mesa: saca(j, 1, 2, 3, 4, 5, 6, 7) };
    expect(legales(fin)).toEqual([8]);
    expect(cerrarTiro(fin, saca(fin, 8), { primera: 8, entraron: [8] })).toMatchObject({ juego: { gana: 0 }, parte: { motivoFin: "metio" } });
    expect(cerrarTiro(fin, saca(fin, 8, 0), { primera: 8, entraron: [8, 0] })).toMatchObject({ juego: { gana: 1 }, parte: { motivoFin: "falta" } });
    expect(cerrarTiro(j, saca(j, 8), { primera: 2, entraron: [8] })).toMatchObject({ juego: { gana: 1 }, parte: { motivoFin: "antes" } });
    const s = juego({ saque: true }), k = cerrarTiro(s, saca(s, 8), { primera: 1, entraron: [8] }).juego; expect(k.gana).toBeNull(); expect(de(k.mesa, 8).fuera).toBe(0);
});
test("reglas: en el saque la blanca va detrás de la línea y nunca encima de otra", () => {
    const j = nuevoJuego(azarCon(5)); expect(ponerBlanca(j, 0, 0)).toBe(false); expect(ponerBlanca(j, -0.9, 0.3)).toBe(true);
    const k = juego({ mano: true }), b = de(k.mesa, 1); expect(ponerBlanca(k, b.x + R, b.y)).toBe(false); expect(ponerBlanca(k, 0.1, -0.4)).toBe(true);
    expect(ponerBlanca(juego(), 0.1, -0.4)).toBe(false);
});
test("el bot difícil mete una bola fácil y nunca le pega primero a una ajena si tiene tiro", () => {
    const base = juego({ grupo: "lisas" }), m = mesaCon([0, 0.2, 0.1], [2, 0.9, 0.42], [8, -0.8, 0], [12, -0.3, -0.4]);
    const j: Juego = { ...base, mesa: m }, g = pensarDeUna(j, "dificil", azarCon(9)), c = copiar(m), s = jugar(c, g.tiro);
    expect(resumir(s).entraron).toContain(2); expect(cerrarTiro(j, c, resumir(s)).parte.sigue).toBe(true);
});
test("dos bots terminan la partida, y el difícil le gana al fácil", () => {
    test.setTimeout(120_000);
    let gana = 0, tiros = 0; const N = 10, t0 = performance.now(); let peor = 0;
    for (let s = 1; s <= N; s++) {
        const z = azarCon(s * 77), dificil = (s % 2) as 0 | 1; let j = nuevoJuego(z, 0), n = 0;
        while (j.gana === null && n++ < 220) {
            const t1 = performance.now(), g = pensarDeUna(j, j.turno === dificil ? "dificil" : "facil", z); peor = Math.max(peor, performance.now() - t1);
            if (g.blanca) ponerBlanca(j, ...g.blanca); const m = copiar(j.mesa), r = jugar(m, g.tiro); j = cerrarTiro(j, m, resumir(r)).juego;
        }
        expect(j.gana, `partida ${s} sin terminar`).not.toBeNull(); tiros += n; if (j.gana === dificil) gana++;
    }
    console.log(`difícil gana ${gana} de ${N}; ${Math.round(tiros / N)} tiros por partida; peor jugada ${Math.round(peor)} ms; total ${Math.round(performance.now() - t0)} ms`);
    expect(gana).toBeGreaterThanOrEqual(N * 0.75);
});

test("por enlace: la mesa, el tiro y el apunte llegan enteros, y lo inventado se descarta", () => {
    const j = redondear(juego({ grupo: "rayadas", turno: 1, tiros: 12, mano: true })); expect(desempacarMesa(empacarMesa(4, j))).toEqual({ partida: 4, juego: j });
    const l = Math.hypot(0.3, 0.71), e = { partida: 4, numero: 12, tiro: { dx: 0.3 / l, dy: 0.71 / l, v: 3.123456789, lado: 0.25, alto: -0.5 }, blanca: [0.1, -0.2] as [number, number] };
    expect(desempacarTiro(empacarTiro(e))).toEqual(e); expect(vale(j, 4, e, 1)).toBe(true); expect(vale(j, 4, e, 0), "no es su turno").toBe(false); expect(vale(j, 4, { ...e, numero: 11 }, 1), "tiro repetido").toBe(false);
    expect(vale({ ...j, mano: false }, 4, e, 1), "sin la blanca en la mano no se mueve").toBe(false);
    expect(desempacarApunte(empacarApunte({ partida: 1, numero: 2, dx: 0.6, dy: 0.8, fuerza: 0.5, x: 0, y: 0 }))).toMatchObject({ fuerza: 0.5 });
    for (const malo of ["", "S", "S[]", "T[1,2,3]", empacarTiro({ ...e, tiro: { ...e.tiro, v: 900 } }), empacarTiro({ ...e, tiro: { ...e.tiro, dx: 5 } }), "T[4,12,null,1,3,0,0,0,0]", `S${"9".repeat(2000)}`, empacarMesa(4, j).replace("[4", '["4"')]) { expect(desempacarMesa(malo)).toBeNull(); expect(desempacarTiro(malo)).toBeNull(); expect(desempacarApunte(malo)).toBeNull(); }
});
test("por enlace: los dos equipos juegan el mismo tiro y quedan con la misma mesa", () => {
    let a = redondear(nuevoJuego(azarCon(21))), b = desempacarMesa(empacarMesa(1, a))!.juego; const z = azarCon(5);
    for (let i = 0; i < 12 && a.gana === null; i++) {
        const g = pensarDeUna(a, "medio", z), e = desempacarTiro(empacarTiro({ partida: 1, numero: a.tiros, tiro: g.tiro, blanca: g.blanca ?? [a.mesa.bolas[0].x, a.mesa.bolas[0].y] }))!;
        const lado = (j: Juego) => { const m = copiar(j.mesa); if (j.mano) { m.bolas[0].x = e.blanca[0]; m.bolas[0].y = e.blanca[1]; } return redondear(cerrarTiro(j, m, resumir(jugar(m, e.tiro))).juego); };
        a = lado(a); b = lado(b); expect(b).toEqual(a);
    }
});
