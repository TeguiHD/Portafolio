import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { medidos, type Edicion } from "../../src/lib/indice/calculos";
import { descripcionFicha, seIndexa, tituloFicha } from "../../src/lib/indice/buscadores";
import { MONTOS_BOLETA, MONTOS_SUELDO, tablaHonorarios, tablaSueldo } from "../../src/lib/chile/tablas";
import { PARAMETROS_SUELDO, REFERENCIA_INDICADORES } from "../../src/lib/chile/parametros";
import { liquidoDesdeBruto } from "../../src/lib/chile/honorarios";
import { filasDmarc, resumenDmarc } from "../../src/lib/indice/dmarc";
import { protege, type MedicionCorreo } from "../../src/lib/indice/seguimiento";
import { conMarca, queQuepa } from "../../src/lib/seo/compartir";
import { grupoOrigen, origenExterno } from "../../src/lib/origen-visita";

const EDICION = JSON.parse(readFileSync("src/data/indice/2026-12.json", "utf8")) as Edicion;

/** Lo que leen los buscadores: títulos que caben, páginas con algo que decir y cifras a la vista. */
test.describe("Fichas del índice", () => {
    test("el título parte por la institución y casi siempre cabe entero", () => {
        const titulos = EDICION.sitios.map((s) => tituloFicha(s.nombre, Boolean(s.url)));
        EDICION.sitios.forEach((s, i) => expect(titulos[i]!.startsWith(s.nombre)).toBe(true));
        expect(new Set(titulos).size).toBe(titulos.length);
        // Los que pasan de 60 son instituciones cuyo solo nombre ya es largo.
        for (const [i, t] of titulos.entries()) if (t.length > 60) expect(EDICION.sitios[i]!.nombre.length, t).toBeGreaterThan(43);
        expect(titulos.filter((t) => t.length > 60).length / titulos.length).toBeLessThan(0.2);
    });
    test("la descripción trae la nota y cabe", () => {
        for (const s of medidos(EDICION.sitios)) {
            const d = descripcionFicha(s, 71, "diciembre de 2026");
            expect(d).toContain("71 de 100");
            expect(d.length, d).toBeLessThanOrEqual(165);
        }
    });
    test("solo se ofrecen a los buscadores las fichas con nota", () => {
        const sin = EDICION.sitios.filter((s) => !seIndexa(s));
        expect(sin.length).toBeGreaterThan(0);
        expect(sin.every((s) => s.estado !== "medido")).toBe(true);
        expect(medidos(EDICION.sitios).every(seIndexa)).toBe(true);
    });
});

test("una descripción larga se corta en una oración entera, nunca a la mitad", () => {
    expect(queQuepa("Corta y clara.")).toBe("Corta y clara.");
    const larga = "Una silueta, seis intentos: ¿qué comuna de Chile es? Cada respuesta te dice cuántos kilómetros faltan y hacia dónde mirar. Una nueva cada día y las que quieras para practicar. Gratis, sin cuenta ni instalar nada.";
    const r = queQuepa(larga);
    expect(r.length).toBeLessThanOrEqual(160);
    expect(larga.startsWith(r)).toBe(true);
    expect(r).toMatch(/[.?!]$/);
    // Si la primera oración ya es larga, va entera: Google la corta, pero nadie lee una frase a medias escrita por el sitio.
    const una = `${"palabra ".repeat(30)}fin.`;
    expect(queQuepa(una)).toBe(una);
    expect(queQuepa("Cuesta $1.000 en total. Y nada más.", 25)).toBe("Cuesta $1.000 en total.");
});

