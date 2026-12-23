import { falta, META, quema, type Cierre, type Juego, type Tejo } from "./motor";

/** Lo que pasó en la cancha, en palabras: una frase corta para la pantalla y otra completa para el panel y el lector de pantalla. */
export type Modo = "bot" | "duo" | "enlace";
export const nombres = (modo: Modo, yo: 0 | 1): [string, string] => (modo === "duo" ? ["Jugador 1", "Jugador 2"] : yo === 0 ? ["Tú", modo === "bot" ? "Bot" : "Rival"] : ["Rival", "Tú"]);
const puntos = (n: number) => `${n} ${n === 1 ? "punto" : "puntos"}`;
/** Los centímetros entre el tejo y la lienza, como los mediría alguien con huincha. */
export const medida = (t: Tejo): string => { const mm = Math.max(1, Math.round(falta(t) * 1000)); return mm < 10 ? `${mm} mm` : `${Math.round(mm / 10)} cm`; };

/** `antes`: cómo estaba la cancha. `tejos`: cómo quedó; el último es el que se lanzó. */
export function relatarTiro(antes: readonly Tejo[], tejos: readonly Tejo[], modo: Modo, yo: 0 | 1): { corto: string; largo: string } {
    const t = tejos[tejos.length - 1]!, mio = modo !== "duo" && t.de === yo, quien = modo === "duo" ? `El jugador ${t.de + 1}` : modo === "bot" ? "El bot" : "Tu rival";
    const sacadas = antes.filter((a, i) => quema(a) && !quema(tejos[i]!)), ajena = sacadas.some((a) => a.de !== t.de), propia = sacadas.some((a) => a.de === t.de);
    const saco = ajena ? (mio ? " y sacaste la quemada del otro" : modo === "duo" ? " y sacó la quemada del otro" : " y sacó tu quemada") : propia ? (mio ? ", pero sacaste tu propia quemada" : ", pero sacó su propia quemada") : "";
    if (quema(t)) return { corto: "¡Quemada!", largo: `${mio ? "Quemaste" : `${quien} quemó`}: el tejo quedó sobre la lienza${saco}.` };
    if (t.donde === "tierra") return { corto: "Fuera del cajón", largo: `${mio ? "Tu tejo" : modo === "duo" ? `El tejo del jugador ${t.de + 1}` : modo === "bot" ? "El tejo del bot" : "El tejo de tu rival"} quedó fuera del cajón${saco}.` };
    return { corto: ajena ? "Sacó la quemada" : `A ${medida(t)}`, largo: `${mio ? "Quedaste" : `${quien} quedó`} a ${medida(t)} de la lienza${saco}.` };
}

export function relatarMano(j: Juego, c: Cierre, tejos: readonly Tejo[], modo: Modo, yo: 0 | 1): { corto: string; largo: string } {
    const [a, b] = c.suma, van = modo === "duo" ? `Van ${j.puntos[0]} a ${j.puntos[1]}.` : `Van ${j.puntos[yo]} a ${j.puntos[1 - yo]}.`, de = (q: number) => (modo === "duo" ? `el jugador ${q + 1}` : q === yo ? "ti" : modo === "bot" ? "el bot" : "tu rival");
    if (a + b === 0) return { corto: "Nadie suma", largo: `Nadie suma en esta mano. ${van}` };
    if (a && b) return { corto: a === b ? `${a} a ${b}` : modo === "duo" ? `${a} a ${b}` : `${c.suma[yo]} a ${c.suma[1 - yo]}`, largo: `Quemaron los dos: ${puntos(a)} para ${de(0)} y ${puntos(b)} para ${de(1)}. ${van}` };
    const q = a ? 0 : 1, n = a || b, por = c.cerca !== null ? `, por quedar más cerca: a ${medida(tejos[c.cerca]!)}` : n === 4 ? ", con dos quemadas" : ", por la quemada";
    return { corto: `${puntos(n)} para ${de(q)}`, largo: `${puntos(n)[0]!.toUpperCase()}${puntos(n).slice(1)} para ${de(q)}${por}. ${van}` };
}
export const cuentaDe = (j: Juego, modo: Modo, yo: 0 | 1): string => `Mano ${j.mano}. ${modo === "duo" ? `Jugador 1: ${j.puntos[0]}. Jugador 2: ${j.puntos[1]}` : `Tú: ${j.puntos[yo]}. ${modo === "bot" ? "Bot" : "Rival"}: ${j.puntos[1 - yo]}`}. Gana quien llegue a ${META} con ventaja.`;
