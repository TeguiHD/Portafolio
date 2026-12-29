import { expect, test } from "@playwright/test";
import archivo from "../../src/modules/mapa/datos/ciudades.json" with { type: "json" };
import { dondeQueda, nombrePais } from "../../src/modules/mapa/planeta/lugares";

const lugares = archivo.lugares as [string, string, number, number, number][];

test.describe("lugares del mundo en español", () => {
    test("la distancia dice cuánto y a qué ciudad, con su país", () => {
        expect(dondeQueda(-39.6, -73.6)).toMatch(/^a \d\d km de Valdivia, Chile$/);
        expect(dondeQueda(51.5, -0.1)).toBe("cerca de Londres, Reino Unido");
        expect(dondeQueda(35.0, 105.0)).toMatch(/^a \d+ km de .+, China$/);
    });

    test("en alta mar la distancia va redondeada y con punto de miles, no como si se midiera al kilómetro", () => {
        const lejos = dondeQueda(-45, -115);
        expect(lejos).toMatch(/^a [1-9]\.\d\d0 km de /);
    });

    test("una ciudad grande un poco más lejos ubica mejor que un pueblo que nadie conoce", () => {
        // A 30 km al sur de Santiago hay pueblos más cerca del punto que la capital.
        expect(dondeQueda(-33.2, -70.67)).toContain("Santiago, Chile");
    });

    test("el mapa da la vuelta: al otro lado del meridiano 180 lo cercano sigue siendo cercano", () => {
        const [, a] = /a ([\d.]+) km/.exec(dondeQueda(-17, 179.95)) ?? [];
        const [, b] = /a ([\d.]+) km/.exec(dondeQueda(-17, -179.95)) ?? [];
        expect(Math.abs(Number(a) - Number(b))).toBeLessThan(25);
    });

    test("ningún nombre trae las bromas ni los errores del archivo de origen", () => {
        const texto = lugares.map(([n]) => n).join("\n");
        expect(texto).not.toMatch(/putetes|luperon|Señorío|Distrito|Municipio|Condado|Cantón \w/i);
        const de = (n: string, p: string) => lugares.some((l) => l[0] === n && l[1] === p);
        for (const [n, p] of [["Niamey", "NE"], ["Puerto Plata", "DO"], ["Villa Constitución", "AR"], ["Caibarién", "CU"], ["Ciudad de México", "MX"], ["Pekín", "CN"], ["Moscú", "RU"], ["Buffalo", "US"], ["Monterey", "US"], ["Monterrey", "MX"]] as const) expect(de(n, p), `${n}, ${p}`).toBe(true);
    });

    test("son nombres limpios, con país conocido y puntos que existen", () => {
        expect(lugares.length).toBeGreaterThan(7000);
        const limpio = /^['A-ZÀ-ÞĀ-ſȘȚ0-9][A-Za-zÀ-ÿĀ-ſȘșȚț0-9 .,'()/–-]{1,45}$/;
        const malos = lugares.filter(([n, p, la, lo, clase]) => !limpio.test(n) || !/^[A-ZÁÉÍÓÚ]/.test(nombrePais(p)) || Math.abs(la) > 90 || Math.abs(lo) > 180 || ![1, 2, 3].includes(clase));
        expect(malos).toEqual([]);
    });

    test("los territorios ocupados van con el país que reconoce Naciones Unidas", () => {
        const pais = (n: string) => lugares.find((l) => l[0] === n)?.[1];
        expect(pais("Simferópol") ?? pais("Simferopol")).toBe("UA");
        expect(pais("El Aaiún")).toBe("EH");
    });

    test("un país que no está en la lista no inventa nombre", () => {
        expect(nombrePais("ZZ")).toBe("");
        expect(nombrePais("constructor")).toBe("");
    });
});
