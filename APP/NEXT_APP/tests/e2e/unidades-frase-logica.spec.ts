import { expect, test } from "@playwright/test";
import { leerFrase, MAGNITUDES, type MagnitudId } from "../../src/lib/tools/unidades";

/** «180 cm a pies» en un solo campo: qué unidades entiende el conversor y qué deja como estaba. */
const actual = { magnitud: "longitud" as MagnitudId, de: "km", a: "mi" };
const lee = (t: string, x = actual) => { const f = leerFrase(t, x); return f && [f.valor, f.magnitud, f.de, f.a].join(" "); };

test("las dos unidades, con símbolo o nombre, en singular o plural y con tildes o sin ellas", () => {
    expect(lee("180 cm a pies")).toBe("180 longitud cm ft");
    expect(lee("5 kilos en libras")).toBe("5 masa kg lb");
    expect(lee("1 milla nautica a kilómetros")).toBe("1 longitud nmi km");
    expect(lee("30 mph → km/h")).toBe("30 velocidad mph kmh");
    expect(lee("100 °F a °C")).toBe("100 temperatura f c");
    expect(lee("-40 f en c")).toBe("-40 temperatura f c");
    expect(lee("1.200,5 m2 a hectareas")).toBe("1.200,5 area m2 ha");
    expect(lee("2 galones a litros")).toBe("2 volumen gal l");
    expect(lee("8 meses en semanas")).toBe("8 tiempo mes sem");
});
test("con una sola unidad se conserva el destino si sirve; si no, va el habitual de esa magnitud", () => {
    expect(lee("12 m")).toBe("12 longitud m mi");
    expect(lee("70 kg")).toBe("70 masa kg lb");
    expect(lee("3 lb")).toBe("3 masa lb kg");
    expect(lee("5 mi")).toBe("5 longitud mi km");
});
test("la mayúscula distingue lo que se escribe igual, y el destino decide entre dos magnitudes", () => {
    expect(lee("10 MB a GB")).toBe("10 datos mb gb");
    expect(lee("1 c a km/h")).toBe("1 velocidad c kmh"); // la velocidad de la luz
    expect(lee("20 c a f")).toBe("20 temperatura c f");
});
test("un número solo, una unidad desconocida o un texto cualquiera no cambian nada", () => {
    for (const t of ["", "1,5", "1.200", "1,5e6", "12 xyz", "hola", "a", "cm", "5 a 6"]) expect(lee(t), t).toBeNull();
});
test("toda unidad se reconoce por su símbolo y por su nombre", () => {
    for (const m of MAGNITUDES) for (const u of m.unidades) for (const t of [u.simbolo, u.nombre]) {
        const f = leerFrase(`2 ${t}`, { magnitud: m.id, de: m.porDefecto[0], a: m.porDefecto[1] });
        expect(f && `${f.magnitud} ${f.de}`, t).toBe(`${m.id} ${u.id}`);
    }
});
