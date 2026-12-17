// Pruebas rápidas sin Playwright:  node --test infra/juegos-redireccion/worker.test.mjs
// (la batería completa está en APP/NEXT_APP/tests/e2e/juegos-redireccion-logica.spec.ts)
import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.mjs";

test("cualquier ruta de juegos.devnico.cl responde 301 a devnico.cl/juegos", async () => {
    for (const url of ["https://juegos.devnico.cl/", "https://juegos.devnico.cl/openttd/?x=1", "http://juegos.devnico.cl/fuentes/"]) {
        const r = await worker.fetch(new Request(url));
        assert.equal(r.status, 301);
        assert.equal(r.headers.get("location"), "https://devnico.cl/juegos");
    }
});
