import type { Suceso } from "./motor";

/** Los golpes de la mesa, sintetizados: resina contra resina, goma y la caída en la tronera. Solo suenan después de un gesto. */
let audio: AudioContext | null = null, ruido: AudioBuffer | null = null, ultimo = 0;
export function despertar() { try { audio ??= new AudioContext(); void audio.resume(); } catch { audio = null; } }
function golpe(hz: number, q: number, dura: number, fuerza: number, tipo: BiquadFilterType = "bandpass", cuando = 0) {
    if (!audio || fuerza < 0.003) return;
    if (!ruido) { ruido = audio.createBuffer(1, audio.sampleRate * 0.4, audio.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain(), t = audio.currentTime + cuando;
    s.buffer = ruido; f.type = tipo; f.frequency.value = hz; f.Q.value = q; g.gain.setValueAtTime(fuerza, t); g.gain.exponentialRampToValueAtTime(0.0004, t + dura);
    s.connect(f).connect(g).connect(audio.destination); s.start(t, Math.random() * 0.2); s.stop(t + dura + 0.01);
}
export function sonarTaco(v: number) { golpe(1500, 1.6, 0.045, 0.16 + v * 0.035); golpe(420, 0.9, 0.05, 0.14); }
export function sonar(s: Suceso) {
    if (!audio) return;
    if (s.que === "choque") { if (audio.currentTime - ultimo < 0.006) return; ultimo = audio.currentTime; const f = Math.min(1, s.v / 5); golpe(2600 + f * 1500, 7, 0.05, 0.9 * f ** 0.8); golpe(5200, 3, 0.018, 0.3 * f); }
    else if (s.que === "banda") golpe(190, 1.1, 0.13, Math.min(0.55, s.v * 0.14), "lowpass");
    else { golpe(260, 1.4, 0.12, 0.5, "lowpass", 0.05); golpe(700, 3, 0.05, 0.22, "bandpass", 0.16); golpe(520, 3, 0.05, 0.14, "bandpass", 0.27); }
}
