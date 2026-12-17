import { expect, test } from "@playwright/test";
// El Worker que reemplaza a juegos.devnico.cl (infra/juegos-redireccion): todo lo que llegue ahí va a /juegos del sitio.
import worker from "../../../../infra/juegos-redireccion/worker.mjs";

const DESTINO = "https://devnico.cl/juegos";
const pedir = (url: string, metodo = "GET") => worker.fetch(new Request(url, { method: metodo, redirect: "manual" }));

test.describe("redirección de juegos.devnico.cl", () => {
    for (const url of ["https://juegos.devnico.cl/", "https://juegos.devnico.cl/openttd/?x=1", "https://juegos.devnico.cl/freedoom/doom.wasm",
        "http://juegos.devnico.cl/fuentes/"]) {
        test(`${url} responde 301 a /juegos`, async () => {
            const r = await pedir(url);
            expect(r.status).toBe(301);
            expect(r.headers.get("location")).toBe(DESTINO);
        });
    }

    test("también un HEAD o un POST, sin cuerpo y sin cookies", async () => {
        for (const metodo of ["HEAD", "POST"]) {
            const r = await pedir("https://juegos.devnico.cl/openttd/", metodo);
            expect(r.status).toBe(301);
            expect(r.headers.get("location")).toBe(DESTINO);
            expect(r.headers.get("set-cookie")).toBeNull();
            expect(await r.text()).toBe("");
        }
    });

    test("la redirección se puede guardar un día, no para siempre", async () => {
        const r = await pedir("https://juegos.devnico.cl/");
        expect(r.headers.get("cache-control")).toBe("public, max-age=86400");
    });
});
