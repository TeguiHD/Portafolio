import { expect, test } from "@playwright/test";
import { LUGARES, enlacePublicado, marca, nombreLugar, rutaPropia } from "../../src/lib/enlace-publicado";

const SITIO = "https://devnico.cl";
test("la marca queda legible: sin tildes, signos ni espacios, y no termina en guion", () => {
    expect(marca("¿Te delata el ruido de tu teclado?")).toBe("te-delata-el-ruido-de-tu-teclado");
    expect(marca("Ñuñoa & Áéí")).toBe("nunoa-aei"); expect(marca("¿¡!?")).toBe("");
    const larga = marca("palabra ".repeat(20)); expect(larga.length).toBeLessThanOrEqual(40); expect(larga).not.toMatch(/-$/);
});
test("la página se acepta escrita o pegada, y solo si es pública y de este sitio", () => {
    for (const x of ["/juegos", "juegos", "https://devnico.cl/juegos", "https://devnico.cl/juegos/?utm_source=x#a"]) expect(rutaPropia(x, SITIO), x).toBe("/juegos");
    expect(rutaPropia("/", SITIO)).toBe("/"); expect(rutaPropia("https://devnico.cl", SITIO)).toBe("/");
    for (const x of ["", "https://otro.cl/juegos", "/admin", "/admin/analytics", "/api/x", "/cotizacion/abc"]) expect(rutaPropia(x, SITIO), x).toBeNull();
});
test("el enlace lleva dónde se pegó y con qué nombre, y nunca queda sin nombre", () => {
    expect(enlacePublicado(SITIO, "/investigacion/teclado", "linkedin", "Teclado, versión corta")).toBe("https://devnico.cl/investigacion/teclado?utm_source=linkedin&utm_campaign=teclado-version-corta");
    expect(enlacePublicado(SITIO, "/", "whatsapp", "")).toBe("https://devnico.cl/?utm_source=whatsapp&utm_campaign=portada");
    // Lo que se guarda en la base se lee con estas letras: nada de lo que arma se queda fuera.
    for (const l of LUGARES) expect(l.id).toMatch(/^[a-z0-9-]{1,40}$/);
    expect(nombreLugar("whatsapp")).toBe("WhatsApp"); expect(nombreLugar("chatgpt.com")).toBe("ChatGPT"); expect(nombreLugar("boletin")).toBe("boletin");
});
