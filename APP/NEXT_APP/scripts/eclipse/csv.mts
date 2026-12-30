/**
 * Escribe public/eclipse/eclipse-2027.csv: lo mismo que muestra /eclipse, para todos los lugares.
 *
 *   node scripts/eclipse/csv.mts
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { enLugar, FEBRERO } from "../../src/modules/eclipse/cuenta.ts";
import { abrir, hora, nombreGrupo, type Fila } from "../../src/modules/eclipse/texto.ts";
import { escribirCsv } from "../../src/lib/csv.ts";

const lee = (r: string) => new URL(`../../${r}`, import.meta.url), coma = (n: number, d: number) => n.toFixed(d).replace(".", ",");
const filas = abrir(JSON.parse(readFileSync(lee("src/modules/eclipse/datos/lugares.json"), "utf8")) as Fila[]).map((s) => {
    const e = enLugar(FEBRERO, s)!, h = (ms: number) => hora(ms, s.zona, true);
    return [s.nombre, nombreGrupo(s.grupo!), coma(s.la, 3), coma(s.lo, 3), h(e.empieza), h(e.maximo), h(e.termina), coma(e.vista.tapado * 100, 1), e.centro ? h(e.centro.desde) : "", e.centro ? h(e.centro.hasta) : "", coma(e.vista.altura, 1), coma(e.vista.azimut, 1), s.conSol === null ? "" : coma(s.conSol, 1)];
});
mkdirSync(lee("public/eclipse/"), { recursive: true });
writeFileSync(lee("public/eclipse/eclipse-2027.csv"), escribirCsv([["lugar", "region_o_pais", "latitud", "longitud", "empieza_hora_local", "maximo_hora_local", "termina_hora_local", "sol_tapado_porcentaje", "anillo_desde", "anillo_hasta", "altura_del_sol_grados", "azimut_del_sol_grados", "dias_con_sol_de_cada_10"], ...filas]));
console.log(filas.length, "lugares");
