import { expect, test } from "@playwright/test";
import { armarAviso, avisarContacto } from "../../src/lib/contacto/aviso";
// El Worker de Cloudflare que envía el aviso (infra/aviso-contacto): su armado del correo se prueba aquí mismo.
import { armarCorreo } from "../../../../infra/aviso-contacto/mime.mjs";

/** Cada mensaje del formulario llega también como correo al dueño, con «Responder» apuntando a quien escribió. */
test.describe("aviso de contacto: el texto", () => {
    test("asunto con el nombre, cuerpo con correo, origen, mensaje y el panel; responder va a quien escribió", () => {
        const a = armarAviso({ nombre: "Carola Pérez", correo: "carola@ejemplo.cl", mensaje: "Hola, quiero una tienda.\nCon envíos a regiones.", origen: "ia" });
        expect(a.asunto).toBe("Carola Pérez te escribió desde nicoholas.dev");
        expect(a.responderA).toBe("carola@ejemplo.cl");
        expect(a.texto).toContain("Hola, quiero una tienda.\nCon envíos a regiones.");
        expect(a.texto).toContain("carola@ejemplo.cl");
        expect(a.texto).toContain("Me lo recomendó una IA");
        expect(a.texto).toContain("https://nicoholas.dev/admin/contact");
    });
    test("sin nombre usa el correo; un nombre con saltos de línea no rompe el asunto", () => {
        expect(armarAviso({ nombre: null, correo: "x@y.cl", mensaje: "mensaje de prueba", origen: null }).asunto).toBe("x@y.cl te escribió desde nicoholas.dev");
        const a = armarAviso({ nombre: "Ana\r\nBcc: otro@malo.cl", correo: "a@b.cl", mensaje: "mensaje de prueba", origen: null });
        expect(a.asunto).not.toMatch(/[\r\n]/);
        expect(a.asunto).toBe("Ana Bcc: otro@malo.cl te escribió desde nicoholas.dev");
    });
    test("un nombre larguísimo se corta para que el asunto quepa", () => {
        expect(armarAviso({ nombre: "a".repeat(100), correo: "x@y.cl", mensaje: "mensaje de prueba", origen: null }).asunto.length).toBeLessThanOrEqual(110);
    });
});

test.describe("aviso de contacto: el envío", () => {
    const datos = { nombre: "Ana", correo: "ana@ejemplo.cl", mensaje: "mensaje de prueba", origen: null };

    test("sin dirección o sin clave no envía nada", async () => {
        let llamadas = 0;
        const f = (async () => { llamadas++; return new Response(null, { status: 204 }); }) as typeof fetch;
        expect(await avisarContacto(datos, { url: "", token: "t", fetcher: f })).toBe(false);
        expect(await avisarContacto(datos, { url: "https://w.example", token: "", fetcher: f })).toBe(false);
        expect(llamadas).toBe(0);
    });
    test("manda POST con la clave y el aviso armado; 204 es éxito", async () => {
        let visto: { url: string; init: RequestInit } | null = null;
        const f = (async (url: string, init: RequestInit) => { visto = { url, init }; return new Response(null, { status: 204 }); }) as unknown as typeof fetch;
        expect(await avisarContacto(datos, { url: "https://w.example", token: "secreto", fetcher: f })).toBe(true);
        expect(visto!.url).toBe("https://w.example");
        expect(visto!.init.method).toBe("POST");
        expect(new Headers(visto!.init.headers).get("authorization")).toBe("Bearer secreto");
        expect(JSON.parse(String(visto!.init.body))).toEqual(armarAviso(datos));
    });
    test("una falla del Worker, de la red o la demora nunca lanza: devuelve false", async () => {
        const mal = (async () => new Response("x", { status: 500 })) as typeof fetch;
        const roto = (async () => { throw new TypeError("fetch failed"); }) as typeof fetch;
        const lento = ((_u: string, init: RequestInit) => new Promise<Response>((_, no) => init.signal!.addEventListener("abort", () => no(new DOMException("abortado", "AbortError"))))) as unknown as typeof fetch;
        expect(await avisarContacto(datos, { url: "https://w.example", token: "t", fetcher: mal })).toBe(false);
        expect(await avisarContacto(datos, { url: "https://w.example", token: "t", fetcher: roto })).toBe(false);
        expect(await avisarContacto(datos, { url: "https://w.example", token: "t", fetcher: lento, tiempo: 50 })).toBe(false);
    });
});

test.describe("aviso de contacto: el correo que arma el Worker", () => {
    const base = { de: "avisos@nicoholas.dev", para: "duenio@gmail.com", id: "abc@nicoholas.dev", fecha: new Date("2026-11-29T12:00:00Z") };
    const decodificar = (asunto: string) => asunto.split(/\r\n /).map((p) => Buffer.from(p.replace(/^=\?UTF-8\?B\?|\?=$/g, ""), "base64").toString("utf8")).join("");

    test("cabeceras, asunto y cuerpo en UTF-8 que vuelven intactos", () => {
        const asunto = "Ñandú Pérez 🌵 te escribió desde nicoholas.dev con un asunto bastante largo para partirlo";
        const texto = "Línea uno con tildes: áéíóú\nLínea dos ☕\n".repeat(20);
        const raw = armarCorreo({ ...base, responderA: "ana@ejemplo.cl", asunto, texto });
        const [cabeza, cuerpo] = raw.split("\r\n\r\n");
        expect(cabeza).toContain("From: Formulario nicoholas.dev <avisos@nicoholas.dev>");
        expect(cabeza).toContain("To: duenio@gmail.com");
        expect(cabeza).toContain("Reply-To: ana@ejemplo.cl");
        expect(cabeza).toContain("Message-ID: <abc@nicoholas.dev>");
        expect(cabeza).toContain("Content-Type: text/plain; charset=utf-8");
        expect(cabeza).toContain("Content-Transfer-Encoding: base64");
        expect(decodificar(cabeza.match(/^Subject: ([\s\S]*?)(?=\r\n\S)/m)![1]!)).toBe(asunto);
        expect(Buffer.from(cuerpo!.replace(/\r\n/g, ""), "base64").toString("utf8")).toBe(texto);
        for (const linea of raw.split("\r\n")) expect(linea.length).toBeLessThanOrEqual(78);
        expect(raw).not.toMatch(/[^\r]\n/);
    });
    test("un Reply-To inválido o con saltos de línea se omite; un asunto con saltos se rechaza", () => {
        expect(armarCorreo({ ...base, responderA: "ana@ejemplo.cl\r\nBcc: x@y.cl", asunto: "a", texto: "b" })).not.toContain("Reply-To");
        expect(armarCorreo({ ...base, responderA: "no es correo", asunto: "a", texto: "b" })).not.toContain("Reply-To");
        expect(() => armarCorreo({ ...base, responderA: "", asunto: "a\r\nBcc: x@y.cl", texto: "b" })).toThrow();
    });
});
