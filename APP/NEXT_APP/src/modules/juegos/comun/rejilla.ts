/**
 * Flechas dentro de un tablero de filas × columnas (tabindex móvil: una sola casilla con tabindex 0). Devuelve la
 * casilla a la que pasa el foco, o null si no hay ninguna en esa dirección: entonces no se cancela la tecla y la página
 * se desplaza como siempre. Inicio y Fin van al principio y al final de la fila.
 */
export function moverEnRejilla(i: number, tecla: string, filas: number, columnas: number): number | null {
    const f = Math.floor(i / columnas), c = i % columnas;
    switch (tecla) {
        case "ArrowLeft": return c > 0 ? i - 1 : null;
        case "ArrowRight": return c < columnas - 1 ? i + 1 : null;
        case "ArrowUp": return f > 0 ? i - columnas : null;
        case "ArrowDown": return f < filas - 1 ? i + columnas : null;
        case "Home": return c > 0 ? f * columnas : null;
        case "End": return c < columnas - 1 ? f * columnas + columnas - 1 : null;
        default: return null;
    }
}
