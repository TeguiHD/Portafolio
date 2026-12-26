/**
 * Lo que «Trino» hace con el audio antes y después del modelo (BirdNET+ V3, podado a las aves y anfibios de Chile, en
 * public/ia/trino.worker.js). Sin DOM: lo usan el componente y sus pruebas. Las cifras salen de scripts/modelos/trino-medir.py.
 */
export const HZ = 32000;
/** El modelo escucha de a 3 segundos, cada segundo y medio; en un audio largo, uno detrás de otro. */
export const VENTANA = 3 * HZ;
export const SALTO = VENTANA / 2, LARGO_S = 180;
export const MAX_S = 600;
/** Una ventana cuyo máximo no llega a esto (unos −50 dB) es silencio. */
const SILENCIO = 0.003;
/** Las especies con menos registros que esto en la zona parten con un puntaje menor. Lo común no se premia: en la medición, empeoraba. */
const FRENO = 0.7, POCOS = 20, RARA = 20;
/** De puntaje a seguridad: de cada cien veces que da un puntaje así, en cuántas es esa especie. */
const CALCE = { a: 0.783, b: -0.265 };
/** Desde qué seguridad se da por oída, y desde cuál se menciona. */
export const OIDA = 0.5, MENCION = 0.1;

export interface DatosAves {
    regiones: string[];
    /** n: nombre científico; c: nombre común; t: registros en Chile; r: por región, en el orden de `regiones`; a: anfibio. */
    especies: { n: string; c: string; t: number; r: number[]; a?: 1 }[];
    /** Los sonidos que no son animales silvestres (voz, perro, lluvia...), en el orden de sus salidas, después de las especies. */
    sonidos: string[];
}
export interface Tramo { desde: number; hasta: number }
export interface Especie { i: number; nombre: string; cientifico: string; p: number; anfibio: boolean; /** Casi no hay registros suyos en la región elegida, o en Chile. */ rara: boolean; tramos: Tramo[] }
export interface Lectura {
    /** Las que se oyen, de la más a la menos segura. */
    oidas: Especie[];
    /** Las que siguen: no alcanzan, pero se parecen. */
    otras: Especie[];
    /** El sonido que más se oye, si se oye alguno (voz, tráfico, lluvia...). */
    sonido: string | null;
}

export const saltoDe = (segundos: number) => (segundos > LARGO_S ? VENTANA : SALTO);

/**
 * Desde qué segundo escucha el modelo cada vez, sin los trozos que son silencio. El audio va tal cual: a este modelo no hay que subirle
 * el volumen. El último trozo se corre hacia atrás, para que el final también se escuche entero.
 */
export function ventanas(audio: Float32Array, salto = saltoDe(audio.length / HZ)): number[] {
    const fin = Math.max(0, audio.length - VENTANA), desdes: number[] = []; for (let de = 0; de < fin; de += salto) desdes.push(de); desdes.push(fin);
    return desdes.filter((de) => audio.subarray(de, de + VENTANA).some((x) => Math.abs(x) >= SILENCIO)).map((de) => de / HZ);
}

/** Cuánto se le descuenta a cada especie por haberse visto poco, en la región o en todo Chile. */
export function freno(d: DatosAves, region: number | null): Float32Array {
    return Float32Array.from(d.especies, (e) => FRENO * Math.min(0, Math.log(((region === null ? e.t : e.r[region] ?? 0) + 1) / (region === null ? POCOS : POCOS / 4))));
}
export const seguridad = (puntaje: number) => 1 / (1 + Math.exp(-(CALCE.a * puntaje + CALCE.b)));
export const confianza = (p: number) => (p >= 0.9 ? "Casi seguro" : p >= 0.7 ? "Muy probable" : p >= OIDA ? "Probable" : "Puede ser");

/** De los puntajes del modelo (uno por ventana) a las especies que se oyen, en qué tramos, y el sonido de fondo. */
export function leer(puntajes: Float32Array[], d: DatosAves, region: number | null, desdes: number[]): Lectura {
    const nb = d.especies.length, pr = freno(d, region), V = VENTANA / HZ, todas: Especie[] = [];
    for (let i = 0; i < nb; i++) {
        const alto = puntajes.map((l) => l[i]).sort((a, b) => b - a), p = seguridad(juntar(alto) + pr[i]);
        if (p < MENCION / 2) continue;
        const tramos: Tramo[] = [];
        puntajes.forEach((l, k) => {
            if (seguridad(l[i] + pr[i]) < Math.min(OIDA, p * 0.8)) return;
            const u = tramos.at(-1); if (u && desdes[k] <= u.hasta + 0.01) u.hasta = desdes[k] + V; else tramos.push({ desde: desdes[k], hasta: desdes[k] + V });
        });
        const e = d.especies[i]; todas.push({ i, nombre: e.c || e.n, cientifico: e.n, p, anfibio: !!e.a, rara: region === null ? e.t < RARA : (e.r[region] ?? 0) < RARA / 4, tramos });
    }
    todas.sort((a, b) => b.p - a.p);
    let sonido = -1, mejor = 0; for (const l of puntajes) for (let j = 0; j < d.sonidos.length; j++) if (l[nb + j] > mejor) { mejor = l[nb + j]; sonido = j; }
    return { oidas: todas.filter((e) => e.p >= OIDA), otras: todas.filter((e) => e.p < OIDA).slice(0, 5), sonido: sonido >= 0 ? d.sonidos[sonido] : null };
}
/** Un solo puntaje de las seis ventanas más altas: cuenta más la mejor, y suma que se repita. Una sola puede ser casualidad. */
export function juntar(deMayorAMenor: number[]): number {
    const m = deMayorAMenor[0]; return m + Math.log(deMayorAMenor.slice(0, 6).reduce((s, x) => s + Math.exp(x - m), 0) / 6);
}
const csv = (c: string) => (/[;"\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c), hms = (s: number) => [s / 3600, (s % 3600) / 60, s % 60].map((x) => String(Math.floor(x)).padStart(2, "0")).join(":");
/** Un renglón por cada vez que canta, con punto y coma, como la espera Excel en español. */
export function aLista(oidas: Especie[]): string {
    const f = oidas.flatMap((e) => e.tramos.map((t) => ({ t: t.desde, r: [e.nombre, e.cientifico, hms(t.desde), hms(t.hasta), `${Math.round(e.p * 100)}`] }))).sort((a, b) => a.t - b.t).map((x) => x.r);
    return `\uFEFF${[["Especie", "Nombre científico", "Desde", "Hasta", "Seguridad (%)"], ...f].map((r) => r.map(csv).join(";")).join("\r\n")}\r\n`;
}
