import assert from "node:assert/strict";
import { test } from "node:test";
import { NUEVO, SEGUIDAS, duracion, leer, paso } from "./logica.mjs";

const T = Date.UTC(2026, 11, 27, 15, 0), MIN = 60_000, mal = { bien: false, motivo: "no contestó en 10 segundos", ms: 10_000 }, bien = { bien: true, ms: 80 };
const correr = (revisiones, estado = NUEVO) => revisiones.reduce((a, r, i) => { const x = paso(a.estado, r, T + i * 2 * MIN); return { estado: x.estado, correos: [...a.correos, x.correo] }; }, { estado, correos: [] });

test("una o dos fallas sueltas no avisan ni quedan como corte", () => {
    const x = correr([mal, mal, bien, mal, bien]);
    assert.deepEqual(x.correos, [null, null, null, null, null]);
    assert.equal(x.estado.cortes.length, 0);
});
test("avisa una sola vez, a la tercera, y otra al volver con lo que duró desde la primera falla", () => {
    const x = correr([mal, mal, mal, mal, mal, bien, bien]), con = x.correos.map((c) => c?.asunto ?? null);
    assert.equal(SEGUIDAS, 3);
    assert.deepEqual(con, [null, null, "devnico.cl no responde", null, null, "devnico.cl volvió: estuvo 10 min sin responder", null]);
    assert.deepEqual(x.estado.cortes, [{ desde: T, hasta: T + 10 * MIN, motivo: mal.motivo }]);
    assert.equal(x.estado.fallas, 0);
});
test("un segundo corte empieza de cero y conserva el anterior", () => {
    const uno = correr([mal, mal, mal, bien]), dos = correr([mal, mal, mal], uno.estado);
    assert.equal(dos.correos[2].asunto, "devnico.cl no responde");
    assert.equal(dos.estado.cortes.length, 1);
});
test("lee la respuesta de salud", () => {
    assert.equal(leer(200, { ok: true, base: true }).bien, true);
    assert.match(leer(503, { ok: false, base: false }).motivo, /base de datos/);
    assert.match(leer(530, null).motivo, /Cloudflare no alcanza/);
    assert.equal(leer(200, null).bien, false);
});
test("duraciones", () => { assert.deepEqual([duracion(10), duracion(59 * MIN), duracion(60 * MIN), duracion(200 * MIN)], ["1 min", "59 min", "1 h", "3 h 20 min"]); });
