import { calza, destinos, gano, jugar, pinta, puede, roja, valor, type Jugada, type Lugar, type Mesa } from "./motor";

/**
 * Busca cómo ganar desde una mesa, mirando también lo tapado. Sirve para dos cosas: elegir de antemano repartos que se pueden ganar
 * (scripts/solitario-semillas.ts) y dar una pista que de verdad acerca al final. Es una búsqueda en profundidad con tope: que no
 * encuentre no prueba que sea imposible.
 */
interface Paso { jugadas: Jugada[]; peso: number }

const llave = (m: Mesa) => `${m.montones.join()}|${m.columnas.map((c) => `${c.tapadas}:${c.cartas.join()}`).sort().join("/")}|${m.saca === 1 ? [...m.mazo, ...m.pozo].sort((a, b) => a - b).join() : `${m.mazo.length}:${m.pozo.join()}`}`;
/** Una carta que ya no sirve para apoyar otra: subirla nunca perjudica. */
function segura(m: Mesa, c: number) {
    const v = valor(c); if (v <= 2) return true;
    return m.montones.every((x, p) => (p % 2 === 0) === roja(c) || x >= v - 1);
}

function pasos(m: Mesa): Paso[] {
    // Lo que se puede subir sin riesgo se sube, y no se mira nada más.
    for (const de of ["p", "c0", "c1", "c2", "c3", "c4", "c5", "c6"] as Lugar[]) {
        const c = de === "p" ? m.pozo.at(-1) : m.columnas[Number(de[1])]!.cartas.at(-1);
        if (c !== undefined && m.montones[pinta(c)] === valor(c) - 1 && segura(m, c)) return [{ jugadas: [{ de, n: 1, a: `f${pinta(c)}` }], peso: 0 }];
    }
    const r: Paso[] = [];
    for (let i = 0; i < 7; i++) {
        const c = m.columnas[i]!, abiertas = c.cartas.length - c.tapadas; if (!abiertas) continue;
        const de: Lugar = `c${i}`;
        for (let n = 1; n <= abiertas; n++) for (const a of destinos(m, de, n)) {
            const entera = n === abiertas;
            if (a[0] === "f") { r.push({ jugadas: [{ de, n, a }], peso: entera && c.tapadas ? 90 : 50 }); continue; }
            // Mover la columna entera destapa una carta o deja un hueco para un rey; mover una parte solo sirve si la que queda sube.
            if (entera) { if (c.tapadas) r.push({ jugadas: [{ de, n, a }], peso: 80 + c.tapadas }); else if (hayRey(m)) r.push({ jugadas: [{ de, n, a }], peso: 40 }); }
            else { const queda = c.cartas.at(-n - 1)!; if (m.montones[pinta(queda)] === valor(queda) - 1) r.push({ jugadas: [{ de, n, a }], peso: 45 }); }
        }
    }
    // El mazo: cada carta que alguna vuelta deja arriba, con lo que hay que sacar para llegar a ella.
    let v = m; const antes: Jugada[] = [], vistas = new Set<number>();
    for (let k = 0; k < 60; k++) {
        const c = v.pozo.at(-1);
        if (c !== undefined && !vistas.has(c)) { vistas.add(c); for (const a of destinos(v, "p", 1)) r.push({ jugadas: [...antes, { de: "p", n: 1, a }], peso: (a[0] === "f" ? 48 : valor(c) === 13 ? 42 : 30) - antes.length * 0.4 }); }
        if (!puede(v, "m") || (!v.mazo.length && k > 0 && antes.length > (m.mazo.length + m.pozo.length) / m.saca + 2)) break;
        v = jugar(v, "m"); antes.push("m");
    }
    // Bajar una carta de su montón, solo si algo del mazo o de una columna puede apoyarse en ella.
    for (let p = 0; p < 4; p++) for (const a of destinos(m, `f${p}`, 1)) {
        const c = p * 13 + m.montones[p]! - 1; if (valor(c) < 3) continue;
        const apoya = m.columnas.some((x, i) => `c${i}` !== a && x.cartas.length > x.tapadas && calza(x.cartas[x.tapadas]!, c)) || vistasSirven(vistas, c);
        if (apoya) r.push({ jugadas: [{ de: `f${p}`, n: 1, a }], peso: 5 });
    }
    return r.sort((a, b) => b.peso - a.peso);
}
const hayRey = (m: Mesa) => m.columnas.some((c) => c.tapadas > 0 && valor(c.cartas[c.tapadas]!) === 13) || [...m.mazo, ...m.pozo].some((c) => valor(c) === 13);
const vistasSirven = (v: ReadonlySet<number>, sobre: number) => { for (const c of v) if (calza(c, sobre)) return true; return false; };

/** Las jugadas para ganar, o null si no se encontró dentro del tope. */
export function resolver(m: Mesa, tope = 20_000): Jugada[] | null {
    const vistas = new Set<string>([llave(m)]), pila: { m: Mesa; por: Jugada[]; faltan: Paso[]; }[] = [{ m, por: [], faltan: pasos(m) }]; let n = 0;
    if (gano(m)) return [];
    while (pila.length) {
        const cima = pila[pila.length - 1]!, p = cima.faltan.shift();
        if (!p) { pila.pop(); continue; }
        if (++n > tope) return null;
        let s = cima.m; for (const j of p.jugadas) s = jugar(s, j);
        if (gano(s)) return [...pila.flatMap((x) => x.por), ...p.jugadas];
        const k = llave(s); if (vistas.has(k)) continue; vistas.add(k);
        pila.push({ m: s, por: p.jugadas, faltan: pasos(s) });
    }
    return null;
}
