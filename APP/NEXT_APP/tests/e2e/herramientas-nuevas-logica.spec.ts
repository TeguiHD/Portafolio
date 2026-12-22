import { expect, test } from "@playwright/test";
import { calcularCredito, cuotaFija, montoPosible } from "@/lib/chile/hipotecario";
import { comparar, resumirIguales } from "@/lib/tools/comparar";
import { ordenarTexto } from "@/lib/tools/texto-leido";

test("hipotecario: la cuota calza con la fórmula de una anualidad y el saldo llega justo a cero", () => {
    // 2.400 UF a 25 años al 4,1 %: 2400·i / (1 − (1+i)^−300) con i = 0,041/12.
    const r = calcularCredito({ valor: 3000, pie: 600, tasa: 4.1, anios: 25, seguros: 0.6 });
    expect(r.monto).toBe(2400); expect(r.cuota).toBeCloseTo(12.8008, 3); expect(r.dividendo).toBeCloseTo(13.4008, 3);
    expect(r.meses).toBe(300); expect(r.tabla).toHaveLength(25); expect(r.tabla.at(-1)!.saldo).toBe(0);
    expect(r.tabla.reduce((s, t) => s + t.capital, 0)).toBeCloseTo(2400, 6);
    expect(r.total).toBeCloseTo(r.cuota * 300 + 0.6 * 300, 5);
});

test("hipotecario: tasa cero, pie completo y pagar de más", () => {
    expect(cuotaFija(1200, 0, 120)).toBe(10);
    expect(calcularCredito({ valor: 1000, pie: 1000, tasa: 4, anios: 20, seguros: 0 })).toMatchObject({ monto: 0, cuota: 0, meses: 0, total: 0 });
    const c = { valor: 3000, pie: 600, tasa: 4.1, anios: 25, seguros: 0 }, base = calcularCredito(c), mas = calcularCredito({ ...c, extra: 2 }), una = calcularCredito({ ...c, abono: 300, abonoAnio: 5 });
    expect(mas.meses).toBeLessThan(base.meses); expect(mas.intereses).toBeLessThan(base.intereses);
    expect(una.meses).toBeLessThan(base.meses); expect(una.tabla[4]!.saldo).toBeCloseTo(base.tabla[4]!.saldo - 300, 6);
    expect(montoPosible(base.cuota, 4.1, 25)).toBeCloseTo(2400, 6);
});

test("comparar: números de línea, palabras marcadas y opciones", () => {
    const r = comparar("uno\ndos\ntres vacas\ncuatro", "uno\ntres vacas negras\ncuatro\ncinco")!;
    expect([r.mas, r.menos]).toEqual([2, 2]);
    expect(r.lineas.map((l) => `${l.tipo}:${l.a ?? ""}/${l.b ?? ""}`)).toEqual(["igual:1/1", "menos:2/", "menos:3/", "mas:/2", "igual:4/3", "mas:/4"]);
    const fina = comparar("La renta es de $480.000 al mes", "La renta es de $520.000 al mes")!;
    expect(fina.lineas[0]!.trozos.filter((t) => t.cambia).map((t) => t.texto).join("")).toContain("480");
    expect(fina.lineas[1]!.trozos.map((t) => t.texto).join("")).toBe("La renta es de $520.000 al mes");
    expect(comparar("Hola  mundo ", "hola mundo", { ignorarEspacios: true, ignorarMayusculas: true })).toMatchObject({ mas: 0, menos: 0 });
    expect(comparar("a\r\nb", "a\nb")).toMatchObject({ mas: 0, menos: 0 });
    expect(comparar("", "")).toEqual({ lineas: [], mas: 0, menos: 0 });
    expect(comparar("", "a\nb")).toMatchObject({ mas: 2, menos: 0 });
});

test("comparar: lo igual que queda lejos de un cambio se junta", () => {
    const largo = Array.from({ length: 40 }, (_, i) => `línea ${i}`), otro = [...largo]; otro[20] = "distinta";
    const f = resumirIguales(comparar(largo.join("\n"), otro.join("\n"))!.lineas);
    expect(f[0]).toEqual({ salto: 17 }); expect(f.at(-1)).toEqual({ salto: 16 }); expect(f).toHaveLength(2 + 3 + 2 + 3);
});

test("el texto leído queda limpio", () => {
    expect(ordenarTexto("El docu-\nmento  de Arica-\nParinacota\n~ | ~\n\n\n\nFin \t ")).toBe("El documento de Arica-\nParinacota\n\nFin");
});
