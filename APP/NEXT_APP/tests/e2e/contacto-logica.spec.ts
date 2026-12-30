import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { enLista, type Lista } from "../../src/lib/tools/contacto/billetera";
import { comparaConocidos } from "../../src/lib/tools/contacto/conocidos";
import { queEs } from "../../src/lib/tools/contacto/entrada";
import { leeNumero, type Bloque } from "../../src/lib/tools/contacto/numero";

const HOY = Date.UTC(2026, 11, 30), DESPUES = Date.UTC(2027, 2, 2);
const lee = (t: string, h = HOY) => leeNumero(t, h);

test("cada bloque de la norma se reconoce, escrito como sea", () => {
    const casos: [string, Bloque][] = [["600 123 4567", "600"], ["6001234567", "600"], ["+56 600 123 4567", "600"], ["600 123 456", "600"], ["809 123 456", "809"], ["+56809123456", "809"], ["702 123 4567", "702"], ["800 123 456", "800"], ["700 1234", "700"], ["300 1234", "300"],
        ["606 123 4567", "internet"], ["609 123 4567", "internet"], ["9 1234 5678", "celular"], ["+56 9 1234 5678", "celular"], ["0056912345678", "celular"], ["56912345678", "celular"], ["(+56) 9-1234-5678", "celular"], ["091234 5678", "celular"], ["2 2345 6789", "zona"], ["(32) 212 3456", "zona"], ["44 123 4567", "ip"], ["131", "corto"], ["1455", "corto"]];
    for (const [t, b] of casos) expect(lee(t)?.bloque, t).toBe(b);
});
test("fuera de cada bloque no se inventa: cien números con una cifra de más o de menos", () => {
    let s = 7; const al = () => ((s = (s * 48271) % 2147483647) / 2147483647), cifras = (n: number) => Array.from({ length: n }, () => Math.floor(al() * 10)).join("");
    for (let i = 0; i < 25; i++) {
        for (const [p, n] of [["809", 7], ["800", 7], ["702", 8], ["600", 8]] as const) expect(["809", "800", "702", "600"], p + n).not.toContain(lee(p + cifras(n))?.bloque);
    }
});
test("el 702 cambia el día que empieza a regir, no antes", () => {
    expect(lee("702 123 4567", DESPUES - 1)?.titulo).toContain("desde el 2 de marzo de 2027");
    expect(lee("702 123 4567", DESPUES)?.titulo).toBe("Un organismo del Estado");
});
test("los de afuera dicen su país, y uno que no existe lo dice", () => {
    for (const [t, p] of [["+51 987 654 321", "PE"], ["+54 9 11 1234 5678", "AR"], ["0034 612 345 678", "ES"], ["+7 912 345 67 89", "RU"], ["+972 50 123 4567", "IL"]] as const) expect(lee(t)?.pais, t).toBe(p);
    expect(lee("+1 305 123 4567")?.titulo).toContain("Estados Unidos"); expect(lee("+999 1234567")?.titulo).toContain("no existe");
});
test("lo que no es un teléfono no se contesta, y lo que está incompleto dice qué falta", () => {
    for (const t of ["", "hola", "a@b.cl", "12", "0x0330070FD38Ec3bB94F58FA55D40368271E9e54A", "192.168.1.1:80"]) expect(lee(t), t).toBeNull();
    expect(lee("1234 5678")?.detalle).toContain("Le falta una cifra"); expect(lee("+56 9 1234 567")?.detalle).toContain("este tiene 8");
});

test("distingue un teléfono, un correo, un sitio y una billetera", () => {
    const de = (t: string) => { const q = queEs(t, HOY); return q.t === "correo" ? `correo ${q.dominio}` : q.t === "sitio" ? `sitio ${q.dominio}` : q.t === "billetera" ? `billetera ${q.red}` : q.t; };
    for (const [t, q] of [["+56 9 1234 5678", "numero"], ["ventas@tienda.cl", "correo tienda.cl"], ["Banco <avisos@mail.banco-x.com>", "correo mail.banco-x.com"], ["mailto:a@b.cl", "correo b.cl"], ["https://www.tienda.cl/oferta?id=3#a", "sitio tienda.cl"], ["bancoestado.cl.verifica.com/login", "sitio verifica.com"], ["https://bancoestado.cl@malo.com/", "sitio malo.com"], ["ñandú.cl", "sitio xn--and-6ma2c.cl"],
        ["bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq", "billetera Bitcoin"], ["1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa", "billetera Bitcoin"], ["0x0330070FD38Ec3bB94F58FA55D40368271E9e54A", "billetera Ethereum u otra compatible"], ["hola", "nada"], ["hola mundo.cl", "nada"], ["", "nada"], ["a@b", "nada"], ["192.168.1.1", "nada"]] as const) expect(de(t), t).toBe(q);
});
test("un sitio que lleva el nombre de otro se dice, y uno cualquiera no", () => {
    const c = (h: string) => { const p = comparaConocidos(h); return p ? `${p.t} ${p.de}` : null; };
    for (const [h, q] of [["bancoestado.cl", "es bancoestado.cl"], ["www.bancoestado.cl", "es bancoestado.cl"], ["bancoestado-verifica.com", "lleva bancoestado.cl"], ["bancoestado.cl.verifica.com", "lleva bancoestado.cl"], ["bancofalabella-cl.com", "lleva bancofalabella.cl"], ["sii-devolucion.com", "lleva sii.cl"], ["banc0estado.cl", "casi bancoestado.cl"], ["bancoestad.cl", "casi bancoestado.cl"], ["paypa1.com", "casi paypal.com"], ["tramites.gob.cl", "es gob.cl"]] as const) expect(c(h), h).toBe(q);
    for (const h of ["devnico.cl", "panaderialaestrella.cl", "miraflores.cl", "consiista.cl", "floresdyd.cl", "liderazgo.cl", "manzanas-apple.cl", "uchile.cl", "wikipedia.org", "cooperativa.cl", "latercera.com", "emol.com", "biobiochile.cl"]) expect(c(h), h).toBeNull();
});
test("las billeteras de la lista se encuentran todas, y una con una letra cambiada no", () => {
    const l = JSON.parse(readFileSync("public/datos/billeteras-ofac.json", "utf8")) as Lista; expect(l.dirs.length).toBeGreaterThan(1000); expect(l.fecha).toMatch(/^2026-/);
    const sin = l.dirs.filter((d) => queEs(d).t !== "billetera"); expect(sin, "direcciones que no se reconocen").toEqual([]);
    for (const d of l.dirs) expect(enLista(d, l)).toBe(true);
    const eth = l.dirs.find((d) => d.startsWith("0x"))!; expect(enLista(eth.toUpperCase().replace("0X", "0x"), l)).toBe(true);
    for (const d of l.dirs.slice(0, 200)) expect(enLista(d.slice(0, -1) + (d.endsWith("2") ? "3" : "2"), l), d).toBe(false);
});
