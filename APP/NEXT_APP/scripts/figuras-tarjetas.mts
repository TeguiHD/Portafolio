/** Dibuja las figuras de las tarjetas de /investigacion/terremotos y /investigacion/pizza con los mismos datos de sus páginas. Uso: node_modules/.bin/tsx scripts/figuras-tarjetas.mts */
import sharp from "sharp";
import { avisos, CURVAS, FIN, GRANDES, perfil, TOPE } from "../src/modules/investigacion/terremotos/alarma";
import { acierta, PRIMERAS } from "../src/modules/investigacion/pizza/noches";

const W = 1020, H = 650, DESTINO = "scripts/assets/tarjetas", marco = (dentro: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#172440"/>${dentro}</svg>`;
const Z = 3, M = 56, ancho = W - 2 * M, alto = 400, x = (t: number) => M + (ancho * Math.max(0, t)) / FIN, color = { falso: "#f08c3e", acierto: "#35c9b4", replicas: "#64748b" };
const terremotos = `<g transform="translate(${M} 90) scale(${ancho / 504} ${alto / TOPE})"><path d="${perfil(CURVAS[Z]!)}" fill="#8fa3c4" fill-opacity=".6"/></g>
<path d="M${M} ${90 + alto * (1 - 5 / TOPE)}H${W - M}" stroke="#f08c3e" stroke-width="4" stroke-dasharray="14 10"/>
${avisos(5).filter((a) => a.zona === Z).map((a) => `<rect x="${x(a.desde)}" y="${90 + alto + 14}" width="${Math.max(6, x(Math.min(a.hasta, FIN)) - x(a.desde))}" height="34" rx="2" fill="${color[a.que]}"/>`).join("")}
${GRANDES.filter((g) => g.zona === Z).map((g, i, l) => { const izq = l[i + 1] && x(l[i + 1]!.t) - x(g.t) < 90; return `<path d="M${x(g.t)} 50V${90 + alto + 48}" stroke="#f3efe4" stroke-width="5"/><text x="${x(g.t) + (izq ? -14 : 14)}" text-anchor="${izq ? "end" : "start"}" y="82" fill="#f3efe4" font-family="Archivo, sans-serif" font-weight="700" font-size="42">${g.mag.toLocaleString("es-CL", { minimumFractionDigits: 1 })}</text>`; }).join("")}`;
await sharp(Buffer.from(marco(terremotos))).png({ palette: true }).toFile(`${DESTINO}/terremotos.png`);

const C = 10, F = 6, paso = 92, r = 36, x0 = (W - paso * C) / 2 + paso / 2, y0 = (H - paso * F) / 2 + paso / 2;
const pizza = (cx: number, cy: number) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#c98233"/><circle cx="${cx}" cy="${cy}" r="${r * 0.82}" fill="#f7c948"/>${[[-0.28, -0.32], [0.34, -0.1], [-0.12, 0.38]].map(([a, b]) => `<circle cx="${cx + a! * r}" cy="${cy + b! * r}" r="${r * 0.21}" fill="#b3261e"/>`).join("")}`;
await sharp(Buffer.from(marco(PRIMERAS.slice(0, C * F).map((n, i) => { const cx = x0 + paso * (i % C), cy = y0 + paso * Math.floor(i / C); return acierta(n, 3) ? pizza(cx, cy) : `<circle cx="${cx}" cy="${cy}" r="${r - 1.5}" fill="none" stroke="#51648a" stroke-width="3"/>`; }).join("")))).png({ palette: true }).toFile(`${DESTINO}/pizza.png`);
