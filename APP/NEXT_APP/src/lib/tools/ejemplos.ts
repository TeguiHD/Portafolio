/** Las imágenes de «Probar con un ejemplo» (scripts/ejemplos-herramientas.mjs). Se bajan recién al pedirlas. */
export type Ejemplo = "foto" | "objeto" | "logo" | "credencial";
const ARCHIVOS: Record<Ejemplo, readonly [ruta: string, nombre: string, tipo: string]> = {
    foto: ["/ejemplos/reparto.jpg", "reparto-de-flores.jpg", "image/jpeg"],
    objeto: ["/ejemplos/mirador.jpg", "mirador.jpg", "image/jpeg"],
    /** Una credencial inventada, con todo lo que «Censurar una imagen» sabe encontrar. */
    credencial: ["/ejemplos/credencial.jpg", "credencial.jpg", "image/jpeg"],
    logo: ["/icon-512.png", "logo.png", "image/png"],
};
export async function traerEjemplo(cual: Ejemplo): Promise<File> {
    const [ruta, nombre, tipo] = ARCHIVOS[cual], r = await fetch(ruta);
    if (!r.ok) throw new Error(`${ruta}: ${r.status}`);
    return new File([await r.blob()], nombre, { type: tipo });
}
