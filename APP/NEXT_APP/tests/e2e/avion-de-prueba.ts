/** Un avión inventado que pasa en línea recta, con ruido de fondo, para probar el detector sin depender de una grabación ajena. */
export function ruido(n: number, semilla: number, nivel = .08): Float32Array {
    let s = semilla; const al = () => (s = (s * 48271) % 2147483647) / 2147483647; return Float32Array.from({ length: n }, () => nivel * (al() + al() + al() + al() - 2));
}
export function avion({ V, R, f0, dura, tc, hz, c = 340.3 }: { V: number; R: number; f0: number; dura: number; tc: number; hz: number; c?: number }): Float32Array {
    const x = ruido(Math.round(dura * hz), 7); let fase = 0;
    for (let i = 0; i < x.length; i++) {
        // Lo que se oye ahora salió antes: se busca cuándo, y de ahí a qué distancia estaba y con qué velocidad se acercaba.
        const u = i / hz - tc + R / c, te = (c * c * u - Math.sqrt(c * c * V * V * u * u + (c * c - V * V) * R * R)) / (c * c - V * V), d = Math.hypot(R, V * te), f = f0 / (1 + (V * V * te) / d / c);
        fase += (2 * Math.PI * f) / hz; for (let h = 1; h <= 4; h++) x[i]! += (.22 / h) * Math.min(1, (1.5 * R) / d) * Math.sin(h * fase);
    }
    return x;
}
/** Como archivo WAV de 16 bits. */
export function comoWav(x: Float32Array, hz: number): Buffer {
    const b = Buffer.alloc(44 + x.length * 2); b.write("RIFF", 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(hz, 24); b.writeUInt32LE(hz * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(x.length * 2, 40);
    x.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32000), 44 + i * 2)); return b;
}
