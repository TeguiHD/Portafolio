import { cableCorrecto, ordenDeSignos, subenDe, VOLTAJES, voltajeDe, type Manual, type Modulo, type Tablero } from "../../src/modules/juegos/luz/motor";

/** Lo que haría alguien que sigue el manual al pie de la letra: los toques que resuelven un módulo, en orden. */
export function solucion(m: Modulo, t: Tablero, manual: Manual): number[] {
    if (m.tipo === "tapones") { const s = subenDe(manual, m.aparatos, t.par); return m.aparatos.flatMap((_, i) => ((s >> i) & 1 ? [i] : [])); }
    if (m.tipo === "cables") return [cableCorrecto(manual.cables, m.colores, t.par)];
    if (m.tipo === "citofono") return m.etapas.map((e) => e.botones.indexOf(manual.citofono[e.pantalla]!));
    if (m.tipo === "simbolos") return ordenDeSignos(manual.simbolos, m.signos)!.map((s) => m.signos.indexOf(s));
    return [VOLTAJES.indexOf(voltajeDe(manual, m.destellos) as (typeof VOLTAJES)[number])];
}
