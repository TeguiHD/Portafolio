import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, test } from "@playwright/test";
import { csv, entender, lineas, montoFinal, revisar, type Renglon } from "../../src/modules/ia/boleta/leer";

/** «Boleta» sin navegador: de renglones sueltos a una tabla que cuadra, y las cuentas del Worker que no necesitan el modelo. */

/** Renglones como los entrega el lector: cada fila es una lista de textos repartidos a lo ancho, con la hoja girada `giro` radianes. */
function papel(filas: string[][], giro = 0): Renglon[] {
    const co = Math.cos(giro), se = Math.sin(giro);
    return filas.flatMap((f, i) => f.map((texto, j) => {
        const largo = texto.length * 16, u = f.length === 1 ? 60 + largo / 2 : j === f.length - 1 ? 700 - largo / 2 : 60 + largo / 2 + j * 220, v = 60 + i * 40;
        return { x: u * co - v * se, y: u * se + v * co, largo, alto: 34, giro, texto, seguro: 0.97 };
    }));
}
const leer = (filas: string[][], giro = 0) => entender(lineas(papel(filas, giro)));

const ALMACEN = [["ALMACÉN LA ESQUINA"], ["Pje. Los Aromos 0145, Iquique"], ["R.U.T.：11.111.111-1"], ["BOLETA ELECTRÓNICA"], ["N°004518"], ["Fecha:18/12/2026 19:42"], ["Pan amasado 1,2 kg", "3.480"], ["Leche entera 1L x2", "2.380"], ["Bolsa reutilizable", "690"], ["NETO", "$5.504"], ["IVA 19%", "$1.046"], ["TOTAL", "$6.550"], ["Débito", "$6.550"], ["¡Gracias por su compra!"]];

test.describe("boleta: qué es cada línea", () => {
    test("un almacén: cabecera, detalle y totales, también con la foto chueca", () => {
        for (const giro of [0, 0.08, -0.12]) {
            const b = leer(ALMACEN, giro);
            expect(b).toMatchObject({ comercio: "ALMACÉN LA ESQUINA", rut: "11.111.111-1", tipo: "Boleta electrónica", folio: "4518", fecha: "2026-12-18", hora: "19:42", neto: 5504, iva: 1046, total: 6550 });
            expect(b.detalle.map((d) => [d.nombre, d.monto])).toEqual([["Pan amasado 1,2 kg", 3480], ["Leche entera 1L x2", 2380], ["Bolsa reutilizable", 690]]);
            expect(revisar(b).map((r) => [r.id, r.bien])).toEqual([["rut", true], ["iva", true], ["suma", true]]);
        }
    });

    test("un supermercado: códigos de barra, cantidades en su propia línea, descuentos y el IVA al final", () => {
        const b = leer([["SUPERMERCADO EL PUERTO SPA"], ["RUT 22.222.222-2"], ["AV. ARTURO PRAT 1234 IQUIQUE"], ["BOLETA ELECTRONICA N° 000982341"], ["22-12-26", "18:07", "CAJA 04"],
            ["7801234567890 ARR0Z GRAD0 1 1KG"], ["2 X $1.290", "2.580"], ["7805555555555 DETERGENTE 3L", "11.990"], ["DESCUENTO DETERGENTE", "-3.000"], ["0,655 KG X $1.490", "976"], ["BOLSA CARTON", "190"],
            ["SUBTOTAL", "11.760"], ["TOTAL", "$ 11.760"], ["TARJETA DEBITO", "$ 11.760"], ["VUELTO", "$ 0"], ["EL IVA DE ESTA BOLETA ES", "$ 1.878"], ["NUMERO DE ARTICULOS", "8"]]);
        expect(b).toMatchObject({ comercio: "SUPERMERCADO EL PUERTO SPA", rut: "22.222.222-2", folio: "982341", fecha: "2026-12-22", neto: null, iva: 1878, total: 11760 });
        // La línea «0,655 KG» no tiene nombre arriba: no se inventa uno.
        expect(b.detalle.map((d) => [d.nombre, d.monto])).toEqual([["ARROZ GRADO 1 1KG, 2 X $1.290", 2580], ["DETERGENTE 3L", 11990], ["DESCUENTO DETERGENTE", -3000], ["BOLSA CARTON", 190]]);
        expect(revisar(b).map((r) => [r.id, r.bien])).toEqual([["rut", true], ["iva", true], ["suma", true]]);
    });

    test("un restaurante: la propina no es parte del total", () => {
        const b = leer([["Cocinería Doña Inventada"], ["R.U.T. 33.333.333-3"], ["Boleta Electrónica Nº 7731"], ["Fecha: 05/09/2026", "14:22"], ["Mesa: 6", "Garzón: Pía"], ["2 Reineta a la plancha", "$ 17.800"], ["1 Leche asada", "$ 3.200"],
            ["Sub Total", "$ 21.000"], ["Propina sugerida 10%", "$ 2.100"], ["TOTAL", "$ 21.000"], ["I.V.A. incluido", "$ 3.353"], ["Total con propina", "$ 23.100"]]);
        expect(b).toMatchObject({ comercio: "Cocinería Doña Inventada", folio: "7731", fecha: "2026-09-05", total: 21000, iva: 3353 }); expect(b.detalle).toHaveLength(2); expect(revisar(b).every((r) => r.bien)).toBe(true);
    });

    test("un número mal leído rompe una cuenta y se dice cuál", () => {
        const b = leer(ALMACEN.map((f) => (f[1] === "3.480" ? [f[0]!, "3.430"] : f[0] === "R.U.T.：11.111.111-1" ? ["R.U.T.: 11.111.117-1"] : f)));
        const r = revisar(b); expect(r.map((x) => x.bien)).toEqual([false, true, false]); expect(r[2]!.dice).toContain("faltan $50");
        expect(revisar({ ...b, iva: 1096 }).find((x) => x.id === "iva")).toMatchObject({ bien: false });
    });

    test("un número suelto solo es un monto si viene en su celda, con $ o con puntos", () => {
        const m = (...celdas: string[]) => montoFinal({ celdas })?.monto ?? null;
        expect([m("Pan", "690"), m("Pan $690"), m("Pan 1.690"), m("Descuento", "-500"), m("Total", "S 1.234.567")]).toEqual([690, 690, 1690, -500, 1234567]);
        expect([m("AV. ARTURO PRAT 1234"), m("Pje. Los Aromos", "0145"), m("Fecha 18/12/2026"), m("Fono 57 2 123456"), m("Gracias")]).toEqual([null, null, null, null, null]);
    });

    test("sin texto o con otra cosa no inventa nada", () => {
        expect(entender([])).toMatchObject({ comercio: "", total: null, detalle: [] }); expect(revisar(entender([]))).toEqual([]);
        expect(leer([["Se arrienda casa"], ["Llamar después de las 18"]])).toMatchObject({ total: null, detalle: [] });
    });

    test("el CSV abre bien en una planilla y no deja pasar fórmulas", () => {
        const b = leer(ALMACEN), t = csv([{ ...b, detalle: [{ nombre: '=HYPERLINK("http://malo")', monto: 100, de: [], dudoso: false }, { nombre: "Pan; con queso", monto: -50, de: [], dudoso: false }] }]);
        expect(t.startsWith("\ufeffFecha;Comercio;RUT;")).toBe(true); expect(t).toContain(`"'=HYPERLINK(""http://malo"")";100;6550`); expect(t).toContain('"Pan; con queso";-50;6550'); expect(t.trimEnd().split("\r\n")).toHaveLength(3);
    });
});

