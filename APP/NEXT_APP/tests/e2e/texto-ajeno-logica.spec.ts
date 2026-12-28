import { expect, test } from "@playwright/test";
import { correoValido } from "../../src/lib/correo-valido";
import { cuerpoCorto } from "../../src/lib/cuerpo-corto";
import { htmlATexto } from "../../src/lib/empleos/oferta";
import { sinDatosPersonales } from "../../src/lib/plan/anonimo";
import { parrafosDe } from "../../src/modules/pulse/lib/nota-texto";

/**
 * El sitio atiende a todos con un solo proceso: una expresión regular que vuelve atrás lo deja sin responder mientras dura
 * (ReDoS, CWE-1333). Aquí, toda función que lee texto de afuera recibe el peor caso que se le conoce y tiene que ser rápida.
 */
const PEORES: [string, () => unknown][] = [
    ["un correo lleno de puntos", () => correoValido(`a@${".".repeat(100_000)}@`)],
    ["un correo sin arroba", () => correoValido("a".repeat(100_000))],
    ["una página con una etiqueta llena de guiones", () => parrafosDe(`<${"a-".repeat(40_000)}`)],
    ["una página con etiquetas sin cerrar", () => parrafosDe("<a-a ".repeat(40_000))],
    ["un aviso de trabajo con miles de saltos", () => htmlATexto(`${"\n".repeat(80_000)}x•`)],
    ["un aviso con viñetas y saltos", () => htmlATexto("\n•\n\n".repeat(40_000))],
    ["un CV sin espacios", () => sinDatosPersonales("a".repeat(30_000))],
    ["un CV con una arroba y puntos", () => sinDatosPersonales(`a@${"a.".repeat(15_000)}`)],
];
for (const [nombre, correr] of PEORES) test(`no se traba con ${nombre}`, () => {
    const desde = performance.now(); correr();
    expect(performance.now() - desde).toBeLessThan(150);
});

test("los correos de verdad pasan y los rotos no", () => {
    for (const bueno of ["ana@ejemplo.cl", "a.b+c@sub.ejemplo.com", "ñandu@correo.example", "x_1@a-b.co"]) expect(correoValido(bueno), bueno).toBe(true);
    for (const malo of ["", "ana", "ana@", "@ejemplo.cl", "ana@ejemplo", "ana@@ejemplo.cl", "ana @ejemplo.cl", "ana@ejemplo..cl", "ana@ejemplo.cl.", "ana@.cl", `${"a".repeat(250)}@b.cl`]) expect(correoValido(malo), malo).toBe(false);
});

test("lo que se lee bien se sigue leyendo igual", () => {
    expect(htmlATexto("<p>Funciones</p><ul><li>Una</li><li>Dos</li></ul><p>Fin</p>")).toBe("Funciones\n• Una\n• Dos\n\nFin");
    const largo = "Este párrafo tiene el largo suficiente para contar como parte del artículo de prueba.";
    expect(parrafosDe(`<article><h1>T</h1><p class="a">${largo}</p><p>${largo} <a href="/x">Con enlace</a>.</p></article>`)).toEqual([largo, `${largo} Con enlace.`]);
    expect(sinDatosPersonales("Experiencia en ventas\nEscribe a ana.perez@ejemplo.cl o (luis@ejemplo.com), gracias").includes("@")).toBe(false);
});

test("el cuerpo de un pedido se deja de leer apenas se pasa del tope", async () => {
    const pedido = (cuerpo: BodyInit) => new Request("http://localhost/x", { method: "POST", body: cuerpo, duplex: "half" } as RequestInit);
    expect(await cuerpoCorto(pedido(JSON.stringify({ a: "ñ" })), 100)).toEqual({ a: "ñ" });
    for (const malo of ["", "[1]", "7", "null", "{roto"]) expect(await cuerpoCorto(pedido(malo), 100), malo).toBeNull();
    expect(await cuerpoCorto(pedido(JSON.stringify({ a: "x".repeat(200) })), 100)).toBeNull();
    // Por partes no hay `content-length` que avise: lo que cuenta son los bytes que van llegando.
    let entregadas = 0;
    const sinFin = new ReadableStream({ pull: (c) => { entregadas++; c.enqueue(new TextEncoder().encode("x".repeat(50))); } });
    expect(await cuerpoCorto(pedido(sinFin), 100)).toBeNull();
    expect(entregadas).toBeLessThan(6);
});
