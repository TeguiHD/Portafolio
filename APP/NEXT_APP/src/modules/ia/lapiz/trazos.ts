/**
 * «Lápiz», sin DOM: cuándo la mano baja el lápiz, el suavizado de la punta del dedo y el encuadre del dibujo que se
 * envía a leer. Las coordenadas van de 0 a 1 en el cuadro del video (o del lienzo), con y hacia abajo.
 */
export interface PuntoMano { x: number; y: number; z: number }
export interface Punto { x: number; y: number }
export type Trazo = Punto[];

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

/** Un dedo está estirado si su punta queda bastante más lejos de la muñeca que su articulación del medio. */
const estirado = (m: PuntoMano[], punta: number, medio: number) => dist(m[0], m[punta]) > dist(m[0], m[medio]) * 1.15;

/**
 * El lápiz baja con el índice estirado (8 sobre 6) y el dedo medio doblado (12 sobre 10): como al apuntar. Con la mano
 * abierta o cerrada, el lápiz queda arriba y se puede mover sin dibujar.
 */
export function lapizAbajo(m: PuntoMano[]): boolean {
    if (m.length < 21) return false;
    return estirado(m, 8, 6) && !estirado(m, 12, 10);
}

/**
 * Filtro One Euro (Casiez, Roussel y Vogel, CHI 2012): suaviza mucho cuando el dedo está casi quieto (quita el temblor)
 * y poco cuando se mueve rápido (no se queda atrás). Una coordenada; el tiempo en segundos.
 */
export class UnEuro {
    private x: number | null = null;
    private dx = 0;
    private t = 0;
    constructor(private corteMin = 1.2, private beta = 8, private corteDerivada = 1) {}
    private static alfa(corte: number, dt: number) {
        const tau = 1 / (2 * Math.PI * corte);
        return 1 / (1 + tau / dt);
    }
    filtrar(valor: number, t: number): number {
        if (this.x === null || t <= this.t) {
            this.x = valor;
            this.t = t;
            return valor;
        }
        const dt = t - this.t;
        this.t = t;
        const dxCrudo = (valor - this.x) / dt;
        this.dx += UnEuro.alfa(this.corteDerivada, dt) * (dxCrudo - this.dx);
        const corte = this.corteMin + this.beta * Math.abs(this.dx);
        this.x += UnEuro.alfa(corte, dt) * (valor - this.x);
        return this.x;
    }
    reiniciar() { this.x = null; this.dx = 0; }
}

/**
 * Cómo dibujar los trazos en una imagen de `ancho` × `alto` px: recortados a lo que ocupan, con `margen` px alrededor,
 * centrados y sin deformar. `proporcion`: el ancho entre el alto del lienzo donde se dibujaron. Sin trazos, null.
 */
export function encuadre(trazos: Trazo[], ancho: number, alto: number, margen: number, proporcion = 1) {
    // Los puntos van de 0 a 1 en cada eje del lienzo: en uno ancho, x se estira hasta su ancho real (en altos de lienzo).
    const k = proporcion;
    const ps = trazos.flat().map((p) => ({ x: p.x * k, y: p.y }));
    if (!ps.length) return null;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of ps) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
    const w = x1 - x0, h = y1 - y0;
    const escala = w === 0 && h === 0 ? 1 : Math.min((ancho - 2 * margen) / Math.max(w, 1e-9), (alto - 2 * margen) / Math.max(h, 1e-9));
    const cx = ancho / 2 - ((x0 + x1) / 2) * escala, cy = alto / 2 - ((y0 + y1) / 2) * escala;
    return { escala, punto: (p: Punto): Punto => ({ x: cx + p.x * k * escala, y: cy + p.y * escala }) };
}
