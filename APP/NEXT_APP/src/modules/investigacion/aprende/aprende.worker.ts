import { azarCon } from "@/modules/juegos/comun/azar";
import { plano } from "./plano";
import { HITOS, TOPE, type AlTaller, type DelTaller, type Salida, type Version } from "./protocolo";
import { crearModelo, escribir, lote, paso, perdida, probabilidades, type Modelo } from "./red";
import { alfabeto, partir } from "./textos";

/** Entrena en su propio hilo, por tandas cortas: entre una y otra atiende lo que pida la página. */
const decir = (m: DelTaller) => postMessage(m), LOTE = 12, RITMO = 0.006, TANDA_MS = 45, AVISO_MS = 180;
interface Curso { m: Modelo; abc: string[]; entrena: number[][]; prueba: number[][]; vistos: Set<string>; largo: number; azar: () => number; suave: number; mejor: { paso: number; e: number; pesos: Float32Array }; anda: boolean; aviso: number; desde: number; pasosDesde: number }
let c: Curso | null = null, reloj = 0;

const conVersion = <T>(k: Curso, v: Version, fn: () => T): T => { if (v === "ahora" || !k.mejor.paso) return fn(); const de = k.m.pesos; k.m.pesos = k.mejor.pesos; try { return fn(); } finally { k.m.pesos = de; } };
const salidas = (k: Curso, n: number, antes = "", temperatura = 0.8): Salida[] => Array.from({ length: n }, () => { const texto = escribir(k.m, k.abc, antes, temperatura, k.azar).trim(); return { texto, real: k.vistos.has(texto) }; });
const enPrueba = (k: Curso) => perdida(k.m, lote(k.prueba.slice(0, 40), k.largo), false);

function avisar(k: Curso, hito: boolean) {
    const e = enPrueba(k), n = k.m.pasos; if (n && e < k.mejor.e) k.mejor = { paso: n, e, pesos: k.m.pesos.slice() };
    const ahora = performance.now(), porSegundo = ((n - k.pasosDesde) * 1000) / Math.max(1, ahora - k.desde); k.desde = ahora; k.pasosDesde = n; k.aviso = ahora;
    decir({ t: "avance", paso: n, duda: [Math.exp(k.suave), Math.exp(e)], mejor: k.mejor.paso, salidas: salidas(k, 5), mapa: plano(k.m.pesos.subarray(0, k.abc.length * k.m.forma.ancho), k.abc.length, k.m.forma.ancho), hito, porSegundo, termino: n >= TOPE });
}
function tanda() {
    const k = c; if (!k?.anda) return; const t0 = performance.now(); let espera = 0;
    while (performance.now() - t0 < TANDA_MS) {
        const n = k.m.pasos, e = paso(k.m, lote(Array.from({ length: LOTE }, () => k.entrena[Math.floor(k.azar() * k.entrena.length)]), k.largo), RITMO * Math.min(1, (n + 1) / 40) * (n > 2000 ? 0.5 : 1)); k.suave += (e - k.suave) * (n < 60 ? 0.2 : 0.04);
        if (HITOS.includes(k.m.pasos)) avisar(k, true);
        if (k.m.pasos >= TOPE) { k.anda = false; return; }
        // Los primeros pasos van despacio: es donde más cambia y se alcanza a ver.
        if (k.m.pasos < 100) { espera = Math.max(0, 30 - (performance.now() - t0)); break; }
    }
    if (performance.now() - k.aviso > AVISO_MS) avisar(k, false);
    reloj = self.setTimeout(tanda, espera);
}

onmessage = ({ data: m }: MessageEvent<AlTaller>) => {
    if (m.t === "empieza") {
        clearTimeout(reloj); const abc = alfabeto(m.lineas), azar = azarCon(m.semilla), { entrena, prueba } = partir(m.lineas, abc, azarCon(m.semilla + 1)), ancho = 32;
        const modelo = crearModelo({ letras: abc.length, largo: m.largo, ancho, cabezas: 4, capas: 1 }, azar), ahora = performance.now();
        c = { m: modelo, abc, entrena, prueba, vistos: new Set(m.lineas), largo: m.largo, azar, suave: Math.log(abc.length), mejor: { paso: 0, e: 1e9, pesos: modelo.pesos.slice() }, anda: true, aviso: ahora, desde: ahora, pasosDesde: 0 };
        decir({ t: "listo", abc, pesos: modelo.pesos.length, entrena: entrena.length, prueba: prueba.length }); avisar(c, true); reloj = self.setTimeout(tanda, 500); return;
    }
    const k = c; if (!k) return;
    if (m.t === "pausa") { k.anda = false; clearTimeout(reloj); avisar(k, false); }
    else if (m.t === "sigue") { if (!k.anda && k.m.pasos < TOPE) { k.anda = true; k.desde = performance.now(); tanda(); } }
    else if (m.t === "escribe") decir({ t: "escrito", id: m.id, salidas: conVersion(k, m.version, () => salidas(k, m.cuantos, m.antes, m.temperatura)) });
    else conVersion(k, m.version, () => {
        const van = [...m.antes.toLowerCase()].map((x) => k.abc.indexOf(x)).filter((i) => i > 0), p = probabilidades(k.m, van, m.temperatura), cabezas = k.m.atencion().map((h) => h[h.length - 1]);
        // Lo que mira la última letra, en promedio entre las cuatro cabezas. La primera es el borde.
        const mira = cabezas[0].map((_, i) => cabezas.reduce((s, h) => s + h[i], 0) / cabezas.length);
        decir({ t: "sigue", id: m.id, letras: p.map((v, i) => ({ letra: k.abc[i], p: v })).sort((a, b) => b.p - a.p).slice(0, 8), mira });
    });
};
