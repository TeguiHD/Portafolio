import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, readFile, readdir, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { nombreConHuella, ponerHuellas } from "./huellas.mjs";

const huella = (texto) => createHash("sha256").update(texto).digest("hex").slice(0, 16);

async function carpeta(archivos) {
    const raiz = await mkdtemp(join(tmpdir(), "huellas-"));
    for (const [ruta, contenido] of Object.entries(archivos)) {
        await mkdir(join(raiz, ruta, ".."), { recursive: true });
        await writeFile(join(raiz, ruta), contenido);
    }
    return raiz;
}

test("la huella va antes de la extensión, también si es doble", () => {
    assert.equal(nombreConHuella("motor.wasm", "0123456789abcdef"), "motor.0123456789abcdef.wasm");
    assert.equal(nombreConHuella("freedoom1.wad.gz", "0123456789abcdef"), "freedoom1.0123456789abcdef.wad.gz");
});

test("renombra cada archivo según su contenido y corrige donde se nombra", async () => {
    const raiz = await carpeta({
        "freedoom/motor.wasm": "binario",
        "freedoom/index.html": '<link rel="preload" href="motor.wasm">',
        "freedoom/juego.mjs": 'f(ruta.endsWith(".wasm") ? "motor.wasm" : ruta); g("motor.wasm"); "otromotor.wasm"',
    });
    try {
        const nombres = await ponerHuellas(raiz, [{ archivo: "freedoom/motor.wasm", en: ["freedoom/index.html", "freedoom/juego.mjs"] }]);
        const nuevo = `motor.${huella("binario")}.wasm`;
        assert.deepEqual(nombres, { "freedoom/motor.wasm": `freedoom/${nuevo}` });
        assert.deepEqual((await readdir(join(raiz, "freedoom"))).sort(), ["index.html", "juego.mjs", nuevo].sort());
        assert.equal(await readFile(join(raiz, "freedoom", nuevo), "utf8"), "binario");
        assert.equal(await readFile(join(raiz, "freedoom/index.html"), "utf8"), `<link rel="preload" href="${nuevo}">`);
        assert.equal(await readFile(join(raiz, "freedoom/juego.mjs"), "utf8"),
            `f(ruta.endsWith(".wasm") ? "${nuevo}" : ruta); g("${nuevo}"); "otromotor.wasm"`);
    } finally {
        await rm(raiz, { recursive: true });
    }
});

test("falla si un archivo que debía nombrarlo ya no lo nombra", async () => {
    const raiz = await carpeta({ "openttd/openttd.data": "datos", "openttd/juego.mjs": "sin referencias" });
    try {
        await assert.rejects(ponerHuellas(raiz, [{ archivo: "openttd/openttd.data", en: ["openttd/juego.mjs"] }]),
            /openttd\/juego\.mjs no nombra "openttd\.data"/);
    } finally {
        await rm(raiz, { recursive: true });
    }
});
