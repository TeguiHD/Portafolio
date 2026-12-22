import type { Suceso } from "./motor";

/** Sintetizado aquí, sin archivos: el golpe en la madera, la fruta que se junta (más grave mientras más grande) y la caja del puesto. */
let audio: AudioContext | null = null;
export function despertar() { try { audio ??= new AudioContext(); void audio.resume(); } catch { audio = null; } }
function tono(hz: number, hasta: number, dura: number, fuerza: number, tipo: OscillatorType = "sine", cuando = 0) {
    if (!audio) return;
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + cuando;
    o.type = tipo; o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, hasta), t + dura);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(fuerza, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0006, t + dura);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + dura + 0.02);
}
export function sonar(s: Suceso) {
    if (!audio) return;
    if (s.que === "suelta") tono(420, 300, 0.07, 0.05, "triangle");
    else if (s.que === "golpe") tono(150, 70, 0.09, Math.min(0.12, s.fuerza * 0.12));
    else if (s.que === "junta") { const n = 560 * 0.885 ** s.t * (1 + (Math.min(5, s.racha) - 1) * 0.12); tono(n * 0.6, n * 1.5, 0.13, 0.17); tono(n * 2, n * 2.4, 0.08, 0.05, "triangle", 0.05); }
    else if (s.que === "entrega") [784, 988, 1319].forEach((n, i) => tono(n, n, 0.24, 0.1, "triangle", i * 0.075));
    else if (s.que === "se-va") tono(300, 210, 0.2, 0.05, "triangle");
    else if (s.que === "fin") [523, 440, 349, 262].forEach((n, i) => tono(n, n * 0.98, 0.26, 0.11, "triangle", i * 0.15));
}
