import { expect, test } from "@playwright/test";
import { resaltar } from "../../src/lib/buscar";
import { DECISIONES, EN_PORTADA } from "../../src/lib/decisiones";
import { FALLAS } from "../../src/lib/fallas";
import { CASOS_IA } from "../../src/lib/ia";
import { MOTIVOS } from "../../src/lib/contacto/motivos";
import { RESERVADO } from "./reservado";

const TODO = JSON.stringify(DECISIONES);

const LISTAS = ["lo-que-saque", "no-pasaron"];
test("cada decisión dice qué se comparó, con una elegida y lo que costó, o cuenta lo que quedó fuera", () => {
    expect(new Set(DECISIONES.map((d) => d.id)).size).toBe(DECISIONES.length);
    for (const d of DECISIONES) {
        expect(d.opciones.length, d.id).toBeGreaterThan(1);
        expect(d.ver.length, d.id).toBeGreaterThan(0);
        if (LISTAS.includes(d.id)) continue;
        expect(d.opciones.filter((o) => o.elegida), d.id).toHaveLength(1);
        expect(d.costo && d.cambiaria, d.id).toBeTruthy();
    }
    expect(EN_PORTADA.every(Boolean)).toBe(true);
});
test("las cifras que salen de otra parte del sitio coinciden con ella", () => {
    const peso = (slug: string) => CASOS_IA.find((c) => c.slug === slug)!.pesoMB, pesos = CASOS_IA.map((c) => c.pesoMB);
    expect([peso("letra-chica"), peso("encuentra")]).toEqual([Math.min(...pesos), Math.max(...pesos)]);
    expect(TODO).toContain(`${peso("letra-chica")} MB en Letra chica, ${peso("encuentra")} en Encuentra`);
    const examen = DECISIONES.find((d) => d.id === "examen-a-ciegas")!.franja!.tramos.map((t) => t.valor);
    expect(examen.reduce((a, b) => a + b)).toBe(74);
    expect(JSON.stringify(CASOS_IA.find((c) => c.slug === "letra-chica"))).toContain(`74 cláusulas malas en 24 contratos de prueba marcó ${examen[0]}, a ${examen[1]} les puso la ley al lado y dejó pasar ${examen[2]}`);
    expect(FALLAS.find((f) => f.id === "programas-viejos")!.duro.es).toBe("Duró 23 minutos");
});
test("se lee rápido: la respuesta en una línea y cada detalle en dos frases", () => {
    const largo = (t = "") => t.split(/\s+/).length;
    for (const d of DECISIONES) { expect(largo(d.respuesta), d.id).toBeLessThanOrEqual(20); for (const t of [d.contexto, d.costo, d.cambiaria, ...d.opciones.map((o) => o.que)]) expect(largo(t), `${d.id}: ${t}`).toBeLessThanOrEqual(30); }
    for (const f of FALLAS) for (const t of [f.paso, f.causa, f.cambio, f.vigila.que]) expect(largo(t.es), `${f.id}: ${t.es}`).toBeLessThanOrEqual(30);
});
test("no mencionan nada de la lista reservada", () => { test.skip(!RESERVADO); expect(TODO).not.toMatch(RESERVADO!); });

test("el buscador marca lo que calza, con tildes, y no por dentro de una palabra con una o dos letras", () => {
    const marcado = (t: string, q: string) => resaltar(t, q).filter((x) => x.si).map((x) => x.t);
    expect(marcado("Calculadora de sueldo líquido", "liquido sueldo")).toEqual(["sueldo", "líquido"]);
    expect(marcado("Generador de QR", "qr")).toEqual(["QR"]);
    expect(marcado("Pool", "oo")).toEqual([]);
    expect(resaltar("Ajedrez", "zzz")).toEqual([{ t: "Ajedrez", si: false }]);
    expect(resaltar("Índice «web»", "indice").map((x) => x.t).join("")).toBe("Índice «web»");
});
test("los motivos de contacto traen qué contar y ninguno promete plazos ni precios", () => {
    expect(new Set(MOTIVOS.map((m) => m.id)).size).toBe(MOTIVOS.length);
    expect(JSON.stringify(MOTIVOS)).not.toMatch(/\$|\bdías?\b(?! de correos)|gratis|horas/i);
});