interface DelWorker { cajas: (m: Float32Array, w: number, h: number, ancho: number, alto: number) => Omit<Renglon, "texto" | "seguro">[]; decodificar: (s: number[], f: number, c: number, l: string[]) => { texto: string; seguro: number }; medida: (a: number, b: number) => [number, number]; letrasDe: (y: string) => string[]; recorte: (f: { data: Uint8ClampedArray; width: number; height: number }, c: { x: number; y: number; largo: number; alto: number; giro: number }) => { datos: Float32Array; w: number } }
test.describe("boleta: las cuentas del Worker", () => {
    const worker = () => import(pathToFileURL(join(process.cwd(), "public/ia/boleta.worker.js")).href) as Promise<DelWorker>;

    test("una mancha inclinada sale como un renglón con su largo y su giro", async () => {
        const { cajas } = await worker(), w = 320, h = 160, mapa = new Float32Array(w * h), g = 0.2;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = (x - 160) * Math.cos(g) + (y - 80) * Math.sin(g), v = (y - 80) * Math.cos(g) - (x - 160) * Math.sin(g); if (Math.abs(u) < 100 && Math.abs(v) < 8) mapa[y * w + x] = 0.9; }
        const [c, ...mas] = cajas(mapa, w, h, w * 2, h * 2); expect(mas).toEqual([]);
        expect(c!.giro).toBeCloseTo(g, 1); expect(Math.abs(c!.x - 320)).toBeLessThan(6); expect(Math.abs(c!.y - 160)).toBeLessThan(6); expect(c!.largo).toBeGreaterThan(400); expect(c!.largo).toBeLessThan(460); expect(c!.alto).toBeGreaterThan(60); expect(c!.alto).toBeLessThan(85); // el texto mide 32: el modelo marca solo su centro
    });

    test("junta las letras repetidas, salta los vacíos y no se pasa de tamaño", async () => {
        const { decodificar, medida, letrasDe, recorte } = await worker(), franja = (k: number) => [0, 1, 2, 3].map((i) => (i === k ? 0.9 : 0.03));
        expect(decodificar([1, 1, 0, 1, 2, 3].flatMap(franja), 6, 4, ["A", "B", "C"])).toMatchObject({ texto: "AABC" });
        for (const [a, b] of [[600, 4000], [2000, 1500], [320, 240], [4000, 600]] as const) { const [w, h] = medida(a, b); expect([w % 32, h % 32]).toEqual([0, 0]); expect(w * h).toBeLessThan(2.6e6); expect(Math.abs(w / h / (a / b) - 1)).toBeLessThan(0.12); }
        const lista = join(process.cwd(), "public/ia/documentos/ppocr-v6-tiny/letras.txt"); if (!existsSync(lista)) return; // el modelo no va en git: scripts/modelos-ia.mjs
        const l = letrasDe(readFileSync(lista, "utf8")); expect(l).toHaveLength(6905); for (const c of "áéíóúñÑ$°'\"- 0") expect(l).toContain(c);
        // De un cuadro blanco sale un renglón blanco (1 en los tres colores) de 48 puntos de alto.
        const r = recorte({ data: new Uint8ClampedArray(100 * 60 * 4).fill(255), width: 100, height: 60 }, { x: 50, y: 30, largo: 80, alto: 20, giro: 0.1 }); expect(r.datos).toHaveLength(3 * 48 * r.w); expect(Math.min(...r.datos)).toBeGreaterThan(0.99);
    });
});
