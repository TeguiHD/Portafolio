import { grupoDelJugador, quedan, type Juego, type Parte } from "./reglas";

/** Lo que pasó en un tiro, en palabras: una frase corta para la mesa y otra completa para el panel y el lector de pantalla. */
export type Modo = "bot" | "duo" | "enlace";
const lista = (n: readonly number[]) => (n.length === 1 ? `la ${n[0]}` : `${n.slice(0, -1).map((x) => `la ${x}`).join(", ")} y la ${n[n.length - 1]}`);
export const nombres = (modo: Modo, yo: 0 | 1): [string, string] => (modo === "duo" ? ["Jugador 1", "Jugador 2"] : yo === 0 ? ["Tú", modo === "bot" ? "Bot" : "Rival"] : ["Rival", "Tú"]);
/** `tiro`: quién tiró. `yo`: quién mira. */
export function relatar(j: Juego, p: Parte, tiro: 0 | 1, modo: Modo, yo: 0 | 1): { corto: string; largo: string } {
    const mio = modo !== "duo" && tiro === yo, el = modo === "duo" ? `el jugador ${tiro + 1}` : modo === "bot" ? "el bot" : "tu rival", otro = modo === "duo" ? `el jugador ${2 - tiro}` : mio ? (modo === "bot" ? "el bot" : "tu rival") : "ti";
    const may = (t: string) => t[0].toUpperCase() + t.slice(1), sigue = modo === "duo" ? `Tira el jugador ${j.turno + 1}` : j.turno === yo ? "Te toca" : modo === "bot" ? "Tira el bot" : "Tira tu rival";
    if (j.gana !== null) {
        const gano = modo === "duo" ? `Gana el jugador ${j.gana + 1}` : j.gana === yo ? "Ganaste" : "Perdiste";
        const por = p.motivoFin === "metio" ? `${mio ? "Metiste" : `${may(el)} metió`} la 8 al final, como corresponde.` : p.motivoFin === "falta" ? `${mio ? "Metiste" : `${may(el)} metió`} la 8, pero con falta.` : `${mio ? "Metiste" : `${may(el)} metió`} la 8 antes de tiempo.`;
        return { corto: gano, largo: por };
    }
    if (p.falta) {
        const que = p.falta === "blanca" ? (mio ? "Se te fue la blanca" : `A${el.startsWith("el ") ? `l ${el.slice(3)}` : ` ${el}`} se le fue la blanca`) : p.falta === "nada" ? (mio ? "No tocaste ninguna bola" : `${may(el)} no tocó ninguna bola`)
            : p.falta === "ocho" ? (mio ? "Tocaste primero la 8" : `${may(el)} tocó primero la 8`) : mio ? "Tocaste primero una ajena" : `${may(el)} tocó primero una ajena`;
        return { corto: que, largo: `${que}. ${otro === "ti" ? "Pon la blanca donde quieras y tira." : `${may(otro)} pone la blanca donde quiera.`}` };
    }
    const entro = p.entraron.length ? `${p.entraron.length > 1 ? "Entraron" : "Entró"} ${lista(p.entraron)}. ` : "";
    if (p.reparte) {
        const g = grupoDelJugador(j, modo === "duo" ? tiro : yo)!, corto = modo === "duo" ? `Al jugador ${tiro + 1}, las ${g}` : `Te tocan las ${g}`;
        return { corto, largo: `${entro}${corto}. ${sigue}.` };
    }
    return { corto: p.sigue ? (mio || modo === "duo" ? "Sigue" : "") : modo === "duo" || j.turno === yo ? sigue : "", largo: `${entro}${p.sigue && (mio || modo === "duo") ? "Sigue tirando." : `${sigue}.`}` };
}
/** Cuántas le quedan a cada uno, para leer. */
export function cuentaDe(j: Juego, modo: Modo, yo: 0 | 1): string {
    if (!j.grupo) return "Mesa abierta: quien meta la primera se queda con ese grupo.";
    const de = (q: 0 | 1) => { const g = grupoDelJugador(j, q)!, n = quedan(j.mesa, g).length; return n ? `${n} ${n === 1 ? g.slice(0, -1) : g}` : "solo la 8"; };
    if (modo === "duo") return `Jugador 1: ${de(0)}. Jugador 2: ${de(1)}.`;
    return `Te ${/^(solo|1 )/.test(de(yo)) ? "queda" : "quedan"} ${de(yo)}; ${modo === "bot" ? "al bot" : "a tu rival"}, ${de((1 - yo) as 0 | 1)}.`;
}
