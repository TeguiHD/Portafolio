import type { Dibujo } from "@/modules/materia/figuras";

/** La «n.» de la marca, en partículas: el premio por tocar todas las cosas de la esquina. Lo rojo sale en el acento. */
export const marca: Dibujo = (g, S) => {
    g.scale(S / 360, S / 360); g.lineWidth = 58; g.lineCap = "round";
    g.strokeStyle = "#fff"; g.stroke(new Path2D("M62 296V92M62 190a92 92 0 0 1 184 0v106"));
    g.fillStyle = "#f00"; g.beginPath(); g.arc(306, 92, 32, 0, 7); g.fill();
};
