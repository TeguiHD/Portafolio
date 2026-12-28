/**
 * ¿Parece un correo? Primero el largo (254, el máximo de una dirección) y después la forma, con una expresión que no vuelve
 * atrás: `[^\s@]+\.[^\s@]+` probaba cada punto como separador, y un correo de 120.000 puntos ocupaba el servidor 11 segundos.
 */
export function correoValido(correo: string): boolean {
    return correo.length <= 254 && /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(correo);
}
