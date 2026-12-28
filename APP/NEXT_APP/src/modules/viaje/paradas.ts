import { PASOS } from "./guion";

/**
 * Las paradas de la historia: dónde queda quieta la página en cada escena, y a cuál se va después de un gesto. Nadie tiene que
 * saber cuánto hay que bajar: con mover un poco la rueda o el dedo basta, y la página termina el camino sola.
 */
/** Un poco después del centro del paso: con el texto ya entero y la escena recién partiendo. */
export const PARADAS = [0.06, 1.04, 2.1, 3.06, 4.08, 5] as const;
export const NOMBRES = ["Cierras, y el trabajo sigue", "Entra un pedido", "El sistema hace el resto", "Algo se cae, y reiniciar no basta", "Los papeles ya están leídos", "Eso es lo que hago"] as const;

/** Más cerca que esto ya se está en la parada. */
const CERCA = 0.03;
/** Si un gesto largo se pasa de una escena por menos que esto, se vuelve a ella en vez de saltársela. */
const PASADA = 0.3;
/** Antes de aquí todavía se están mirando los proyectos: la historia asoma por abajo y no llega a la mitad de la pantalla. */
const ENTRADA = -0.5;

/** La parada más cercana. */
export const cercana = (s: number): number => PARADAS.reduce<number>((mejor, p, i) => (Math.abs(p - s) < Math.abs(PARADAS[mejor]! - s) ? i : mejor), 0);

/** A qué parada seguir cuando un gesto llevó la página de `desde` a `hasta`, o null si hay que dejarla donde quedó. */
export function destino(desde: number, hasta: number): number | null {
    const d = hasta - desde, ultima = PASOS - 1;
    if (Math.abs(d) < 0.02 || hasta < ENTRADA || hasta > PARADAS[ultima]! - CERCA) return null;
    if (Math.abs(PARADAS[cercana(hasta)]! - hasta) < CERCA) return null;
    if (d > 0) {
        const sigue = PARADAS.findIndex((p) => p > hasta), previa = sigue - 1;
        return previa >= 0 && desde < PARADAS[previa]! - CERCA && hasta - PARADAS[previa]! < PASADA ? previa : sigue;
    }
    const sigue = PARADAS.findLastIndex((p) => p < hasta), previa = sigue + 1;
    if (previa <= ultima && desde > PARADAS[previa]! + CERCA && PARADAS[previa]! - hasta < PASADA) return previa;
    return sigue < 0 ? null : sigue; // hacia arriba de la primera está la portada: libre
}

/**
 * La parada de al lado cuando un gesto corta el viaje justo al llegar: la página está donde iba y quien apretó la tecla quiere irse
 * de ahí. `destino` no lo ve, porque desde una parada a sí misma no hay movimiento.
 */
export function vecina(s: number, rumbo: number): number | null {
    const aqui = cercana(s), i = aqui + rumbo;
    return Math.abs(PARADAS[aqui]! - s) < CERCA && i >= 0 && i < PASOS ? i : null;
}

/** Lo que dura el viaje: se alcanza a ver, y un tramo corto no se hace esperar. */
export const duracion = (distancia: number): number => Math.round(Math.min(1500, 420 + 1050 * Math.abs(distancia)));
