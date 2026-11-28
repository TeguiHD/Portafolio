/**
 * Cuánto de un monto va a cada parte (el sueldo bruto entre líquido, AFP, salud…), con el porcentaje dicho como lo diría
 * una persona: entero, «menos de 1 %» si es una parte diminuta y «0 %» si no hay nada. Lo usa la barra de reparto de la
 * mesa (BarraReparto) para su ancho, su texto y su descripción para lectores de pantalla.
 */
export function repartoPorcentajes(partes: { clave: string; valor: number }[], total: number): { clave: string; porcentaje: number; texto: string }[] {
    if (!(total > 0)) return [];
    return partes.map(({ clave, valor }) => {
        const porcentaje = Math.round((Math.max(0, valor) / total) * 10000) / 100;
        const texto = porcentaje === 0 ? "0 %" : porcentaje < 1 ? "menos de 1 %" : `${Math.round(porcentaje)} %`;
        return { clave, porcentaje, texto };
    });
}
