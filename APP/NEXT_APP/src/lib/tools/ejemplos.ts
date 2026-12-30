/** Los archivos de «Probar con un ejemplo» (scripts/ejemplos-herramientas.mjs). Se bajan recién al pedirlas. */
export type Ejemplo = "foto" | "objeto" | "logo" | "credencial" | "avion" | "santiago";
const ARCHIVOS: Record<Ejemplo, readonly [ruta: string, nombre: string, tipo: string]> = {
    foto: ["/ejemplos/reparto.jpg", "reparto-de-flores.jpg", "image/jpeg"],
    objeto: ["/ejemplos/mirador.jpg", "mirador.jpg", "image/jpeg"],
    /** Una credencial inventada, con todo lo que «Censurar una imagen» sabe encontrar. */
    credencial: ["/ejemplos/credencial.jpg", "credencial.jpg", "image/jpeg"],
    /** Un avión de verdad: N8085W_R27 de Pathak, Rakestraw y Singh (Zenodo 23424278, CC BY 4.0), pasado a MP3. */
    avion: ["/ejemplos/avion.mp3", "avion.mp3", "audio/mpeg"],
    /** Copia exacta de Wikimedia Commons: con un byte distinto, su huella ya no calza y no se encuentra de dónde salió. */
    santiago: ["/ejemplos/santiago.jpeg", "santiago.jpeg", "image/jpeg"],
    logo: ["/icon-512.png", "logo.png", "image/png"],
};
export async function traerEjemplo(cual: Ejemplo): Promise<File> {
    const [ruta, nombre, tipo] = ARCHIVOS[cual], r = await fetch(ruta);
    if (!r.ok) throw new Error(`${ruta}: ${r.status}`);
    return new File([await r.blob()], nombre, { type: tipo });
}
