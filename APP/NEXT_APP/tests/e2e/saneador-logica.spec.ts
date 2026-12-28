import { expect, test } from "@playwright/test";
import { JSDOM } from "jsdom";
import { sanitizeQuotationHtml } from "../../src/lib/quotation-sanitizer";
import { PROPUESTA_HTML_TEMPLATE } from "../../src/modules/quotations/templates/propuesta-html";

/** El HTML de una cotización lo abre un cliente en su navegador: nada de lo que se pegue ahí puede ejecutar código ni pedir datos. */
const ATAQUES: Record<string, string> = {
    "guion suelto": `<script>alert(1)</script>`,
    "guion sin cerrar": `<script src="https://malo.example/x.js">`,
    "svg pegado a su evento": `<svg/onload=alert(1)>`,
    "imagen que falla": `<img src=x onerror=alert(1)>`,
    "evento con salto de línea": "<img src=x\nonerror\n=\nalert(1)>",
    "enlace sin comillas": `<a href=javascript:alert(1)>ver</a>`,
    "enlace con tabulación escondida": `<a href="jav&#x09;ascript:alert(1)">ver</a>`,
    "página dentro de un enlace": `<a href="data:text/html;base64,PHNjcmlwdD4=">ver</a>`,
    "marco con documento propio": `<iframe srcdoc="<script>alert(1)</script>"></iframe>`,
    "formulario que pide la clave": `<form action="https://malo.example"><input name="clave"><button>Entrar</button></form>`,
    "recarga hacia otro sitio": `<meta http-equiv="refresh" content="0;url=https://malo.example">`,
    "base que cambia los enlaces": `<base href="https://malo.example/">`,
    "título que se cierra antes": `<title><img title="</title><img src=x onerror=alert(1)>"></title>`,
    "tabla con estilo dentro de mathml": `<math><mtext><table><mglyph><style><!--</style><img title="--&gt;&lt;img src=x onerror=alert(1)&gt;">`,
    "enlace dentro de un svg": `<svg><a xlink:href="javascript:alert(1)"><text>ver</text></a></svg>`,
};

const peligros = (html: string): string[] => {
    const { document } = new JSDOM(html).window, malos: string[] = [];
    for (const e of document.querySelectorAll("*")) {
        if (/^(script|iframe|object|embed|form|input|button|select|textarea|base|frame)$/i.test(e.tagName)) malos.push(e.tagName);
        for (const a of e.attributes) {
            if (/^on/i.test(a.name) || /^(srcdoc|http-equiv)$/i.test(a.name)) malos.push(a.name);
            // Los navegadores se saltan los espacios y las tabulaciones dentro del esquema.
            if (/^(href|src|xlink:href|action)$/i.test(a.name) && /^(javascript|vbscript|data:text)/i.test(a.value.replace(/[\s\p{Cc}]/gu, ""))) malos.push(a.value);
        }
    }
    return malos;
};

for (const [nombre, ataque] of Object.entries(ATAQUES)) {
    test(`no pasa: ${nombre}`, () => {
        expect(peligros(sanitizeQuotationHtml(`<!doctype html><html><body><p>Propuesta</p>${ataque}</body></html>`))).toEqual([]);
    });
}

test("la plantilla de propuesta queda entera: estilos, tablas, imágenes y textos", () => {
    const antes = new JSDOM(PROPUESTA_HTML_TEMPLATE).window.document, despues = new JSDOM(sanitizeQuotationHtml(PROPUESTA_HTML_TEMPLATE)).window.document;
    for (const s of ["style", "table", "tr", "img", "section", "h1", "h2", "a[href]", "[class]"]) expect(despues.querySelectorAll(s).length, s).toBe(antes.querySelectorAll(s).length);
    const texto = (d: Document) => (d.body.textContent ?? "").replace(/\s+/g, " ").trim();
    expect(texto(despues)).toBe(texto(antes));
});

test("si el limpiador no parte, no entrega nada a medio limpiar", () => {
    expect(() => sanitizeQuotationHtml(`<p>Otra</p><svg/onload=alert(1)>`, () => { throw new Error("sin memoria"); })).toThrow(/No se pudo limpiar/);
});
