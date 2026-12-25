import { expect, test } from "@playwright/test";
import { alChileno, alNeutro } from "../../src/modules/ia/traduce/glosario";
import { enLineas, grupos, parece, unir } from "../../src/modules/ia/traduce/texto";

/** «Traduce»: el glosario chileno y lo que se hace con las líneas, sin el modelo. */
test.describe("el glosario", () => {
    const casos: [string, string][] = [
        ["Me cobró 10 lucas por la ampolleta.", "Me cobró 10.000 pesos por la bombilla."],
        ["Salió 2,5 lucas.", "Salió 2.500 pesos."],
        ["La guagua duerme.", "El bebé duerme."],
        ["Las guaguas de la sala.", "Los bebés de la sala."],
        ["Los cabros hicieron la cimarra.", "Los muchachos faltaron a clases sin permiso."],
        ["¿Tomamos once en mi casa?", "¿Tomamos el té de la tarde en mi casa?"],
        ["Con la guagua chica y las guaguas enfermas.", "Con el bebé pequeño y los bebés enfermos."],
        ["La micro llena no paró.", "El autobús lleno no paró."],
        ["Se me echó a perder el auto.", "Se me averió el auto."],
        ["Se echó a perder la leche.", "Se echó a perder la leche."],
        ["Me cobraron por el arreglo del calefont.", "Me cobraron por la reparación del calentador de agua."],
        ["Un arreglo de flores para mi mamá.", "Un arreglo de flores para mi mamá."],
    ];
    for (const [de, a] of casos) test(`al neutro: ${de}`, () => expect(alNeutro(de).texto).toBe(a));

    test("lo que se parece pero no es, queda igual", () => {
        for (const t of ["Tomó once pastillas.", "Tomo once vasos de agua.", "Lucas llegó tarde.", "Una micrófono nuevo.", "El guaguante no existe.", ""]) expect(alNeutro(t).texto, t).toBe(t);
    });

    test("cada cambio se cuenta una vez, y el que se apaga no se aplica", () => {
        const r = alNeutro("La guagua y la guagua, con palta.");
        expect(r.cambios.map((c) => c.clave)).toEqual(["la guagua", "palta"]);
        expect(alNeutro("La guagua con palta.", new Set(["palta"])).texto).toBe("El bebé con palta.");
    });

    test("al chileno concuerda el género, y si sigue un adjetivo no se arriesga", () => {
        expect(alChileno("Pon el aguacate y las judías verdes en el coche.").texto).toBe("Pon la palta y los porotos verdes en el auto.");
        expect(alChileno("Dos aguacates maduros.").texto).toBe("Dos aguacates maduros.");
        expect(alChileno("El cochecito del bebé no cabe.").texto).toBe("El coche de guagua no cabe.");
        expect(alChileno("Gasolina cara.").texto).toBe("Bencina cara.");
    });
});

test.describe("las líneas", () => {
    test("unos subtítulos conservan sus números y sus tiempos", () => {
        const srt = "1\r\n00:00:01,000 --> 00:00:03,500\r\nHola a todos.\r\n\r\n2\r\n00:00:04,000 --> 00:00:06,000\r\n- ¿Cómo están?\r\n";
        const l = enLineas(srt);
        expect(l.filter((x) => x.texto).map((x) => x.texto)).toEqual(["Hola a todos.", "¿Cómo están?"]);
        const t: string[] = []; l.forEach((x, i) => { if (x.texto) t[i] = x.texto.toUpperCase(); });
        expect(unir(l, t)).toBe("1\n00:00:01,000 --> 00:00:03,500\nHOLA A TODOS.\n\n2\n00:00:04,000 --> 00:00:06,000\n- ¿CÓMO ESTÁN?\n");
    });
    test("viñetas, listas y sangrías quedan fuera de lo que se traduce", () => {
        expect(enLineas("  - uno\n2) dos\n## Tres\n4,5").map((x) => x.texto)).toEqual(["uno", "dos", "Tres", ""]);
        expect(unir(enLineas("  - uno  "), ["one"])).toBe("  - one  ");
    });
    test("los grupos cubren todo, en orden y sin repetir", () => {
        const t = Array.from({ length: 40 }, (_, i) => "x".repeat(10 + i * 7)), g = grupos(t);
        expect(g.flatMap((x) => Array.from({ length: x.hasta - x.desde }, (_, k) => x.desde + k))).toEqual(t.map((_, i) => i));
        expect(grupos([])).toEqual([]);
    });
    test("reconoce el idioma, y si no alcanza lo deja en duda", () => {
        expect(parece("Hola, le escribo por el arriendo de la casa")).toBe("es");
        expect(parece("Please make sure someone is at the door for you")).toBe("en");
        expect(parece("ok")).toBeNull();
        expect(parece("")).toBeNull();
    });
});
