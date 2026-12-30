export class Lleno extends Error {}
/** Cuántos trabajos van a la vez y cuántos pueden esperar. El que no cabe ni en la espera se devuelve enseguida con `Lleno`. */
export function turnos(aLaVez: number, esperando: number) {
    let activos = 0; const cola: (() => void)[] = [];
    return async <T>(hace: () => Promise<T>): Promise<T> => {
        if (activos >= aLaVez) { if (cola.length >= esperando) throw new Lleno(); await new Promise<void>((ya) => cola.push(ya)); } else activos++;
        // Quien termina le pasa su lugar al siguiente, así nadie se cuela entre medio.
        try { return await hace(); } finally { const sigue = cola.shift(); if (sigue) sigue(); else activos--; }
    };
}
/** Deja pasar a lo más `tope` en cada `ventana` de tiempo, sumando a todas las personas. */
export function tasa(tope: number, ventana: number) {
    let desde = -Infinity, van = 0;
    return (ahora: number): void => { if (ahora - desde >= ventana) { desde = ahora; van = 0; } if (van >= tope) throw new Lleno(); van++; };
}
