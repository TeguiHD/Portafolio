import { expect, test } from "@playwright/test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { casos } from "../../src/modules/landing/portada/datos/casos";

const enPublico = (ruta: string) => existsSync(join(process.cwd(), "public", ruta));

test("cada pantalla de un proyecto existe en todos los tamaños que la página pide", () => {
    for (const c of casos) {
        expect(enPublico(c.image), c.image).toBe(true); expect(c.vistas.length, c.corto).toBeGreaterThan(0);
        for (const v of c.vistas) for (const [ruta, anchos] of [[v.escritorio, [800, 1440]], [v.celular, [200, 400]]] as const)
            for (const r of [ruta, ...anchos.map((w) => ruta.replace(/\.jpg$/, `-${w}.webp`))]) expect(enPublico(r), r).toBe(true);
    }
});

test("lo recreado se dice: en la descripción que se lee bajo la imagen y en su texto alternativo", () => {
    const recreados = casos.filter((c) => c.recreado);
    expect(recreados.map((c) => c.id)).toEqual(["otec"]);
    for (const c of recreados) { expect(c.description).toMatch(/recrean con datos inventados/); expect(c.imageAlt).toMatch(/^Recreación/); }
});

test("un proyecto con enlace externo muestra capturas reales, y NACETI no promete publicaciones que todavía no tiene", () => {
    for (const c of casos.filter((x) => x.external)) { expect(c.recreado, c.corto).toBe(false); expect(c.href).toBe(`https://${c.direccion}`); }
    const n = casos.find((c) => c.id === "naceti")!;
    expect(n.description).toMatch(/panel propio para publicar/); expect(n.description).not.toMatch(/^Publica|que publica/);
    // Lo que distingue al proyecto es el asistente de redacción, no su formulario de contacto. La IA propone: no se dice que escriba sola.
    expect(n.description).toMatch(/asistente de IA/); expect(n.description).toMatch(/quien escribe decide/); expect(n.vistas.map((v) => v.nombre)).toEqual(["Para organizaciones", "Portada"]);
});
