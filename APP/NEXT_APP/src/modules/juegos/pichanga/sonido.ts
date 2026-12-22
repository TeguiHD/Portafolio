import type { Suceso } from "./motor";

/** Todo se sintetiza aquí: no se baja ningún archivo de audio. Solo suena después de un gesto de la persona. */
let audio: AudioContext | null = null, ruido: AudioBuffer | null = null;
export function despertar() { try { audio ??= new AudioContext(); void audio.resume(); } catch { audio = null; } }

function tono(hz: number, hasta: number, dura: number, fuerza: number, tipo: OscillatorType = "sine", cuando = 0) {
    if (!audio) return;
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + cuando;
    o.type = tipo; o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, hasta), t + dura);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(fuerza, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0006, t + dura);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + dura + 0.02);
}
function soplo(hz: number, ancho: number, sube: number, dura: number, fuerza: number, cuando = 0) {
    if (!audio) return;
    if (!ruido) { ruido = audio.createBuffer(1, audio.sampleRate, audio.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain(), t = audio.currentTime + cuando;
    s.buffer = ruido; s.loop = true; f.type = "bandpass"; f.frequency.value = hz; f.Q.value = ancho;
    g.gain.setValueAtTime(0.0006, t); g.gain.exponentialRampToValueAtTime(fuerza, t + sube); g.gain.exponentialRampToValueAtTime(0.0006, t + dura);
    s.connect(f).connect(g).connect(audio.destination); s.start(t); s.stop(t + dura + 0.02);
}
const pito = (veces: number, largo: number) => { for (let i = 0; i < veces; i++) { tono(2350, 2300, largo, 0.05, "square", i * (largo + 0.07)); tono(2480, 2440, largo, 0.04, "square", i * (largo + 0.07)); } };

export function sonar(s: Suceso) {
    if (!audio) return;
    if (s.que === "patada") { tono(170 + s.fuerza * 60, 52, 0.12, 0.28 + s.fuerza * 0.2); soplo(1700, 0.8, 0.004, 0.05, 0.12); }
    else if (s.que === "rebote") tono(120, 60, 0.09, Math.min(0.2, s.fuerza * 0.025));
    else if (s.que === "pique") soplo(900, 0.7, 0.03, 0.2, 0.09);
    else if (s.que === "aviso") { for (const t of [0, 0.24]) { tono(392, 390, 0.17, 0.08, "sawtooth", t); tono(494, 492, 0.17, 0.07, "sawtooth", t); } }
    else if (s.que === "saque") pito(1, 0.16);
    else if (s.que === "oro") pito(2, 0.2);
    else if (s.que === "fin") pito(3, 0.26);
    else if (s.que === "gol") { soplo(820, 0.5, 0.18, 1.9, 0.34); soplo(1350, 0.8, 0.3, 1.5, 0.16, 0.05); }
}
