/**
 * Gráficos de llama a partir de lo que entrega el inspector de V8 (Node o Chrome). El ancho es el tiempo o los bytes;
 * cada piso hacia abajo es una función llamada por la de arriba. Lo naranjo es código propio; lo azul, de una biblioteca.
 */
const nombre = (f) => {
    const archivo = f.url.split("/").pop()?.split("?")[0] ?? "", paquete = f.url.match(/node_modules\/(?:\.pnpm\/[^/]+\/node_modules\/)?((?:@[^/]+\/)?[^/]+)/)?.[1];
    return `${f.functionName || "(anónima)"}${f.url ? ` ${paquete ?? archivo}:${f.lineNumber + 1}` : ""}`;
};
/** `raiz` es { nombre, propio, hijos: Map }. Junta las llamadas con el mismo camino. */
const nodo = (n) => ({ nombre: n, propio: 0, total: 0, hijos: new Map() });
const sumar = (x) => (x.total = x.propio + [...x.hijos.values()].reduce((s, h) => s + sumar(h), 0));
export function svg(raiz, titulo, unidad) {
    const ANCHO = 1600, ALTO = 17, piso = []; let hondo = 0;
    const pinta = (x, izq, h) => {
        const w = (x.total / raiz.total) * ANCHO; if (w < 0.6 || h > 60) return; hondo = Math.max(hondo, h);
        const pc = (100 * x.total) / raiz.total, color = /node_modules|next|react/i.test(x.nombre) ? 205 : /^\(/.test(x.nombre) ? 0 : 28, sat = /^\(/.test(x.nombre) ? 0 : 62;
        const t = x.nombre.replace(/&/g, "&amp;").replace(/</g, "&lt;"), cabe = Math.floor(w / 6.4);
        piso.push(`<g><title>${t}: ${pc.toFixed(1)} % (${unidad(x.total)})</title><rect x="${izq.toFixed(1)}" y="${h * ALTO + 30}" width="${Math.max(0.4, w - 0.5).toFixed(1)}" height="${ALTO - 1}" fill="hsl(${color} ${sat}% ${72 - (h % 3) * 4}%)"/>${cabe > 3 ? `<text x="${(izq + 3).toFixed(1)}" y="${h * ALTO + 42}">${t.length > cabe ? `${t.slice(0, cabe - 1).replace(/&[a-z]*$/, "")}…` : t}</text>` : ""}</g>`);
        let x0 = izq; for (const hijo of [...x.hijos.values()].sort((a, b) => b.total - a.total)) { pinta(hijo, x0, h + 1); x0 += (hijo.total / raiz.total) * ANCHO }
    };
    pinta(raiz, 0, 0);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ANCHO} ${(hondo + 1) * ALTO + 40}" font-family="monospace" font-size="10.5"><rect width="100%" height="100%" fill="#fff"/><text x="4" y="18" font-size="14">${titulo}</text>${piso.join("")}</svg>`;
}
/** Lo propio de cada función, sumado en todas las pilas donde aparece. */
export const propios = (raiz, cuantos = 25) => { const m = new Map(), ve = (x) => { m.set(x.nombre, (m.get(x.nombre) ?? 0) + x.propio); x.hijos.forEach(ve) }; ve(raiz); return [...m].sort((a, b) => b[1] - a[1]).slice(0, cuantos).map(([f, v]) => ({ funcion: f, porciento: +((100 * v) / raiz.total).toFixed(1) })) };
export function deCpu(p) {
    const por = new Map(p.nodes.map((x) => [x.id, x])), us = new Map(); p.samples.forEach((id, i) => us.set(id, (us.get(id) ?? 0) + p.timeDeltas[i]));
    const arma = (id, padre) => { const x = por.get(id), k = nombre(x.callFrame); if (k === "(idle)" || k === "(program)") return; let y = padre.hijos.get(k); if (!y) padre.hijos.set(k, (y = nodo(k))); y.propio += us.get(id) ?? 0; (x.children ?? []).forEach((h) => arma(h, y)) };
    const raiz = nodo("todo"); (por.get(p.nodes[0].id).children ?? []).forEach((h) => arma(h, raiz)); sumar(raiz); return raiz;
}
export function deMemoria(cabeza) {
    const arma = (x, padre) => { const k = nombre(x.callFrame); let y = padre.hijos.get(k); if (!y) padre.hijos.set(k, (y = nodo(k))); y.propio += x.selfSize; x.children.forEach((h) => arma(h, y)) };
    const raiz = nodo("todo"); cabeza.children.forEach((h) => arma(h, raiz)); sumar(raiz); return raiz;
}
