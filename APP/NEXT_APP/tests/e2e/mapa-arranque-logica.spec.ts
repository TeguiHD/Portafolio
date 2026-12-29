import { expect, test } from "@playwright/test";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { perezoso, Tanda } from "../../src/modules/mapa/pagina/arranque";

/** Lo que evita trabajo al abrir /mapa: el fondo se pinta una vez por tanda y los formatos se arman cuando se usan. */
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

test("cuatro pedazos del relieve son un solo aviso, y si uno demora no se esconde lo que ya llegó", async () => {
    let avisos = 0; const t = new Tanda(() => { avisos++; }, 40);
    for (let i = 0; i < 4; i++) t.sale();
    t.llega(); t.llega(); t.llega(); expect(avisos, "faltaba uno").toBe(0); t.llega(); expect(avisos).toBe(1); await espera(70); expect(avisos, "el plazo se apaga al terminar").toBe(1);
    t.sale(); t.sale(); t.llega(); expect(avisos).toBe(1); await espera(70); expect(avisos, "se cumplió el plazo").toBe(2); t.llega(); expect(avisos, "y al llegar la última, otra vez").toBe(3);
});
test("un formato se arma una sola vez y recién al usarlo", () => {
    let veces = 0; const f = perezoso(() => { veces++; return { n: 1 }; }); expect(veces).toBe(0); expect(f()).toBe(f()); expect(veces).toBe(1);
});
test("el fondo avisa por tandas y nada del mapa arma formatos al cargar", () => {
    expect(readFileSync("src/modules/mapa/pagina/terreno.ts", "utf8")).toContain("new Tanda(avisa)");
    const de = (c: string): string[] => (existsSync(c) ? readdirSync(c, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? de(join(c, f.name)) : /\.tsx?$/.test(f.name) ? [join(c, f.name)] : [])) : []);
    const malos = de("src/modules/mapa/pagina").flatMap((f) => readFileSync(f, "utf8").split("\n").flatMap((l, i) => (/^(export )?const .*= new Intl\./.test(l) ? [`${f}:${i + 1}`] : [])));
    expect(malos).toEqual([]);
});
