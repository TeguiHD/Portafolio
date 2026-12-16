import { test } from "node:test";
import assert from "node:assert/strict";
import { palancaATeclas, crearGiro, crearEntrada, leerMando, TECLA, BOTON, UNIDADES_POR_PX } from "./controles.mjs";

const nada = { arriba: false, abajo: false, izquierda: false, derecha: false };

test("la palanca hacia arriba solo avanza", () => {
    assert.deepEqual(palancaATeclas(0, -1), { ...nada, arriba: true });
});

test("dentro de la zona muerta la palanca no hace nada", () => {
    assert.deepEqual(palancaATeclas(0.1, 0.1), nada);
});

test("en diagonal la palanca avanza y se desplaza a la vez", () => {
    assert.deepEqual(palancaATeclas(0.8, -0.8), { ...nada, arriba: true, derecha: true });
});

test("casi vertical, la palanca no se desplaza sin querer", () => {
    assert.deepEqual(palancaATeclas(0.3, -0.9), { ...nada, arriba: true });
});

test("arrastrar 30 px a la derecha gira a la derecha en proporción", () => {
    const giros = [];
    const giro = crearGiro((dx) => giros.push(dx));
    giro.empezar(100);
    giro.mover(112);
    giro.mover(130);
    giro.terminar();
    assert.ok(giros.length > 0 && giros.every((dx) => dx > 0));
    assert.equal(giros.reduce((a, b) => a + b, 0), 30 * UNIDADES_POR_PX);

    const largos = [];
    const otro = crearGiro((dx) => largos.push(dx));
    otro.empezar(100);
    otro.mover(160);
    assert.equal(largos.reduce((a, b) => a + b, 0), 2 * 30 * UNIDADES_POR_PX);
});

test("los arrastres lentos no pierden los píxeles sueltos", () => {
    const giros = [];
    const giro = crearGiro((dx) => giros.push(dx), 0.5);
    giro.empezar(0);
    for (let x = 1; x <= 10; x++) giro.mover(x);
    assert.equal(giros.reduce((a, b) => a + b, 0), 5);
});

/** Motor de mentira con reloj propio. */
function motorFalso() {
    const llamadas = [];
    let ahora = 0;
    const pendientes = [];
    return {
        llamadas,
        motor: {
            tecla: (t, abajo) => llamadas.push(["tecla", t, abajo]),
            mando: (botones, lateral) => llamadas.push(["mando", botones, lateral]),
            giro: (dx) => llamadas.push(["giro", dx]),
        },
        reloj: {
            ahora: () => ahora,
            programar: (fn, ms) => pendientes.push({ fn, en: ahora + ms }),
        },
        avanzar(ms) {
            ahora += ms;
            for (const p of pendientes.splice(0).sort((a, b) => a.en - b.en)) {
                if (p.en <= ahora) p.fn();
                else pendientes.push(p);
            }
        },
    };
}

test("dos fuentes que piden la misma tecla la presionan y la sueltan una vez", () => {
    const f = motorFalso();
    const entrada = crearEntrada(f.motor, f.reloj);
    entrada.teclas("palanca", [TECLA.arriba]);
    entrada.teclas("mando", [TECLA.arriba]);
    f.avanzar(100);
    entrada.teclas("palanca", []);
    assert.deepEqual(f.llamadas, [["tecla", TECLA.arriba, true]]);
    entrada.teclas("mando", []);
    assert.deepEqual(f.llamadas, [["tecla", TECLA.arriba, true], ["tecla", TECLA.arriba, false]]);
});

test("los botones de todas las fuentes se juntan y solo se envían al cambiar", () => {
    const f = motorFalso();
    const entrada = crearEntrada(f.motor, f.reloj);
    entrada.botones("tactil", BOTON.disparar);
    entrada.botones("mando", BOTON.usar);
    entrada.botones("mando", BOTON.usar);
    assert.deepEqual(f.llamadas, [["mando", BOTON.disparar, 0], ["mando", BOTON.disparar | BOTON.usar, 0]]);
});

test("el desplazamiento lateral va en el joystick, sumado entre fuentes y sin pasar de 1", () => {
    const f = motorFalso();
    const entrada = crearEntrada(f.motor, f.reloj);
    entrada.lateral("palanca", -1);
    entrada.lateral("mando", -1);
    entrada.lateral("mando", 1);
    entrada.botones("tactil", BOTON.usar);
    assert.deepEqual(f.llamadas, [["mando", 0, -1], ["mando", 0, 0], ["mando", BOTON.usar, 0]]);
});

test("un toque muy breve se mantiene lo justo para que el motor lo vea", () => {
    const f = motorFalso();
    const entrada = crearEntrada(f.motor, f.reloj);
    entrada.botones("tactil", BOTON.disparar);
    f.avanzar(10);
    entrada.botones("tactil", 0);
    assert.deepEqual(f.llamadas, [["mando", BOTON.disparar, 0]]);
    f.avanzar(100);
    assert.deepEqual(f.llamadas, [["mando", BOTON.disparar, 0], ["mando", 0, 0]]);
});

test("soltar y volver a tocar antes de tiempo deja el botón presionado", () => {
    const f = motorFalso();
    const entrada = crearEntrada(f.motor, f.reloj);
    entrada.teclas("tactil", [TECLA.mapa]);
    f.avanzar(10);
    entrada.teclas("tactil", []);
    entrada.teclas("tactil", [TECLA.mapa]);
    f.avanzar(100);
    assert.deepEqual(f.llamadas, [["tecla", TECLA.mapa, true]]);
});

function mando({ ejes = [0, 0, 0, 0], pulsados = [] } = {}) {
    return {
        mapping: "standard",
        axes: ejes,
        buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pulsados.includes(i), value: pulsados.includes(i) ? 1 : 0 })),
    };
}

test("el mando quieto no pide nada", () => {
    assert.deepEqual(leerMando(mando()), { teclas: [], botones: 0, lateral: 0, giro: 0 });
});

test("la palanca izquierda del mando avanza y se desplaza; la derecha gira", () => {
    const l = leerMando(mando({ ejes: [0.9, -0.9, 0.6, 0] }));
    assert.deepEqual(l.teclas, [TECLA.arriba]);
    assert.equal(l.lateral, 1);
    assert.ok(l.giro > 0 && l.giro < 1);
    assert.equal(leerMando(mando({ ejes: [0, 0, -1, 0] })).giro, -1);
});

test("los botones del mando siguen la costumbre de las consolas", () => {
    assert.equal(leerMando(mando({ pulsados: [7] })).botones, BOTON.disparar);
    assert.equal(leerMando(mando({ pulsados: [0] })).botones, BOTON.disparar);
    assert.equal(leerMando(mando({ pulsados: [1] })).botones, BOTON.usar);
    assert.equal(leerMando(mando({ pulsados: [6] })).botones, BOTON.correr);
    assert.deepEqual(leerMando(mando({ pulsados: [5] })).teclas, [TECLA.armaSiguiente]);
    assert.deepEqual(leerMando(mando({ pulsados: [4] })).teclas, [TECLA.armaAnterior]);
    assert.deepEqual(leerMando(mando({ pulsados: [9] })).teclas, [TECLA.menu]);
    assert.deepEqual(leerMando(mando({ pulsados: [8] })).teclas, [TECLA.mapa]);
    assert.deepEqual(leerMando(mando({ pulsados: [12, 15] })).teclas.toSorted(), [TECLA.arriba, TECLA.derecha].toSorted());
});
