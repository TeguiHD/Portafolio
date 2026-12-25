// El tokenizador de multilingual-e5-small (Unigram de SentencePiece): parte el texto en las piezas que conoce el modelo, eligiendo la división de
// mayor puntaje. `piezas` y `puntajes` salen de scripts/modelos/subraya-podar.py; las cuatro primeras son <s>, <pad>, </s> y <unk>.
const INICIO = 0, FIN = 2, NO_ESTA = 3, MAXIMO = 510;

export function tokenizador({ piezas, puntajes }) {
    const de = new Map(piezas.map((p, i) => [p, i])), largo = piezas.reduce((m, p) => Math.max(m, p.length), 1), piso = puntajes.reduce((m, p) => Math.min(m, p), 0) - 10;
    return (texto) => {
        const t = "▁" + texto.normalize("NFKC").replace(/\s+/g, " ").trim().replaceAll(" ", "▁"), n = t.length;
        const mejor = new Float64Array(n + 1).fill(-Infinity), desde = new Int32Array(n + 1), cual = new Int32Array(n + 1); mejor[0] = 0;
        for (let i = 0; i < n; i++) {
            if (mejor[i] === -Infinity) continue;
            const signo = t.codePointAt(i) > 0xffff ? 2 : 1; let suelto = false;
            for (let j = i + 1; j <= Math.min(n, i + largo); j++) {
                const k = de.get(t.slice(i, j)); if (k === undefined || k <= NO_ESTA) continue;
                if (j === i + signo) suelto = true;
                const v = mejor[i] + puntajes[k]; if (v > mejor[j]) { mejor[j] = v; desde[j] = i; cual[j] = k; }
            }
            // Un signo que el modelo no conoce no corta la cadena: pasa como <unk>.
            if (!suelto && mejor[i] + piso > mejor[i + signo]) { mejor[i + signo] = mejor[i] + piso; desde[i + signo] = i; cual[i + signo] = NO_ESTA; }
        }
        const ids = []; for (let j = n; j > 0; j = desde[j]) ids.push(cual[j]);
        return [INICIO, ...ids.reverse().slice(0, MAXIMO), FIN];
    };
}
