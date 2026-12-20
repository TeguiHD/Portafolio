/** Notas cortas, como una cuerda pulsada: cada unión agrega una y juntas hacen un acorde. Solo suena si se pidió. */
const ESCALA = [196, 246.94, 293.66, 369.99, 440, 493.88, 587.33, 739.99];
let audio: AudioContext | null = null;

function pulsar(hz: number, cuando: number, fuerza = 0.12) {
    if (!audio) return;
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + cuando;
    o.type = "triangle"; o.frequency.value = hz;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(fuerza, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.9);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 1);
}
/** Se llama desde un gesto de la persona: antes de eso el navegador no deja sonar. */
export function nota(paso: number) {
    try { audio ??= new AudioContext(); void audio.resume(); pulsar(ESCALA[paso % ESCALA.length], 0); } catch { audio = null; }
}
export function acorde(pasos: number) { for (let i = 0; i <= pasos; i++) { if (audio) pulsar(ESCALA[i % ESCALA.length], i * 0.09); } }
export const roce = () => { if (audio) pulsar(1760, 0, 0.03); };
