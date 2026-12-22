import { expect, test } from "@playwright/test";
import { IPC_REFERENCIA, leerTablaSii, mesMas, reajustar, ultimoMes, variacionIpc } from "../../src/lib/chile/ipc";

/** Reajuste por IPC. Las variaciones esperadas son las que publica el SII en su tabla (acumulado y últimos doce meses). */
test("la variación entre dos meses es la oficial, con un decimal", () => {
    const v = (a: string, b: string) => variacionIpc(IPC_REFERENCIA, a, b);
    expect(v("2025-12", "2026-11")).toBe(5); // acumulado de 2026
    expect(v("2025-11", "2026-11")).toBe(4.8); // últimos doce meses
    expect(v("2024-12", "2025-12")).toBe(3.5); // dividir los puntos da 3,4: el INE usa más decimales
    expect(v("2026-06", "2026-11")).toBe(2.2); // este par no se publica: sale de los puntos
    expect(v("2025-05", "2025-06")).toBe(-0.4);
    expect(v("2026-11", "2026-11")).toBe(0);
    expect(v("2019-01", "2026-11")).toBeNull();
    expect(v("2026-11", "2026-06")).toBeNull();
});
test("reajustar: al peso, y una variación negativa baja el monto", () => {
    expect(reajustar(650_000, 3.5)).toBe(672_750);
    expect(reajustar(500_000, -0.4)).toBe(498_000);
});
test("los meses se suman sin saltarse años", () => {
    expect(mesMas("2026-11", 2)).toBe("2027-01");
    expect(mesMas("2026-01", -1)).toBe("2025-12");
    expect(ultimoMes(IPC_REFERENCIA)).toBe("2026-11");
});
test("lee la tabla del SII y descarta lo que no calza", () => {
    const fila = (mes: string, puntos: string) => `<tr>\n <th>${mes}</th>\n <td>69.751</td>\n <td>837.012</td>\n <td align='center'>${puntos}</td>\n <td align='center'>0,4</td><td>-0,2</td><td>2,8</td></tr>`;
    expect(leerTablaSii(`<table><tbody>${fila("Enero", "109,71")}${fila("Febrero", "109,70")}${fila("Marzo", "&nbsp;")}</tbody></table>`, 2026)).toEqual({ "2026-01": [109.71, 0.4, -0.2, 2.8], "2026-02": [109.7, 0.4, -0.2, 2.8] });
    expect(leerTablaSii(`${fila("Enero", "9,71")}${fila("Brumario", "110,00")}${fila("Abril", "<script>1</script>")}`, 2026)).toEqual({});
    expect(leerTablaSii("<html>mantención</html>", 2026)).toEqual({});
});
