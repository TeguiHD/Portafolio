import type { Suceso } from "./motor";

/** Los sonidos de la cancha, sintetizados: el tejo que sale, el golpe sordo en la greda y el fierro contra fierro. Solo después de un gesto. */
let audio: AudioContext | null = null, ruido: AudioBuffer | null = null;
export function despertar() { try { audio ??= new AudioContext(); void audio.resume(); } catch { audio = null; } }
function soplo(hz: number, q: number, dura: number, fuerza: number, tipo: BiquadFilterType, cuando = 0, hasta = hz) {
    if (!audio) return;
    if (!ruido) { ruido = audio.createBuffer(1, audio.sampleRate * 0.8, audio.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain(), t = audio.currentTime + cuando;
    s.buffer = ruido; s.loop = true; f.type = tipo; f.Q.value = q; f.frequency.setValueAtTime(hz, t); f.frequency.exponentialRampToValueAtTime(hasta, t + dura); g.gain.setValueAtTime(fuerza, t); g.gain.exponentialRampToValueAtTime(0.0004, t + dura);
    s.connect(f).connect(g).connect(audio.destination); s.start(t, Math.random() * 0.4); s.stop(t + dura + 0.02);
}
function nota(hz: number, dura: number, fuerza: number, cuando = 0, tipo: OscillatorType = "sine", hasta = hz) {
    if (!audio) return;
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + cuando;
    o.type = tipo; o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(hasta, t + dura); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(fuerza, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0004, t + dura);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + dura + 0.02);
}
export function sonarTiro() { soplo(500, 0.8, 0.34, 0.09, "bandpass", 0, 1500); }
export function sonar(s: Suceso) {
    if (s.que === "choca") { const f = Math.min(1, s.v / 1.6); for (const [hz, a] of [[2140, 1], [3390, 0.6], [5230, 0.34]] as const) nota(hz, 0.42, 0.12 * f * a); soplo(4200, 1.5, 0.03, 0.2 * f, "bandpass"); return; }
    if (s.donde === "greda") { nota(118, 0.17, 0.62, 0, "sine", 46); soplo(420, 0.7, 0.11, 0.42, "lowpass"); soplo(1500, 1.2, 0.07, 0.06, "bandpass", 0.03); }
    else if (s.donde === "tabla") { nota(190, 0.13, 0.4, 0, "triangle", 120); soplo(900, 1.4, 0.07, 0.4, "bandpass"); }
    else { nota(92, 0.1, 0.32, 0, "sine", 52); soplo(1100, 0.6, 0.12, 0.16, "bandpass"); }
}
/** Tres notas que suben: quemada. */
export function sonarQuemada() { [523.25, 659.25, 783.99].forEach((hz, i) => { nota(hz, 0.34, 0.1, 0.09 + i * 0.085, "triangle"); nota(hz * 2, 0.24, 0.03, 0.09 + i * 0.085); }); }