test.describe("Tablas de las calculadoras", () => {
    test("la boleta de $1.000.000 deja $847.500 en 2026 y $840.000 en 2027", () => {
        const t = tablaHonorarios();
        expect(t.anios).toEqual([2026, 2027]);
        expect(t.filas.map((f) => f.bruto)).toEqual([...MONTOS_BOLETA]);
        expect(t.filas.find((f) => f.bruto === 1_000_000)!.liquidos).toEqual([847_500, 840_000]);
        for (const f of t.filas) expect(f.liquidos[1]).toBe(liquidoDesdeBruto(f.bruto, 0.16).liquido);
    });
    test("el sueldo líquido baja con la comisión de la AFP y nunca supera al bruto", () => {
        const t = tablaSueldo({ ...PARAMETROS_SUELDO, uf: REFERENCIA_INDICADORES.uf.valor, utm: REFERENCIA_INDICADORES.utm.valor });
        expect(t.barata.nombre).toBe("Uno");
        expect(t.cara.nombre).toBe("Provida");
        expect(t.filas.map((f) => f.bruto)).toEqual([...MONTOS_SUELDO]);
        for (const f of t.filas) { expect(f.barata).toBeGreaterThan(f.cara); expect(f.barata).toBeLessThan(f.bruto); }
        // $1.000.000 en Uno: 10,46 % de AFP, 7 % de salud y 0,6 % de cesantía; con esa base todavía no se paga impuesto.
        expect(t.filas.find((f) => f.bruto === 1_000_000)!.barata).toBe(819_400);
    });
});

test("el panel separa buscadores, IA, redes y otros sitios", () => {
    expect(grupoOrigen("https://www.google.com")).toBe("Buscadores");
    expect(grupoOrigen("https://gemini.google.com")).toBe("IA");
    for (const h of ["chatgpt.com", "www.perplexity.ai", "claude.ai", "copilot.microsoft.com"]) expect(grupoOrigen(`https://${h}`)).toBe("IA");
    for (const h of ["www.bing.com", "duckduckgo.com"]) expect(grupoOrigen(`https://${h}`)).toBe("Buscadores");
    for (const h of ["www.linkedin.com", "t.co", "l.instagram.com", "www.reddit.com"]) expect(grupoOrigen(`https://${h}`)).toBe("Redes");
    expect(grupoOrigen("https://github.com")).toBe("Otros sitios");
    expect(grupoOrigen("https://naceti.cl")).toBe("Otros sitios");
    expect(grupoOrigen(null)).toBe("Entrada directa");
});

test("el sitio no se cuenta a sí mismo como origen, tampoco detrás del proxy", () => {
    const propios = ["0.0.0.0:3000", null, "https://devnico.cl"];
    expect(origenExterno("https://devnico.cl/juegos", propios)).toBeUndefined();
    expect(origenExterno("https://www.devnico.cl/", propios)).toBeUndefined();
    expect(origenExterno("https://www.google.com/search?q=rut", propios)).toBe("https://www.google.com");
    expect(origenExterno("https://github.com/TeguiHD", ["devnico.cl"])).toBe("https://github.com");
    for (const v of ["android-app://com.google", "no es una dirección", "", 4, null]) expect(origenExterno(v, propios)).toBeUndefined();
});

test("la lista de DMARC trae todas las municipalidades con dominio propio, primero las que protegen", () => {
    const correo = JSON.parse(readFileSync("src/data/indice/correo-2026-12-27.json", "utf8")) as MedicionCorreo;
    const con = medidos(EDICION.sitios).filter((s) => s.categoria === "municipalidad" && s.dim?.correo);
    const filas = filasDmarc(EDICION.sitios)(correo).filter((f) => f.sitio.categoria === "municipalidad"), r = resumenDmarc(filas);
    expect(filas.length).toBe(con.length);
    expect(r.rechazan + r.apartan + r.avisan + r.sin).toBe(r.total);
    expect(r.protegen).toBe(r.rechazan + r.apartan);
    // Ninguna que protege queda debajo de una que no.
    const orden = filas.map((f) => protege(f.politica));
    expect(orden.lastIndexOf(true)).toBe(r.protegen - 1);
    const muni = filas.find((f) => f.sitio.slug === "municipalidad-de-el-tabo")!;
    expect(muni.dominio).toBe("eltabo.cl");
    expect(correo.dominios.find(([d]) => d === "eltabo.cl")![2]).toBe(muni.politica);
});

test("el nombre del sitio va en el título solo si cabe", () => {
    expect(conMarca("Decisiones")).toBe("Decisiones | devnico.cl");
    const largo = "Preguntarle a un PDF y ver la frase que lo dice, sin subirlo";
    expect(conMarca(largo)).toBe(largo);
});
