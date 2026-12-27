import { expect, test } from "@playwright/test";
import { matriz, proyectar, seVe, type Camara } from "../../src/modules/viaje/camara";
import { ACTOS, MAPA, SITIOS, TERMINADOS, camara, correrActos, escena, hilos, hora, reloj, type Actos } from "../../src/modules/viaje/guion";
import { EQUIPOS, PAPELES } from "../../src/modules/viaje/maquetas/lugares";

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

    test("donde se para la cámara no hay ningún edificio", () => {
        for (const s of [1.95, 2.2, 3, 3.4, 4.1]) expect(escena(s, 0).casa!.arma, `casa, s = ${s}`).toBe(0);
        for (const s of [1, 1.8, 5]) expect(escena(s, 0).casa!.arma, `casa, s = ${s}`).toBe(1);
        for (const s of [3.8, 4.1, 4.4]) expect(escena(s, 0).sala!.arma, `sala, s = ${s}`).toBe(0);
        for (const s of [2.6, 3.1, 3.7, 5]) expect(escena(s, 0).sala!.arma, `sala, s = ${s}`).toBe(1);
    });

    test("empieza y termina a la hora del tema de la página, y amanece entre la falla y los papeles", () => {
        for (const [tema, noche] of [["oscuro", 1], ["claro", 0]] as const) {
            expect(hora(-1, tema)).toBe(noche); expect(hora(5, tema)).toBe(noche);
            for (const s of [0, 1, 2, 3.1]) expect(hora(s, tema)).toBe(1);
            expect(hora(4, tema)).toBe(0);
        }
        // El relojito dice lo mismo que los textos, y nunca retrocede.
        expect([1.04, 2.3, 3.06, 4.08].map(reloj)).toEqual(["22:47", "22:49", "03:12", "07:30"]);
    });

    test("cada paso muestra lo que cuenta", () => {
        expect(escena(0.3, 0).floreria!.f.cortina).toBe(1);
        expect(escena(1, 0).casa).toMatchObject({ arma: 1, f: { catalogo: 1, "opcion:0": 2, "opcion:1": 1, "marca:0": 1, "marca:1": 0 } });
        expect(escena(2.3, 0).floreria!.f).toMatchObject({ pedido: 1, espera: 0, listo: 1, ticket: 2, "ticket:0": 2, sello: 1, cortina: 1 });
        for (const { lugar } of MAPA) expect(escena(5, 0)[lugar]!.arma, lugar).toBe(1);
        expect(hilos(1.1).every((h) => h.punta === 0)).toBe(true);
        expect(hilos(1.8)[0].punta).toBeGreaterThan(0.5);
    });

    /** El reloj de una escena con la página quieta en `s`, después de unos segundos. */
    const tras = (s: number, segundos: number) => { let a: Actos = { pedido: 0, falla: 0, lectura: 0 }; for (let t = 0; t < segundos - 1e-6; t += 0.05) a = correrActos(a, s, 0.05); return a; };

    test("el pedido: la boleta se timbra al llegar a su pinza y recién ahí baja la bodega y sale el aviso", () => {
        for (const ramo of [0, 1, 2]) {
            let antes = 0;
            for (let t = 0; t <= ACTOS.pedido.dura; t += 0.1) {
                const f = escena(2.1, ramo, tras(2.1, t)).floreria!.f;
                expect(f.ticket).toBeGreaterThanOrEqual(antes); antes = f.ticket!;
                if (f.sello! > 0) expect(f.ticket).toBe(2);
                if (f.ticket! > 0) expect(f.listo).toBe(1);
                if (f.aviso! > 0) expect(f[`poca:${ramo}`]).toBeGreaterThan(0);
                // Una sola barra por flor: la verde o la que avisa que quedan pocas.
                for (const q of [0, 1, 2]) expect(f[`barra:${q}`]! > 0 !== f[`poca:${q}`]! > 0, `flor ${q} a los ${t.toFixed(1)} s`).toBe(true);
            }
            const fin = escena(2.1, ramo).floreria!.f;
            for (const q of [0, 1, 2]) expect(fin[`poca:${q}`]! > 0).toBe(q === ramo);
            expect(fin.aviso).toBe(1);
        }
    });

    test("la falla: cae solo el equipo elegido, el vigilante llega antes de levantarlo y al final todo responde", () => {
        for (const equipo of EQUIPOS.keys()) {
            const en = (t: number) => escena(3.1, 0, tras(3.1, t), equipo).sala!.f;
            for (let t = 0; t <= ACTOS.falla.dura; t += 0.1) {
                const f = en(t);
                for (const i of EQUIPOS.keys()) { expect(f[`verde:${i}`]! > 0 !== f[`roja:${i}`]! > 0, `luces de ${i} a los ${t.toFixed(1)} s`).toBe(true); if (i !== equipo) expect(f[`equipo:${i}`]).toBe(0); }
                expect(f.pulso! > 0 !== f.plano! > 0).toBe(true);
            }
            expect(en(2.5)[`equipo:${equipo}`]).toBe(1);
            // Sigue botado hasta que el vigilante terminó de bajar.
            expect(en(3.95)[`equipo:${equipo}`]).toBe(1); expect(en(3.95).ojo).toBeCloseTo(en(4.4).ojo!, 2); expect(en(4.4).ojo).toBeGreaterThan(1);
            const fin = escena(3.1, 0, TERMINADOS, equipo).sala!.f;
            expect(fin).toMatchObject({ [`equipo:${equipo}`]: 0, [`verde:${equipo}`]: 1, ojo: 0, pulso: 1, "nota:0": 1, "nota:1": 1, "nota:2": 1 });
        }
    });

    test("la lectura: ninguna fila aparece antes de que su boleta pase por el lector", () => {
        for (let t = 0; t <= ACTOS.lectura.dura; t += 0.1) {
            const f = escena(4.1, 0, tras(4.1, t)).oficina!.f;
            for (const i of PAPELES.keys()) if (f[`fila:${i}`]! > 0) expect(f[`hoja:${i}`], `boleta ${i} a los ${t.toFixed(1)} s`).toBeGreaterThan(1.5);
            // De a una en el lector.
            expect(PAPELES.filter((_, i) => f[`hoja:${i}`] === 1).length).toBeLessThanOrEqual(1);
        }
        const fin = escena(4.1, 0).oficina!.f;
        for (const i of PAPELES.keys()) { expect(fin[`hoja:${i}`]).toBe(2); expect(fin[`fila:${i}`]).toBe(1); }
        expect(PAPELES.filter((p) => p === null), "una queda para la persona").toHaveLength(1);
    });

    test("al subir la página las escenas se devuelven, y al pasar de largo terminan en menos de dos segundos", () => {
        expect(correrActos(tras(2.1, 3), 1.5, 0.05).pedido).toBe(0);
        expect(tras(2.6, 1.5).pedido).toBe(ACTOS.pedido.dura);
        expect(tras(3.5, 1.5).falla).toBe(ACTOS.falla.dura);
    });

    test("quien se queda quieto al llegar a la tienda no ve los pétalos detenidos sobre la pantalla", () => {
    const quedan = (seg: number) => { const [h] = hilos(2.02, { pedido: seg, falla: 0, lectura: 0 }); return h!.punta - h!.cola; };
    expect(quedan(0)).toBeGreaterThan(0);
    expect(quedan(0.8)).toBeLessThan(1e-6);
    // Y al bajar sin detenerse, el recorrido no pega saltos.
    let antes = 0; for (let s = 1.5; s <= 1.98; s += 0.01) { const c = hilos(s, { pedido: 0, falla: 0, lectura: 0 })[0]!.cola; expect(c - antes).toBeLessThan(0.05); expect(c).toBeGreaterThanOrEqual(antes); antes = c; }
  });
  test("los nombres del mapa caben en la pantalla y no se tapan", () => {
        for (const [w, h] of [[1440, 900], [1024, 768], [390, 844], [320, 640], [2560, 1300]]) {
            const m = matriz(camara(5, w / h), w / h);
            const puntos = MAPA.map(({ lugar, nombre, alto }) => { const [x, , z] = SITIOS[lugar], q = proyectar(m, [x, alto, z]); return { nombre, x: q.x * w, y: q.y * h, ancho: w < 600 ? nombre.length * 7 + 16 : nombre.length * 8.4 + 26 }; });
            for (const p of puntos) {
                expect(p.x - p.ancho / 2, `${p.nombre} a ${w} px`).toBeGreaterThanOrEqual(-p.ancho * 0.12); expect(p.x + p.ancho / 2, `${p.nombre} a ${w} px`).toBeLessThanOrEqual(w + p.ancho * 0.12);
                expect(p.y, p.nombre).toBeGreaterThan(20); expect(p.y, p.nombre).toBeLessThan(h * 0.8);
                for (const q of puntos) if (p !== q) expect(Math.abs(p.x - q.x) > (p.ancho + q.ancho) / 2 || Math.abs(p.y - q.y) > 34, `${p.nombre} y ${q.nombre} a ${w} px`).toBe(true);
            }
        }
    });
});
