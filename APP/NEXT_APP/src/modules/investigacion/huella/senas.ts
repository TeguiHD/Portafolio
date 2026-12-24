import { azarCon, semillaDe } from "@/modules/juegos/comun/azar";

/** Lo que un navegador deja ver sin pedir permiso, y cómo se compara entre dos ventanas. Aquí va lo que no toca el navegador. */
export interface Sena { id: string; nombre: string; valor: string; /** Qué se puede deducir. */ dice: string }

/** Cuatro letras por seña: alcanzan para saber si cambió, y no para reconstruir el valor. */
export const marca = (valor: string) => (semillaDe(valor) & 0xfffff).toString(32).padStart(4, "0");
export const codigoDe = (senas: readonly Sena[]) => senas.map((s) => marca(s.valor)).join("");
/** El código corto que se muestra: depende de todas las señas. */
export const corto = (codigo: string) => { const a = semillaDe(codigo).toString(16).padStart(8, "0"), b = semillaDe(`${codigo}·`).toString(16).padStart(8, "0"); return `${a.slice(0, 4)} ${a.slice(4)} ${b.slice(0, 4)}`.toUpperCase(); };
/** Las marcas de otra ventana, si el enlace las trae bien escritas. */
export function delEnlace(fragmento: string, cuantas: number): string | null { const m = /^#vuelve=([0-9a-v]+)$/.exec(fragmento); return m && m[1].length === cuantas * 4 ? m[1] : null; }
export interface Comparacion { iguales: number; total: number; cambian: string[] }
export function comparar(antes: string, senas: readonly Sena[]): Comparacion {
    const cambian = senas.filter((s, i) => antes.slice(i * 4, i * 4 + 4) !== marca(s.valor)).map((s) => s.nombre); return { iguales: senas.length - cambian.length, total: senas.length, cambian };
}

/** Un dibujo de huella dactilar que sale del código: el mismo código da siempre el mismo dibujo. */
export function dibujo(codigo: string): string[] {
    const azar = azarCon(semillaDe(codigo)), [cx, cy] = [100 + (azar() - 0.5) * 22, 122 + (azar() - 0.5) * 26], ondas = [0, 1, 2].map((k) => ({ n: 1 + k + Math.floor(azar() * 2), f: azar() * 6.283, a: (0.1 - k * 0.025) * (0.5 + azar()) })), giro = (azar() - 0.5) * 0.9, trazos: string[] = [];
    for (let k = 1; k <= 13; k++) {
        const base = k * 7.4; let d = "", abierto = false; const corta = azar() * 6.283, largo = k > 2 ? 0.18 + azar() * 0.42 : 0, corta2 = azar() * 6.283, largo2 = k > 5 ? 0.1 + azar() * 0.25 : 0;
        for (let i = 0; i <= 120; i++) {
            const t = (i / 120) * 6.2832, lejos = (c: number, l: number) => { const x = Math.abs(((t - c + 9.4248) % 6.2832) - 3.1416); return x > l / 2; };
            const r = base * (1 + ondas.reduce((s, o) => s + o.a * Math.sin(o.n * t + o.f + k * 0.17), 0)), x = cx + Math.cos(t + giro) * r * 0.86, y = cy + Math.sin(t + giro) * r * 1.16;
            // Dentro del óvalo de la yema, y con los cortes que tiene una huella de verdad.
            const cabe = ((x - 100) / 82) ** 2 + ((y - 125) / 112) ** 2 < 1 && lejos(corta, largo) && lejos(corta2, largo2);
            if (cabe) { d += `${abierto ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`; abierto = true; } else abierto = false;
        }
        if (d) trazos.push(d);
    }
    return trazos;
}

/* ---- El ritmo al escribir ---- */
export const FRASE = "la lluvia moja el techo";
/** El ritmo de una vuelta: cuánto pasa entre una letra y la siguiente, comparado con lo normal de esa misma vuelta. */
export function ritmo(tiempos: readonly number[]): number[] {
    const l = tiempos.slice(1).map((t, i) => Math.log(Math.max(12, Math.min(1500, t - tiempos[i])))), m = l.reduce((a, b) => a + b, 0) / l.length; return l.map((v) => v - m);
}
/** Cuánto se parecen dos vueltas: 1 es el mismo ritmo, 0 es nada en común. */
export function parecido(a: readonly number[], b: readonly number[]): number {
    const s = (x: readonly number[], y: readonly number[]) => x.reduce((t, v, i) => t + v * y[i], 0), n = Math.sqrt(s(a, a) * s(b, b)); return n ? s(a, b) / n : 0;
}
