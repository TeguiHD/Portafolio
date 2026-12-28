/** Con qué parte el mensaje de quien revisó su sitio y pide ayuda: el sitio y lo que no cumple, para que no lo tenga que copiar. */
export function pedidoDeArreglo(sitio: string, fallas: readonly string[], total: number): string {
    return `Revisé ${sitio} y no cumple ${fallas.length} de los ${total} controles: ${fallas.join(", ")}. Quiero arreglarlo.`;
}
