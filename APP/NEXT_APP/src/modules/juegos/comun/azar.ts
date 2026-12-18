/** Azar con semilla (mulberry32): el mismo tablero para la misma semilla (pruebas, Sudoku del día). Devuelve [0, 1). */
export function azarCon(semilla: number): () => number {
    let s = semilla >>> 0;
    return () => {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** Un número de 32 bits a partir de un texto (FNV-1a): la semilla de «2027-04-02». */
export function semillaDe(texto: string): number {
    let h = 0x811c9dc5;
    for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 0x01000193);
    return h >>> 0;
}

/** Baraja en el lugar (Fisher-Yates). */
export function barajar<T>(lista: T[], azar: () => number): T[] {
    for (let i = lista.length - 1; i > 0; i--) {
        const j = Math.floor(azar() * (i + 1));
        [lista[i], lista[j]] = [lista[j], lista[i]];
    }
    return lista;
}
