/** Sonido sintetizado para los juegos: no se baja ningún archivo de audio. Solo suena después de un gesto de la persona. */
let audio: AudioContext | null = null, ruido: AudioBuffer | null = null;
export function despertar() { try { audio ??= new AudioContext(); void audio.resume(); } catch { audio = null; } }
export const despierto = () => !!audio;

/** Una nota que va de `hz` a `hasta`. */
export function tono(hz: number, hasta: number, dura: number, fuerza: number, tipo: OscillatorType = "sine", cuando = 0) {
    if (!audio) return;
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + cuando;
    o.type = tipo; o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, hasta), t + dura);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(fuerza, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0006, t + dura);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + dura + 0.02);
}
/** Ruido filtrado: un golpe seco si sube rápido, el público si sube lento. */
export function soplo(hz: number, ancho: number, sube: number, dura: number, fuerza: number, cuando = 0) {
    if (!audio) return;
    if (!ruido) { ruido = audio.createBuffer(1, audio.sampleRate, audio.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain(), t = audio.currentTime + cuando;
    s.buffer = ruido; s.loop = true; f.type = "bandpass"; f.frequency.value = hz; f.Q.value = ancho;
    g.gain.setValueAtTime(0.0006, t); g.gain.exponentialRampToValueAtTime(fuerza, t + sube); g.gain.exponentialRampToValueAtTime(0.0006, t + dura);
    s.connect(f).connect(g).connect(audio.destination); s.start(t); s.stop(t + dura + 0.02);
}
