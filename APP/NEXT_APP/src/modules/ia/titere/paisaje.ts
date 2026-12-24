import type { NombreTitere } from "./personajes";

/**
 * El telón de cada títere, pintado una vez por tamaño: cielo, cerros en capas y el borde de madera del teatro. Lo usan la
 * página y el video que se graba, así salen iguales.
 */
interface Telon { cielo: [string, string]; capas: { alto: number; picos: number; tono: string; nieve?: number }[]; sol?: [number, number, number, string]; suelo: string }
const TELONES: Record<NombreTitere, Telon> = {
    // Cajón cordillerano al caer la tarde.
    zorro: { cielo: ["#174a5c", "#8fcdb8"], sol: [0.8, 0.3, 0.07, "#f4efcf"], suelo: "#12343c", capas: [{ alto: 0.52, picos: 5, tono: "#4b8a8c", nieve: 0.09 }, { alto: 0.38, picos: 7, tono: "#2f6b71" }, { alto: 0.24, picos: 11, tono: "#1b4a52" }] },
    // Altiplano, con su volcán.
    llama: { cielo: ["#2f62a3", "#f0c7a0"], suelo: "#8a5a34", capas: [{ alto: 0.6, picos: 2, tono: "#7a6489", nieve: 0.2 }, { alto: 0.26, picos: 6, tono: "#a5705a" }, { alto: 0.15, picos: 9, tono: "#c08a52" }] },
    // Las cumbres desde arriba.
    condor: { cielo: ["#e08d5d", "#f8e3bb"], sol: [0.2, 0.34, 0.09, "#fff4d2"], suelo: "#5b4152", capas: [{ alto: 0.5, picos: 6, tono: "#b98b8d", nieve: 0.12 }, { alto: 0.34, picos: 8, tono: "#93687a", nieve: 0.05 }, { alto: 0.19, picos: 10, tono: "#6f4d62" }] },
};
export const PISO = 0.115;

/** El perfil de una capa de cerros: siempre el mismo para el mismo títere. */
function perfil(semilla: number, picos: number, w: number): [number, number][] {
    let s = semilla; const azar = () => (s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff, p: [number, number][] = [];
    for (let i = 0; i <= picos * 2; i++) { const alto = i % 2 ? 0.72 + azar() * 0.28 : 0.3 + azar() * 0.28; p.push([((i + (azar() - 0.5) * 0.5) / (picos * 2)) * w * 1.1 - w * 0.05, alto]); }
    return p.flatMap((q, i): [number, number][] => { const r = p[i + 1]; return r ? [q, [q[0] + (r[0] - q[0]) * 0.55, q[1] + (r[1] - q[1]) * (0.42 + azar() * 0.2)]] : [q]; });
}

export function pintarPaisaje(g: CanvasRenderingContext2D, w: number, h: number, nombre: NombreTitere) {
    const t = TELONES[nombre], piso = h * (1 - PISO), cielo = g.createLinearGradient(0, 0, 0, piso);
    cielo.addColorStop(0, t.cielo[0]); cielo.addColorStop(1, t.cielo[1]); g.fillStyle = cielo; g.fillRect(0, 0, w, h);
    if (t.sol) { const [x, y, r, c] = t.sol, R = r * h, halo = g.createRadialGradient(x * w, y * h, R * 0.8, x * w, y * h, R * 3.4); halo.addColorStop(0, `${c}66`); halo.addColorStop(1, `${c}00`); g.fillStyle = halo; g.fillRect(0, 0, w, h); g.fillStyle = c; g.beginPath(); g.arc(x * w, y * h, R, 0, 7); g.fill(); }
    // Las cumbres se reparten según el ancho: en una pantalla angosta caben menos, no más apretadas.
    const largo = Math.max(1, w / h / 1.1);
    t.capas.forEach((c, i) => {
        const p = perfil(97 + i * 41 + nombre.length * 13, Math.max(2, Math.round(c.picos * Math.min(1.7, largo))), w), y = (a: number) => piso - a * c.alto * h;
        const borde = () => { g.beginPath(); g.moveTo(-9, piso + 2); for (const [x, a] of p) g.lineTo(x, y(a)); g.lineTo(w + 9, piso + 2); g.closePath(); };
        g.fillStyle = c.tono; borde(); g.fill();
        // La cara que mira al sol, un poco más clara.
        g.save(); borde(); g.clip(); g.fillStyle = "rgba(255,255,255,.075)"; for (let k = 0; k + 2 < p.length; k++) if (p[k + 1][1] < p[k][1]) { g.beginPath(); g.moveTo(p[k][0], y(p[k][1])); g.lineTo(p[k + 1][0], y(p[k + 1][1])); g.lineTo(p[k + 1][0] - h * 0.05, piso); g.lineTo(p[k][0] - h * 0.02, piso); g.fill(); }
        if (c.nieve) { g.fillStyle = "rgba(255,255,255,.82)"; for (let k = 1; k < p.length - 1; k++) if (p[k][1] > p[k - 1][1] && p[k][1] >= p[k + 1][1]) { const [x, a] = p[k], n = c.nieve * h, cy = y(a); g.beginPath(); g.moveTo(x, cy - 3); g.lineTo(x + n * 1.5, cy + n); g.lineTo(x + n * 0.62, cy + n * 0.72); g.lineTo(x + n * 0.25, cy + n * 1.25); g.lineTo(x - n * 0.2, cy + n * 0.8); g.lineTo(x - n * 0.6, cy + n * 1.1); g.lineTo(x - n * 1.5, cy + n); g.fill(); } }
        g.restore();
    });
    g.fillStyle = t.suelo; g.fillRect(0, piso, w, h - piso); g.fillStyle = "rgba(255,255,255,.13)"; g.fillRect(0, piso, w, Math.max(1, h * 0.004));
    const sombra = g.createLinearGradient(0, piso, 0, h); sombra.addColorStop(0, "rgba(0,0,0,.02)"); sombra.addColorStop(1, "rgba(0,0,0,.34)"); g.fillStyle = sombra; g.fillRect(0, piso, w, h - piso);
}
