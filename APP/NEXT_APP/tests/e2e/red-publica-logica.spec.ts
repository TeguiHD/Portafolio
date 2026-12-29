import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { gzipSync } from "node:zlib";
import { expect, test } from "@playwright/test";
import { destinoPermitido, pedirTexto } from "../../src/modules/pulse/lib/red";
import { crearFetchPublico } from "../../src/lib/red-publica";

/**
 * Lo que el servidor pide a direcciones que escriben otros (los enlaces de los feeds del blog). Un enlace preparado no
 * puede llevarlo a la red interna: ni con una IP disfrazada, ni cambiando el DNS entre la comprobación y la conexión.
 */
let servidor: Server, puerto = 0, pedidos: string[] = [];
test.beforeAll(async () => {
    servidor = createServer((req, res) => {
        pedidos.push(req.url ?? "");
        if (req.url === "/adentro") { res.writeHead(302, { location: "http://127.0.0.1/secreto" }); return void res.end(); }
        if (req.url === "/eco") { let c = ""; req.on("data", (x) => { c += x; }); return void req.on("end", () => { res.writeHead(200, { "content-type": "text/plain" }); res.end(`${req.method} ${req.headers["content-type"] ?? "-"} ${c}`); }); }
        if (req.url === "/bomba") { res.writeHead(200, { "content-type": "text/html", "content-encoding": "gzip" }); return void res.end(gzipSync(Buffer.alloc(20_000_000, "a"))); }
        res.writeHead(200, { "content-type": "text/html", "content-encoding": "gzip" }); res.end(gzipSync("<title>hola</title>"));
    });
    await new Promise<void>((listo) => servidor.listen(0, "127.0.0.1", listo));
    puerto = (servidor.address() as AddressInfo).port;
});
test.beforeEach(() => { pedidos = []; });
test.afterAll(() => new Promise<void>((listo) => { servidor.closeAllConnections(); servidor.close(() => listo()); }));

test("una IP interna disfrazada de IPv6 no pasa", async () => {
    for (const url of [
        "http://[::ffff:127.0.0.1]/", "http://[::ffff:10.0.0.1]/", "http://[::ffff:a9fe:a9fe]/latest/meta-data/", // IPv4 dentro de IPv6
        "http://[64:ff9b::a00:1]/", "http://[2002:a00:1::]/", // NAT64 y 6to4
        "http://127.0.0.1/", "http://2130706433/", "http://0x7f.1/", "http://198.18.0.1/", "http://localhost/", "http://redis/", "http://algo.internal/", "ftp://1.1.1.1/",
    ]) expect(await destinoPermitido(url), url).toBe(false);
});

test("pedirTexto no llega a conectarse con una dirección interna", async () => {
    for (const host of ["127.0.0.1", "[::ffff:127.0.0.1]", "localhost"]) {
        await expect(pedirTexto(`http://${host}:${puerto}/`, { comprobarDestino: true, plazo: 2000 })).rejects.toThrow();
    }
    expect(pedidos).toEqual([]);
});

test("un nombre que resuelve a la red interna se rechaza antes de conectar, aunque traiga también una dirección pública", async () => {
    const pedir = crearFetchPublico({ resolver: async () => [{ address: "1.1.1.1", family: 4 }, { address: "127.0.0.1", family: 4 }] });
    await expect(pedir(`http://trampa.ejemplo:${puerto}/`, { signal: AbortSignal.timeout(2000) })).rejects.toThrow("IP_NO_PUBLICA");
    expect(pedidos).toEqual([]);
});

test("se conecta a la misma dirección que comprobó: el nombre se resuelve una sola vez", async () => {
    let veces = 0;
    const pedir = crearFetchPublico({
        resolver: async () => [{ address: ++veces === 1 ? "127.0.0.1" : "127.0.0.9", family: 4 }],
        permitida: (ip) => ip === "127.0.0.1",
    });
    const r = await pedir(`http://cambiante.ejemplo:${puerto}/nota`, { signal: AbortSignal.timeout(2000) });
    expect(await r.text()).toBe("<title>hola</title>");
    expect(r.headers.get("content-type")).toBe("text/html");
    expect(veces).toBe(1);
    expect(pedidos).toEqual(["/nota"]);
});

test("no sigue redirecciones por su cuenta y deja de bajar cuando se cancela la lectura", async () => {
    const pedir = crearFetchPublico({ resolver: async () => [{ address: "127.0.0.1", family: 4 }], permitida: () => true });
    const r = await pedir(`http://uno.ejemplo:${puerto}/adentro`, { signal: AbortSignal.timeout(2000) });
    expect(r.status).toBe(302);
    expect(r.headers.get("location")).toBe("http://127.0.0.1/secreto");
    expect(pedidos).toEqual(["/adentro"]);

    const bomba = (await pedir(`http://uno.ejemplo:${puerto}/bomba`, { signal: AbortSignal.timeout(5000) })).body!.getReader();
    const primero = await bomba.read();
    expect(primero.value!.byteLength).toBeLessThan(1_000_000); // llega por partes, no los 20 MB de una vez
    await bomba.cancel();
});

test("con cuerpo el pedido es POST, y sin cuerpo sigue siendo GET", async () => {
    const pedir = crearFetchPublico({ resolver: async () => [{ address: "127.0.0.1", family: 4 }], permitida: () => true }), signal = AbortSignal.timeout(2000);
    expect(await (await pedir(`http://uno.ejemplo:${puerto}/eco`, { signal, cuerpo: '{"hora":20}', headers: { "Content-Type": "application/json" } })).text()).toBe('POST application/json {"hora":20}');
    expect(await (await pedir(`http://uno.ejemplo:${puerto}/eco`, { signal })).text()).toBe("GET - ");
});
