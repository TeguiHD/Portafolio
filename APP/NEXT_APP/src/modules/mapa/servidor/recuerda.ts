/** Guarda lo que da una cuenta cara: quienes llegan juntos esperan la misma, y sobre `tope` se suelta la más antigua. Un null o un error no se guardan. */
export function recuerda<A extends readonly (number | string)[], T>(cuenta: (...a: A) => Promise<T>, tope: number): (...a: A) => Promise<T> {
    const guardado = new Map<string, Promise<T>>();
    return (...a) => {
        const k = a.join("/"), ya = guardado.get(k); if (ya) return ya;
        const olvida = () => { if (guardado.get(k) === p) guardado.delete(k); }, p = cuenta(...a);
        if (guardado.size >= tope) guardado.delete(guardado.keys().next().value!);
        guardado.set(k, p); p.then((v) => { if (v === null) olvida(); }, olvida);
        return p;
    };
}
