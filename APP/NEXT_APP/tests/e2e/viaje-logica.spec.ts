import { expect, test } from "@playwright/test";
import { matriz, proyectar, seVe, type Camara } from "../../src/modules/viaje/camara";
import { MAPA, SITIOS, camara, escena, hilos, hora } from "../../src/modules/viaje/guion";

test.describe("historia: la cámara", () => {
    const c: Camara = { ojo: [0, 0, 10], mira: [0, 0, 0], fov: 90, corre: [0, 0] };

    test("lo que mira cae al centro, y la derecha y arriba van donde corresponde", () => {
        const m = matriz(c, 2), en = (x: number, y: number, z: number) => proyectar(m, [x, y, z]);
        expect(en(0, 0, 0)).toMatchObject({ x: 0.5, y: 0.5, delante: true });
        // A 10 m y con 90° se ven 10 m hacia arriba y, en un lienzo de 2:1, 20 m hacia el lado.
        expect(en(20, 0, 0).x).toBeCloseTo(1, 5);
        expect(en(0, 10, 0).y).toBeCloseTo(0, 5);
        expect(en(0, 0, 12).delante).toBe(false);
    });

    test("correr la escena la mueve entera sin deformarla", () => {
        const m = matriz({ ...c, corre: [0.2, 0.1] }, 2), a = proyectar(m, [0, 0, 0]), lejos = proyectar(m, [0, 0, -30]);
        expect(a.x).toBeCloseTo(0.7, 5); expect(a.y).toBeCloseTo(0.4, 5);
        expect(lejos.x).toBeCloseTo(0.7, 5); expect(lejos.y).toBeCloseTo(0.4, 5);
    });

    test("descarta lo que queda atrás o al lado, y no lo que asoma", () => {
        const m = matriz(c, 1);
        expect(seVe(m, [0, 0, 0], 1)).toBe(true);
        expect(seVe(m, [0, 0, 30], 5)).toBe(false);
        expect(seVe(m, [60, 0, 0], 5)).toBe(false);
        expect(seVe(m, [13, 0, 0], 5)).toBe(true);
    });
});

test.describe("historia: el guion", () => {
    const pasos = Array.from({ length: 641 }, (_, i) => -1 + i / 100);

    test("la cámara no da saltos ni se mete bajo la calle, en pantalla ancha y en teléfono", () => {
        for (const aspecto of [16 / 9, 390 / 844]) {
            let antes = camara(pasos[0], aspecto);
            for (const s of pasos.slice(1)) {
                const c = camara(s, aspecto), d = Math.hypot(...c.ojo.map((v, i) => v - antes.ojo[i]));
                expect(d, `s = ${s}`).toBeLessThan(1.9);
                expect(c.ojo[1], `s = ${s}`).toBeGreaterThan(0.9);
                antes = c;
            }
        }
    });

    test("dentro del local no estorba la casa, que está justo donde se para la cámara", () => {
        for (const s of [1.95, 2.2, 3, 3.25]) expect(escena(s, 0).casa!.arma).toBe(0);
        for (const s of [1, 1.8, 3.4, 4.3, 5]) expect(escena(s, 0).casa!.arma).toBe(1);
    });

    test("empieza y termina a la hora del tema de la página", () => {
        for (const [tema, noche] of [["oscuro", 1], ["claro", 0]] as const) {
            expect(hora(-1, tema)).toBe(noche); expect(hora(5, tema)).toBe(noche);
            expect(hora(0, tema)).toBe(1); expect(hora(2, tema)).toBe(1);
            expect(hora(3, tema)).toBe(0); expect(hora(4, tema)).toBe(0);
        }
    });

    test("el ramo elegido está siempre en un solo lugar, y los otros dos en ninguno", () => {
        for (const ramo of [0, 1, 2]) for (const s of pasos.filter((x) => x > 3.05)) {
            const e = escena(s, ramo);
            const donde = [e.floreria, e.reparto, e.casa].filter((l) => l!.f[`ramo:${ramo}`] > 0);
            expect(donde.length, `ramo ${ramo}, s = ${s}`).toBe(1);
            for (const otro of [0, 1, 2]) if (otro !== ramo) expect([e.floreria, e.reparto, e.casa].every((l) => l!.f[`ramo:${otro}`] === 0)).toBe(true);
        }
    });

    test("cada paso muestra lo que cuenta", () => {
        expect(escena(0.3, 0).floreria!.f.cortina).toBe(1);
        expect(escena(1, 0).casa).toMatchObject({ arma: 1, f: { catalogo: 1, "opcion:0": 2, "opcion:1": 1, "marca:0": 1, "marca:1": 0 } });
        expect(escena(2.3, 0).floreria!.f).toMatchObject({ pedido: 1, listo: 1, etiqueta: 1, cortina: 1 });
        expect(escena(3.1, 2).floreria!.f).toMatchObject({ cortina: 0, florista: 1, "ramo:2": 1 });
        expect(escena(4.35, 1).casa!.f).toMatchObject({ vecina: 1, "ramo:1": 1 });
        for (const { lugar } of MAPA) expect(escena(5, 0)[lugar]!.arma, lugar).toBe(1);
        expect(hilos(1.1).every((h) => h.punta === 0)).toBe(true);
        expect(hilos(1.8)[0].punta).toBeGreaterThan(0.5);
    });

    test("los nombres del mapa caben en la pantalla y no se tapan", () => {
        for (const [w, h] of [[1440, 900], [1024, 768], [390, 844], [320, 640], [2560, 1300]]) {
            const m = matriz(camara(5, w / h), w / h);
            const puntos = MAPA.map(({ lugar, nombre, alto }) => { const [x, , z] = SITIOS[lugar as keyof typeof SITIOS], q = proyectar(m, [x, alto, z]); return { nombre, x: q.x * w, y: q.y * h, ancho: nombre.length * 8.4 + 26 }; });
            for (const p of puntos) {
                expect(p.x - p.ancho / 2, `${p.nombre} a ${w} px`).toBeGreaterThanOrEqual(-p.ancho * 0.12); expect(p.x + p.ancho / 2, `${p.nombre} a ${w} px`).toBeLessThanOrEqual(w + p.ancho * 0.12);
                expect(p.y, p.nombre).toBeGreaterThan(20); expect(p.y, p.nombre).toBeLessThan(h * 0.8);
                for (const q of puntos) if (p !== q) expect(Math.abs(p.x - q.x) > (p.ancho + q.ancho) / 2 || Math.abs(p.y - q.y) > 34, `${p.nombre} y ${q.nombre} a ${w} px`).toBe(true);
            }
        }
    });
});
