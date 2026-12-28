// «Subtitula»: de lo que devuelve el modelo al texto que se lee. Sin nada del navegador, para poder probarlo solo.
//
// El modelo trabaja en cuadros de 40 ms. En cada cuadro propone una sílaba o «nada»; las sílabas seguidas forman las palabras, y una
// segunda pasada, que va unas 16 sílabas atrás, les pone mayúsculas, comas y puntos y corrige las que salieron mal.

/** Muestras por cuadro, a 16.000 por segundo; cuadros que quedan firmes en cada paso; muestras que mira de una vez. */
export const CUADRO = 640, FIRMES = 16, VENTANA = 24_960, PASO = CUADRO * FIRMES;
/** Cuadros sin una sílaba nueva para dar por terminado un párrafo: dos segundos. */
export const CALLADO = 50;
const NADA = 256, RELLENO = 256, SIN_PAUSA = 9, POR_TANDA = 16, ATRASO = 16;

/** Cuánto silencio hubo antes de una sílaba, en potencias de dos: 0, 1, 2–3, 4–7… hasta 128 cuadros o más. */
export const pausa = (cuadros) => (cuadros < 1 ? 0 : Math.min(8, 1 + Math.floor(Math.log2(cuadros))));

/** La opción con más puntaje de cada cuadro. */
export function mejores(puntajes, cuadros, opciones = puntajes.length / FIRMES) {
    const sale = new Int32Array(cuadros);
    for (let c = 0; c < cuadros; c++) {
        let m = 0, v = -Infinity;
        for (let i = 0, d = c * opciones; i < opciones; i++) if (puntajes[d + i] > v) { v = puntajes[d + i]; m = i; }
        sale[c] = m;
    }
    return sale;
}

/** Junta los cuadros en sílabas: cada una lleva el promedio de lo que el modelo «oyó» mientras duró y el silencio que tuvo antes. */
export class Silabas {
    constructor(ancho) { this.ancho = ancho; this.listas = []; this.abierta = null; this.anterior = -1; this.silencio = 0; }
    pasar(ids, oido) {
        for (let c = 0; c < ids.length; c++) {
            const id = ids[c], nueva = id !== NADA && id !== this.anterior;
            if (nueva) { this.cerrar(); this.abierta = { id, suma: new Float64Array(this.ancho), cuadros: 0, silencio: this.silencio }; this.silencio = 0; }
            if (this.abierta) { const s = this.abierta.suma, d = c * this.ancho; for (let i = 0; i < this.ancho; i++) s[i] += oido[d + i]; this.abierta.cuadros++; }
            if (id === NADA) this.silencio++;
            this.anterior = id;
        }
    }
    cerrar() {
        const a = this.abierta; if (!a) return;
        this.listas.push({ id: a.id, oido: Float32Array.from(a.suma, (v) => v / a.cuadros), pausa: pausa(a.silencio) }); this.abierta = null;
    }
    /** Lo que pide la segunda pasada: un bloque de 16, con relleno si faltan. */
    bloque(n) {
        const ids = new BigInt64Array(POR_TANDA).fill(BigInt(RELLENO)), pausas = new BigInt64Array(POR_TANDA).fill(BigInt(SIN_PAUSA)), oido = new Float32Array(POR_TANDA * this.ancho);
        for (let i = 0; i < n; i++) { const s = this.listas[i]; ids[i] = BigInt(s.id); pausas[i] = BigInt(s.pausa); oido.set(s.oido, i * this.ancho); }
        return { ids, pausas, oido };
    }
}

/** Qué parte de lo que devuelve la segunda pasada vale: al principio salen casilleros de antes de que alguien hablara. */
export const validos = (pasadas) => Math.min(2 * POR_TANDA, Math.max(0, 2 * (ATRASO - pasadas)));
export const validosCola = (pasadas, quedan) => [Math.max(0, 2 * (ATRASO - pasadas)), 2 * ATRASO + 2 * quedan + 1];

/**
 * Los casilleros hechos texto. `v` trae las piezas y qué número significa mayúscula, sigla, punto, coma y pregunta. Las palabras que
 * terminan de llegar no se vuelven a escribir: por eso se guarda dónde iba.
 */
export class Escrito {
    constructor(v) { this.v = v; this.palabras = []; this.forma = ""; this.previo = -1; }
    copia() { const e = new Escrito(this.v); e.palabras = this.palabras.map((p) => ({ ...p })); e.forma = this.forma; e.previo = this.previo; return e; }
    pasar(casilleros) {
        const { piezas, nada, signos } = this.v;
        for (const x of casilleros) {
            const c = Number(x); if (c === this.previo) continue; this.previo = c;
            if (c === nada) continue;
            const signo = signos[c], ultima = this.palabras.at(-1);
            if (signo === "Aa" || signo === "AA") this.forma = signo;
            else if (signo) { if (ultima) ultima.cierre = signo; }
            else if (piezas[c]) {
                if (!ultima || piezas[c].startsWith(" ")) { this.palabras.push({ letras: piezas[c].trimStart(), forma: this.forma, cierre: "" }); this.forma = ""; }
                else ultima.letras += piezas[c];
            }
        }
        return this;
    }
    texto() {
        let empieza = true; const sale = [];
        for (const { letras, forma, cierre } of this.palabras) {
            if (!letras) continue;
            sale.push((forma === "AA" ? letras.toLocaleUpperCase("es") : forma === "Aa" || empieza ? letras[0].toLocaleUpperCase("es") + letras.slice(1) : letras) + cierre);
            empieza = cierre === "." || cierre === "?";
        }
        return conApertura(sale.join(" "));
    }
}

/** El modelo solo cierra las preguntas. La apertura va donde empieza la pregunta: en la muletilla del final («¿no?», «¿cierto?»), tras la coma si lo que sigue parte con una palabra de pregunta y, si no, al inicio de la frase. */
const MULETILLA = /^(?:no|sí|ya|cierto|verdad|cachái|o no|no es cierto|no es verdad|te parece|me explico|se entiende|dale|bueno)\?$/iu;
const PREGUNTA = /^(?:(?:y|pero|entonces|o) )?(?:a |de |en |con |por |para |desde |hasta )?(?:qué|quién(?:es)?|cómo|cuándo|dónde|cuál(?:es)?|cuánt[oa]s?|por qué)(?!\p{L})/iu;
export function conApertura(texto) {
    return texto.replace(/[^.?]+\?/g, (frase) => {
        const inicio = frase.match(/^\s*/)[0].length, f = frase.slice(inicio), partes = f.split(/(?<=,) /);
        const ultima = partes.length - 1, k = MULETILLA.test(partes[ultima]) ? ultima : partes.findLastIndex((p) => PREGUNTA.test(p));
        if (k <= 0) return `${frase.slice(0, inicio)}¿${f}`;
        return `${frase.slice(0, inicio)}${partes.slice(0, k).join(" ")} ¿${partes.slice(k).join(" ")}`;
    });
}
