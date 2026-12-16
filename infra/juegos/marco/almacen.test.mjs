import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { disponible } from "./almacen.mjs";

afterEach(() => { delete globalThis.indexedDB; });

test("sin IndexedDB no hay dónde guardar", async () => {
    delete globalThis.indexedDB;
    assert.equal(await disponible(), false);
});

test("si abrir la base falla (navegación privada), no hay dónde guardar", async () => {
    globalThis.indexedDB = { open() { throw new DOMException("bloqueado", "InvalidStateError"); } };
    assert.equal(await disponible(), false);
});

test("si la base abre, hay dónde guardar", async () => {
    globalThis.indexedDB = {
        open() {
            const pedido = {};
            queueMicrotask(() => { pedido.result = { close() {} }; pedido.onsuccess?.(); });
            return pedido;
        },
        deleteDatabase() { return {}; },
    };
    assert.equal(await disponible(), true);
});
