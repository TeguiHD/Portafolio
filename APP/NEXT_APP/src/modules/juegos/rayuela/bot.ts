import { ANCHO, apuntar, DISTANCIA, enCancha, falta, fuerzaPara, quema, simular, type Altura, type Juego, type V3 } from "./motor";

/**
 * El bot prueba tiros con la misma física del juego y elige el que más le conviene; después le tiembla el pulso, y eso es lo
 * que cambia con el nivel. No ve nada que una persona no vea.
 */
export type NivelBot = "facil" | "medio" | "dificil";
export interface Tirada { lado: number; fuerza: number; altura: Altura; v: V3 }
/** Desvío típico de la mano, en metros: a lo largo y hacia el lado. */
const PULSO: Record<NivelBot, [number, number]> = { facil: [0.27, 0.15], medio: [0.13, 0.08], dificil: [0.062, 0.05] };

const normal = (azar: () => number) => { let s = 0; for (let i = 0; i < 6; i++) s += azar(); return (s - 3) * Math.SQRT2; };

/** Lo que vale cómo quedaría la cancha para el equipo `yo`: quemadas primero, después la cercanía. */
function valor(tejos: ReturnType<typeof simular>, yo: 0 | 1): number {
    let v = 0; const mejor = [1, 1];
    for (const t of tejos) { if (quema(t)) v += t.de === yo ? 2 : -2; if (t.donde === "greda") mejor[t.de === yo ? 0 : 1] = Math.min(mejor[t.de === yo ? 0 : 1]!, Math.max(0, falta(t))); }
    return v + (mejor[1]! - mejor[0]!);
}

export function pensar(j: Juego, nivel: NivelBot, azar: () => number): Tirada {
    const yo = j.turno, tejos = enCancha(j), opciones: { lado: number; y: number; altura: Altura; v: number }[] = [];
    const probar = (lado: number, y: number, altura: Altura) => opciones.push({ lado, y, altura, v: valor(simular(tejos, yo, apuntar(lado, fuerzaPara(y), altura)), yo) - Math.abs(lado) * 0.02 });
    // A la lienza, en varios lugares; y si el otro está quemando, además a pegarle a su tejo.
    for (const lado of [-0.4, -0.2, 0, 0.2, 0.4]) for (const altura of ["normal", "globo"] as const) probar(lado, DISTANCIA, altura);
    if (nivel !== "facil") for (const t of tejos) if (t.de !== yo && quema(t)) for (const pasa of [0.04, 0.12, 0.2]) probar(t.x / ANCHO, t.y + pasa, "rasante");
    const mejor = opciones.reduce((a, b) => (b.v > a.v ? b : a)), [largo, ancho] = PULSO[nivel];
    const lado = mejor.lado + (normal(azar) * ancho) / ANCHO, fuerza = fuerzaPara(mejor.y + normal(azar) * largo), l = Math.max(-1, Math.min(1, lado)), f = Math.max(0, Math.min(1, fuerza));
    return { lado: l, fuerza: f, altura: mejor.altura, v: apuntar(l, f, mejor.altura) };
}
