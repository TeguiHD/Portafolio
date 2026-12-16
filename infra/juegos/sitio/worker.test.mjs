// Pruebas del Worker de juegos.devnico.cl con un ASSETS simulado:  node --test infra/juegos/sitio/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.mjs";

const CSP = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; img-src 'self' data: blob:; "
    + "style-src 'self'; frame-ancestors 'self' https://devnico.cl; base-uri 'none'; form-action 'none'; object-src 'none'";
const INMUTABLE = "public, max-age=31536000, immutable";

/** Un ASSETS que contesta como lo haría Cloudflare, más una cookie que nunca debería salir. */
function assets(estado = 200, cabeceras = {}) {
    const pedidas = [];
    return {
        pedidas,
        ASSETS: {
            async fetch(peticion) {
                pedidas.push(peticion);
                return new Response(estado === 304 ? null : "cuerpo", {
                    status: estado,
                    headers: { "content-type": "application/octet-stream", etag: '"abc"', "set-cookie": "rastreo=1", ...cabeceras },
                });
            },
        },
    };
}
const pedir = (ruta, env, init) => worker.fetch(new Request(`https://juegos.devnico.cl${ruta}`, init), env);

test("toda respuesta sale con las cabeceras de seguridad y sin cookies", async () => {
    const r = await pedir("/freedoom/", assets(200, { "content-type": "text/html; charset=utf-8" }));
    assert.equal(r.status, 200);
    assert.equal(r.headers.get("set-cookie"), null);
    assert.equal(r.headers.get("content-security-policy"), CSP);
    assert.equal(r.headers.get("x-content-type-options"), "nosniff");
    assert.equal(r.headers.get("referrer-policy"), "no-referrer");
    assert.equal(r.headers.get("cross-origin-resource-policy"), "same-site");
    assert.equal(r.headers.get("permissions-policy"),
        "fullscreen=(self), gamepad=(self), camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), "
        + "hid=(), midi=(), display-capture=(), publickey-credentials-get=()");
    assert.equal(r.headers.get("content-type"), "text/html; charset=utf-8");
    assert.equal(r.headers.get("etag"), '"abc"');
    assert.equal(await r.text(), "cuerpo");
});

test("el HTML se revalida en cada visita y Cloudflare no le inyecta su analítica", async () => {
    const r = await pedir("/openttd/", assets(200, { "content-type": "text/html; charset=utf-8" }));
    assert.equal(r.headers.get("cache-control"), "no-cache, no-transform");
});

test("un archivo con huella se guarda un año sin volver a preguntar", async () => {
    for (const ruta of ["/freedoom/motor.0123456789abcdef.wasm", "/freedoom/freedoom1.0123456789abcdef.wad.gz"]) {
        const r = await pedir(ruta, assets());
        assert.equal(r.headers.get("cache-control"), INMUTABLE, ruta);
    }
});

test("lo que no lleva huella se revalida aunque sea binario", async () => {
    for (const ruta of ["/freedoom/motor.wasm", "/marco/marco.mjs", "/fuentes/openttd-15.3-source.tar.xz"]) {
        const r = await pedir(ruta, assets());
        assert.equal(r.headers.get("cache-control"), "no-cache", ruta);
    }
});

test("un 404 o un 304 nunca quedan marcados como inmutables", async () => {
    const no = await pedir("/freedoom/motor.0123456789abcdef.wasm", assets(404));
    assert.equal(no.status, 404);
    assert.equal(no.headers.get("cache-control"), "no-cache");
    const igual = await pedir("/freedoom/motor.0123456789abcdef.wasm", assets(304));
    assert.equal(igual.status, 304);
    assert.equal(igual.headers.get("set-cookie"), null);
    assert.equal(igual.headers.get("content-security-policy"), CSP);
});

test("la raíz lleva a la página de juegos del sitio", async () => {
    const env = assets();
    const r = await pedir("/", env);
    assert.equal(r.status, 302);
    assert.equal(r.headers.get("location"), "https://devnico.cl/juegos");
    assert.equal(r.headers.get("content-security-policy"), CSP);
    assert.equal(env.pedidas.length, 0);
});

test("solo se aceptan lecturas", async () => {
    const env = assets();
    const r = await pedir("/freedoom/", env, { method: "POST", body: "x" });
    assert.equal(r.status, 405);
    assert.equal(r.headers.get("allow"), "GET, HEAD");
    assert.equal(env.pedidas.length, 0);
});
