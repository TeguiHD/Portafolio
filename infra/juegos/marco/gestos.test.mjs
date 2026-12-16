import { test, mock, afterEach } from "node:test";
import assert from "node:assert/strict";
import { traducirGestos } from "./gestos.mjs";

afterEach(() => mock.timers.reset());

// Un elemento mínimo: solo necesita recibir eventos de puntero.
function preparar() {
    const el = new EventTarget();
    const gestos = [];
    const soltar = traducirGestos(el, (g) => gestos.push(g));
    const puntero = (tipo, id, x, y) => {
        const e = new Event(tipo);
        Object.assign(e, { pointerId: id, clientX: x, clientY: y, pointerType: "touch", preventDefault() {} });
        el.dispatchEvent(e);
    };
    const esperar = (ms) => mock.timers.tick(ms);
    return { gestos, puntero, esperar, soltar };
}

test("mantener presionado sin moverse es un clic derecho", () => {
    mock.timers.enable({ apis: ["setTimeout"] });
    const { gestos, puntero, esperar } = preparar();
    puntero("pointerdown", 1, 100, 100);
    esperar(600);
    puntero("pointerup", 1, 102, 101);
    assert.deepEqual(gestos.map((g) => g.tipo), ["clic-derecho"]);
    assert.equal(gestos[0].x, 100);
    mock.timers.reset();
});

test("tocar y soltar enseguida es un clic", () => {
    mock.timers.enable({ apis: ["setTimeout"] });
    const { gestos, puntero, esperar } = preparar();
    puntero("pointerdown", 1, 50, 60);
    esperar(100);
    puntero("pointerup", 1, 50, 60);
    esperar(600);
    assert.deepEqual(gestos, [{ tipo: "clic", x: 50, y: 60 }]);
    mock.timers.reset();
});

test("un dedo que se mueve arrastra, con inicio, medio y fin", () => {
    mock.timers.enable({ apis: ["setTimeout"] });
    const { gestos, puntero, esperar } = preparar();
    puntero("pointerdown", 1, 100, 100);
    esperar(50);
    puntero("pointermove", 1, 120, 100);
    puntero("pointermove", 1, 140, 100);
    puntero("pointerup", 1, 140, 100);
    esperar(600);
    const fases = gestos.map((g) => g.tipo === "arrastre" && g.fase);
    assert.equal(fases[0], "inicio");
    assert.ok(fases.includes("medio"));
    assert.equal(fases.at(-1), "fin");
    assert.ok(gestos.every((g) => g.tipo === "arrastre"), "no debe haber clics");
    assert.equal(gestos.filter((g) => g.fase !== "inicio").reduce((s, g) => s + g.dx, 0), 40);
    mock.timers.reset();
});

test("separar dos dedos acerca (rueda negativa) y juntarlos aleja (rueda positiva)", () => {
    mock.timers.enable({ apis: ["setTimeout"] });
    const separar = preparar();
    separar.puntero("pointerdown", 1, 100, 100);
    separar.puntero("pointerdown", 2, 200, 100);
    separar.puntero("pointermove", 2, 300, 100);
    const ruedasA = separar.gestos.filter((g) => g.tipo === "rueda");
    assert.ok(ruedasA.length > 0 && ruedasA.every((g) => g.delta < 0));

    const juntar = preparar();
    juntar.puntero("pointerdown", 1, 100, 100);
    juntar.puntero("pointerdown", 2, 300, 100);
    juntar.puntero("pointermove", 2, 160, 100);
    const ruedasB = juntar.gestos.filter((g) => g.tipo === "rueda");
    assert.ok(ruedasB.length > 0 && ruedasB.every((g) => g.delta > 0));
    assert.ok(juntar.gestos.every((g) => g.tipo === "rueda"), "pellizcar no debe dejar clics ni arrastres");
    mock.timers.reset();
});

test("dos dedos que empiezan en el mismo punto, o que se juntan del todo, no congelan el juego", () => {
    const { gestos, puntero } = preparar();
    puntero("pointerdown", 1, 100, 100);
    puntero("pointerdown", 2, 100, 100);
    puntero("pointermove", 2, 300, 100);
    puntero("pointermove", 2, 100, 100);
    puntero("pointermove", 2, 300, 100);
    assert.ok(gestos.every((g) => g.tipo === "rueda"));
    assert.ok(gestos.length <= 18, `demasiados pasos de rueda: ${gestos.length}`);
});

test("soltar deja de escuchar", () => {
    mock.timers.enable({ apis: ["setTimeout"] });
    const { gestos, puntero, esperar, soltar } = preparar();
    soltar();
    puntero("pointerdown", 1, 10, 10);
    esperar(100);
    puntero("pointerup", 1, 10, 10);
    assert.deepEqual(gestos, []);
    mock.timers.reset();
});
