// Pruebas de las salas sin Cloudflare:  node --test infra/salas/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import worker, { origen, MAX_MENSAJE, RAFAGA, VACIA_MS, VIDA_MS } from "./worker.mjs";
import { mesa } from "./mesa-de-prueba.mjs";

const A = "clave-de-ana-0001", B = "clave-de-beto-002", C = "clave-de-caro-003";
const sistema = (w) => w.recibido.filter((t) => t[0] === "!").map((t) => JSON.parse(t.slice(1)));

test("dos se encuentran, se hablan y ven cuando el otro se va", async () => {
    const m = mesa(), a = await m.entrar(A, "&crear=1"), b = await m.entrar(B);
    assert.deepEqual(sistema(a), [{ t: "hola", yo: 0, max: 2, estan: [0] }, { t: "entra", p: 1 }]);
    assert.deepEqual(sistema(b), [{ t: "hola", yo: 1, max: 2, estan: [0, 1] }]);
    m.decir(a, "pase"); m.decir(b, "gol: 1");
    assert.equal(b.recibido.at(-1), "0:pase"); assert.equal(a.recibido.at(-1), "1:gol: 1");
    await m.salir(b);
    assert.deepEqual(sistema(a).at(-1), { t: "sale", p: 1 });
});

test("quien no crea no puede entrar a una sala que no existe, y una llena rechaza", async () => {
    const m = mesa();
    assert.equal((await m.entrar(B)).cierre.codigo, 4004);
    await m.entrar(A, "&crear=1"); await m.entrar(B);
    assert.equal((await m.entrar(C)).cierre.codigo, 4009);
    assert.equal((await m.entrar(C, "&crear=1")).cierre.codigo, 4010);
});

test("quien vuelve de un corte recupera su puesto y la pestaña vieja se cierra sin anunciar que se fue", async () => {
    const m = mesa(), a = await m.entrar(A, "&crear=1"), b = await m.entrar(B), b2 = await m.entrar(B);
    assert.equal(b.cierre.codigo, 4001); assert.equal(sistema(b2)[0].yo, 1);
    await m.sala.webSocketClose(b, 4001);
    assert.deepEqual(sistema(a).map((x) => x.t), ["hola", "entra", "entra"]);
    m.decir(b2, "sigo"); assert.equal(a.recibido.at(-1), "1:sigo");
});

test("corta a quien inunda la sala o manda algo enorme", async () => {
    const m = mesa(), a = await m.entrar(A, "&crear=1"), b = await m.entrar(B);
    for (let i = 0; i < RAFAGA + 20; i++) m.decir(b, "x");
    assert.equal(b.cierre.codigo, 4029); assert.deepEqual(sistema(a).at(-1), { t: "sale", p: 1 });
    m.decir(a, "x".repeat(MAX_MENSAJE + 1)); assert.equal(a.cierre.codigo, 4030);
});

test("vacía se borra a los minutos; con gente dura hasta su vencimiento", async () => {
    const m = mesa(), a = await m.entrar(A, "&crear=1"), crea = Date.now();
    assert.ok(Math.abs(m.reloj.alarma - crea - VIDA_MS) < 1000);
    await m.sala.alarm(); assert.equal(m.datos.size, 1);
    await m.salir(a); assert.ok(Math.abs(m.reloj.alarma - Date.now() - VACIA_MS) < 1000);
    await m.sala.alarm(); assert.equal(m.datos.size, 0);
});

test("la puerta: solo el sitio, solo WebSocket, códigos bien formados y sin pasar la dirección de quien entra", async () => {
    let visto; const SALA = { idFromName: (n) => n, get: (n) => ({ fetch: (r) => { visto = { n, r }; return new Response("ok"); } }) };
    const pedir = (ruta, h = {}, env = {}) => worker.fetch(new Request(`https://devnico.cl${ruta}`, { headers: { Origin: "https://devnico.cl", Upgrade: "websocket", "CF-Connecting-IP": "203.0.113.9", Cookie: "a=b", ...h } }), { ORIGEN: "https://devnico.cl", SALA, ...env });
    const bien = `/salas/pichanga/ABC234?clave=${A}&crear=1&otra=1`;
    assert.equal((await pedir(bien)).status, 200);
    assert.equal(visto.n, "pichanga:ABC234"); assert.equal(visto.r.headers.get("cookie"), null); assert.equal(visto.r.headers.get("cf-connecting-ip"), null); assert.ok(!visto.r.url.includes("otra"));
    assert.equal((await pedir(bien, { Origin: "https://otro.cl" })).status, 403);
    assert.equal((await pedir(bien, { Upgrade: "" })).status, 426);
    assert.equal((await pedir("/salas/pichanga/abc?clave=" + A)).status, 404);
    assert.equal((await pedir("/salas/pichanga/ABC234?clave=corta")).status, 400);
    assert.equal((await pedir(bien, {}, { POR_MINUTO: { limit: async () => ({ success: false }) } })).status, 429);
});

test("el tope es por casa: en IPv6 vale el bloque /64, escrito como venga", () => {
    assert.equal(origen("2001:db8:1:2:aaaa::1"), origen("2001:DB8:1:2:0:ffff:0:9"));
    assert.equal(origen("2001:db8::1"), "2001:db8:0:0::/64");
    assert.notEqual(origen("2001:db8:1:2::1"), origen("2001:db8:1:3::1"));
    assert.equal(origen("203.0.113.9"), "203.0.113.9"); assert.equal(origen(null), "sin-ip");
});
