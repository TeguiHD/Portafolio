/**
 * Mira si el equipo alcanza a dibujar a 45 cuadros por segundo mientras algo se mueve. Decide cada 60 cuadros o cada segundo y medio, lo que
 * llegue primero: en un equipo muy lento, 60 cuadros son una eternidad. Un salto de más de un segundo es una pausa, no lentitud.
 */
export class Ritmo {
    private cuadros = 0; private lentos = 0; private tiempo = 0;
    /** Cuánto pasó desde el cuadro anterior, en milisegundos. Devuelve si conviene bajar la nitidez. */
    lento(paso: number): boolean {
        if (paso > 1000) { this.cuadros = this.lentos = this.tiempo = 0; return false; }
        this.cuadros++; this.tiempo += paso; if (paso > 23) this.lentos++;
        if (this.cuadros < 5 || (this.cuadros < 60 && this.tiempo < 1500)) return false;
        const mal = this.lentos > this.cuadros * 0.46; this.cuadros = this.lentos = this.tiempo = 0; return mal;
    }
}
