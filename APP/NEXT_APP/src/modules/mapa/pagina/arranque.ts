/** Lo que evita trabajo al abrir el mapa. */

/** Se arma la primera vez que se usa. Cada `Intl` tarda varios milisegundos en un teléfono, y al cargar la página se armaban todos aunque no se usaran. */
export function perezoso<T>(arma: () => T): () => T { let v: T | undefined; return () => (v ??= arma()); }

/**
 * Un solo aviso por tanda de descargas. Cada pedazo del relieve que llegaba hacía pintar otra vez el fondo entero: cuatro veces al abrir.
 * Avisa cuando llegó lo último que se pidió, o a los `plazo` milisegundos si algo demora: lo que ya llegó no espera más que eso.
 */
export class Tanda {
    private vuelan = 0; private reloj: ReturnType<typeof setTimeout> | undefined;
    constructor(private readonly avisa: () => void, private readonly plazo = 600) {}
    sale(): void { this.vuelan++; }
    llega(): void {
        this.vuelan = Math.max(0, this.vuelan - 1);
        if (this.vuelan) { this.reloj ??= setTimeout(() => { this.reloj = undefined; this.avisa(); }, this.plazo); return; }
        clearTimeout(this.reloj); this.reloj = undefined; this.avisa();
    }
}
