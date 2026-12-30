import http, { type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { brotliCompressSync, deflateSync, gzipSync } from "node:zlib";
import { expect, test } from "@playwright/test";
import { crearLookup, nombrePublico } from "../../src/lib/red-publica";
import { cargarServidor } from "./servidor-de-prueba";

/** «Revisa tu sitio» atiende tres revisiones a la vez: un sitio que corta la conexión a la mitad no puede quedarse con un lugar. */
const PAGINA = `<!doctype html><html lang="es"><head><title>Prueba</title></head><body>${Array.from({ length: 6000 }, (_, i) => ((i * 7919) % 99991).toString(36)).join(" ")}</body></html>`;
const CUERPOS: Record<string, Buffer> = { gzip: gzipSync(PAGINA), br: brotliCompressSync(PAGINA), deflate: deflateSync(PAGINA), plano: Buffer.from(PAGINA) };
let servidor: Server, revisar: (sitio: string) => Promise<{ estado: number; puntaje?: number }>;

test.beforeAll(async () => {
    // El nombre pedido dice qué hace el sitio: «corta-gzip.cl» manda la mitad de una página comprimida y cuelga.
    servidor = http.createServer((q, r) => {
        const [que, cod = "plano"] = q.headers.host!.split(".")[0]!.split("-"), c = CUERPOS[cod]!, cab = { "content-type": "text/html", ...(cod === "plano" ? {} : { "content-encoding": cod }) };
        if (que === "corta") { r.writeHead(200, { ...cab, "content-length": c.length }); r.write(c.subarray(0, c.length >> 1)); setTimeout(() => r.socket?.end(), 40); }
        else if (que === "trozos") { r.writeHead(200, cab); r.write(c.subarray(0, c.length >> 1)); setTimeout(() => r.socket?.destroy(), 40); }
        else { r.writeHead(200, cab); r.end(c); }
    });
    await new Promise<void>((listo) => servidor.listen(0, "127.0.0.1", listo));
    const port = (servidor.address() as AddressInfo).port;
    const { POST } = await cargarServidor<{ POST(q: Request): Promise<Response> }>("src/app/api/indice/revisar/route.ts", {
        "@/lib/red-publica": { nombrePublico, ipPropia: async () => null, crearLookup: () => crearLookup(async () => [{ address: "127.0.0.1", family: 4 }], () => true) },
        "node:http": { ...http, request: (u: URL, o: http.RequestOptions, f: (r: http.IncomingMessage) => void) => http.request(u, { ...o, port }, f) },
    });
    let n = 0;
    revisar = async (sitio) => {
        const r = await POST(new Request("http://sitio/api/indice/revisar", { method: "POST", headers: { "cf-connecting-ip": `198.51.100.${++n}` }, body: JSON.stringify({ url: `http://${sitio}/` }) }));
        return { estado: r.status, puntaje: ((await r.json()) as { puntaje?: number }).puntaje };
    };
});
test.afterAll(() => new Promise<void>((listo) => { servidor.closeAllConnections(); servidor.close(() => listo()); }));

const conPlazo = <T,>(p: Promise<T>, ms = 4000) => Promise.race([p, new Promise<"sin respuesta">((listo) => setTimeout(() => listo("sin respuesta"), ms))]);

test("tres respuestas comprimidas y cortadas a la mitad terminan, y la siguiente persona puede revisar su sitio", async () => {
    for (const como of ["corta", "trozos"]) {
        const cortadas = await Promise.all(["gzip", "br", "deflate"].map((c) => conPlazo(revisar(`${como}-${c}.cl`))));
        expect(cortadas, como).not.toContain("sin respuesta");
        expect(await conPlazo(revisar(`sano${como}.cl`))).toMatchObject({ estado: 200 });
    }
});

test("una página entera se lee igual comprimida o no", async () => {
    const plano = await conPlazo(revisar("bien-plano.cl")); expect(plano).toMatchObject({ estado: 200 });
    for (const c of ["gzip", "br", "deflate"]) expect(await conPlazo(revisar(`bien-${c}.cl`)), c).toEqual(plano);
});
