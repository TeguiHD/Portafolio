import type { Suceso } from "./motor";

/** Sintetizado aquí, sin archivos: el tirón del hilo, el roce, el corte y el papel. Solo suena después de un gesto. */
let audio: AudioContext | null = null, ruido: AudioBuffer | null = null;
export function despertar() { try { audio ??= new AudioContext(); void audio.resume(); } catch { audio = null; } }

function tono(hz: number, hasta: number, dura: number, fuerza: number, tipo: OscillatorType = "triangle", cuando = 0) {
    if (!audio) return;
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + cuando;
    o.type = tipo; o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, hasta), t + dura);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(fuerza, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0006, t + dura);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + dura + 0.02);
}
function soplo(hz: number, ancho: number, dura: number, fuerza: number) {
    if (!audio) return;
    if (!ruido) { ruido = audio.createBuffer(1, audio.sampleRate, audio.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain(), t = audio.currentTime;
    s.buffer = ruido; s.loop = true; f.type = "bandpass"; f.frequency.value = hz; f.Q.value = ancho;
    g.gain.setValueAtTime(0.0006, t); g.gain.exponentialRampToValueAtTime(fuerza, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0006, t + dura);
    s.connect(f).connect(g).connect(audio.destination); s.start(t); s.stop(t + dura + 0.02);
}
const escala = (notas: number[], paso: number, fuerza: number) => notas.forEach((n, i) => tono(n, n * 0.99, 0.22, fuerza, "triangle", i * paso));

export function sonar(s: Suceso) {
    if (!audio) return;
    if (s.que === "tiron") soplo(620, 0.9, 0.22, 0.05);
    else if (s.que === "roce") { soplo(3400, 5, 0.18, 0.12); tono(880, 830, 0.08, 0.04); }
    else if (s.que === "corte") { tono(1250, 190, 0.2, 0.2); soplo(2200, 0.7, 0.26, 0.24); if (s.puntos) escala([523, 659, 784, 988, 1175].slice(0, 1 + Math.min(4, s.racha)), 0.07, 0.1); else tono(240, 90, 0.5, 0.14, "sawtooth", 0.06); }
    else if (s.que === "pillado") escala([784, 1047], 0.08, 0.12);
    else if (s.que === "repuesto") escala([523, 659, 784, 1047], 0.09, 0.12);
    else if (s.que === "ola") escala([392, 523], 0.12, 0.08);
    else if (s.que === "fin") escala([523, 440, 349, 262], 0.16, 0.12);
}
