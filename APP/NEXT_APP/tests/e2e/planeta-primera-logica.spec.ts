import { expect, test } from "@playwright/test";
import { cargarServidor } from "./servidor-de-prueba";

/* La frase con que abre /planeta sale escrita del servidor: quien entra la lee sin esperar los datos. */
const DATOS = process.env.PLANETA_DIR, modulo = () => cargarServidor<{ primeraFrase: (carpeta?: string) => Promise<string> }>("src/modules/planeta/primera.ts");

test("la primera frase nombra a Santiago y trae sus cifras", async () => {
    test.skip(!DATOS, "falta PLANETA_DIR");
    const { primeraFrase } = await modulo(), a = await primeraFrase(DATOS);
    expect(a).toMatch(/^En Santiago hace \d+,\d\u00a0°C (más|menos)( y llueven \d+\u00a0mm (más|menos) al año)? que entre 1971 y 1990\.$/); expect(await primeraFrase(DATOS)).toBe(a);
});
test("sin la carpeta de datos queda vacía, y la página la escribe después", async () => {
    const { primeraFrase } = await modulo();
    expect(await primeraFrase("/no/existe")).toBe("");
});
