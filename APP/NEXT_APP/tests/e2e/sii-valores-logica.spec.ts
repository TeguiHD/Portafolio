import { expect, test } from "@playwright/test";
import { deLasTablas, juntar, leerDias, leerUtm, type Valores } from "../../src/lib/chile/sii";

/** Las tablas del SII y cómo se juntan con mindicador.cl. La forma del HTML es la que publicaba el SII el 28-12-2026. */
const CAB = "<thead> <tr> <th>D&iacute;a</th> <th>Ene</th> <th>Feb</th> <th>Mar</th> <th>Abr</th> <th>May</th> <th>Jun</th> <th>Jul</th> <th>Ago</th> <th>Sep</th> <th>Oct</th> <th>Nov</th> <th>Dic</th> </tr> </thead>";
const fila = (dia: number, porMes: Record<number, string>) => `<tr> <th id='f${dia}' style='text-align:center;'>${dia}</th> ${Array.from({ length: 12 }, (_, m) => `<td style='text-align:right;'>${porMes[m + 1] ?? "&nbsp;"}</td>`).join(" ")} </tr>`;
const tabla = (...f: string[]) => `<table class='table'><tbody><tr><th><strong>1</strong></th><td>99.999,99</td></tr></tbody></table> <table id="table_export" class='table table-hover table-bordered'> ${CAB} <tbody> ${f.join(" ")} </tbody> </table> <table><tr><th>9</th></tr></table>`;
const UF = [20_000, 100_000] as const, DOLAR = [300, 3_000] as const;
const utm = (mes: string, v: string) => `<tr> <th>${mes}</th> <td>${v}</td> <td>873.624</td> <td align='center'>&nbsp;</td> <td align='center'>&nbsp;</td> <td align='center'>&nbsp;</td> <td align='center'>&nbsp;</td> </tr>`;

test("la tabla del año: cada día en su mes, y solo lo que parece un valor", () => {
    const l = leerDias(tabla(fila(28, { 1: "39.713,76", 11: "41.426,11", 12: "41.654,38" }), fila(30, { 2: "40.000,00", 11: "41.439,89" }), fila(31, { 12: "41.678,50" })), 2026, UF);
    expect([...l].sort()).toEqual([["2026-01-28", 39713.76], ["2026-11-28", 41426.11], ["2026-11-30", 41439.89], ["2026-12-28", 41654.38], ["2026-12-31", 41678.5]]);
    expect(leerDias(tabla(fila(1, { 12: "1.034,97", 4: "927,46" })), 2026, DOLAR)).toEqual(new Map([["2026-04-01", 927.46], ["2026-12-01", 1034.97]]));
    // Fuera de rango, con código adentro, con los meses en otro orden o sin tabla: nada.
    for (const malo of [tabla(fila(3, { 12: "4,16" })), tabla(fila(3, { 12: "<b>41.460,56</b>" })), tabla(fila(3, { 12: "41.460,56" })).replace("<th>Ene</th>", "<th>Dic</th>"), "<html>mantención</html>", ""]) expect(leerDias(malo, 2026, UF).size).toBe(0);
});

test("la UTM de cada mes publicado", () => {
    expect(leerUtm(`<table id='table_export'>${utm("Noviembre", "72.440")}${utm("Diciembre", "72.802")}${utm("Brumario", "72.000")}${utm("Enero", "&nbsp;")}</table>`, 2026)).toEqual(new Map([["2026-11", 72440], ["2026-12", 72802]]));
});

test("de las tablas: la UF de hoy, los dos fines de mes, la UTM del mes y el último dólar publicado", () => {
    const uf = new Map([["2026-11-30", 41439.89], ["2026-12-28", 41654.38], ["2026-12-31", 41678.5], ["2027-01-09", 41750]]), t = { uf, utm: new Map([["2026-12", 72802], ["2027-01", 72900]]), dolar: new Map([["2026-12-23", 1010.87], ["2026-12-24", 1017.05], ["2026-12-30", 1000]]) };
    expect(deLasTablas(t, "2026-12-28")).toEqual({ uf: { valor: 41654.38, fecha: "2026-12-28" }, utm: { valor: 72802, fecha: "2026-12-01" }, dolar: { valor: 1017.05, fecha: "2026-12-24" }, ufFinDeMes: { valor: 41678.5, fecha: "2026-12-31" }, ufMesPasado: { valor: 41439.89, fecha: "2026-11-30" } });
    // El 9 de enero el fin de mes aún no se publica, y el mes pasado está en la tabla del año anterior.
    const enero = deLasTablas(t, "2027-01-09"); expect(enero.uf?.valor).toBe(41750); expect(enero.ufMesPasado?.fecha).toBe("2026-12-31"); expect(enero.ufFinDeMes).toBeUndefined();
    // Un dólar de hace más de una semana ya no es «el último»: la tabla se quedó atrás.
    expect(enero.dolar).toBeUndefined(); expect(deLasTablas(t, "2026-12-29").uf).toBeUndefined();
});

test("las dos fuentes: por cada valor gana el más reciente, y con una basta", () => {
    const v = (valor: number, fecha: string) => ({ valor, fecha }), hoy = "2026-12-28";
    const sii: Valores = { uf: v(41654.38, hoy), utm: v(72802, "2026-12-01"), dolar: v(1017.05, "2026-12-24"), ufFinDeMes: v(41678.5, "2026-12-31") }, otra: Valores = { uf: v(41654.37, hoy), utm: v(72802, "2026-12-01"), dolar: v(1015.2, hoy), euro: v(1087, hoy) };
    expect(juntar(sii, otra, hoy)).toMatchObject({ uf: { valor: 41654.38 }, dolar: { valor: 1015.2 }, euro: { valor: 1087 }, ufFinDeMes: { valor: 41678.5 }, fuente: "SII y mindicador.cl, con los valores del Banco Central de Chile" });
    const solo = juntar(sii, null, hoy)!; expect(solo).toMatchObject({ dolar: { valor: 1017.05 }, fuente: "SII, con los valores del Banco Central de Chile" }); expect(solo.euro).toBeUndefined();
    expect(juntar(null, otra, hoy)).toMatchObject({ uf: { valor: 41654.37 }, fuente: "mindicador.cl, con los valores del Banco Central de Chile y el SII" });
    // Un valor con fecha de mañana no es el de hoy; y si entre las dos falta uno, no hay indicadores.
    expect(juntar({ ...sii, uf: v(1, "2026-12-29") }, otra, hoy)!.uf.valor).toBe(41654.37);
    // Lo viejo no se usa: un euro de hace nueve días, una UF de hace cuatro.
    expect(juntar(sii, { euro: v(1087, "2026-12-19") }, hoy)!.euro).toBeUndefined(); expect(juntar(null, { ...otra, uf: v(41622.24, "2026-12-24") }, hoy)).toBeNull();
    expect(juntar({ uf: sii.uf }, { utm: otra.utm }, hoy)).toBeNull(); expect(juntar(null, null, hoy)).toBeNull();
});
