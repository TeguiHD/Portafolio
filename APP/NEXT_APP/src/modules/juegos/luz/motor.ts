import { azarCon, barajar } from "../comun/azar";

/**
 * Se cortó la luz: una persona está frente al tablero y las demás tienen el manual. Nadie ve lo de los otros, así que hay que
 * hablarse. Todo sale de una semilla: con ella cada equipo arma el mismo manual y los mismos tableros, y por la red solo viaja
 * lo que se va resolviendo.
 */
export const TIPOS = ["tapones", "cables", "citofono", "simbolos", "testigo"] as const;
export type Tipo = (typeof TIPOS)[number];
/** Lo que trae el tablero de cada casa: de a poco, y al final todo junto. */
export const CASAS: readonly (readonly Tipo[])[] = [["tapones", "cables"], ["citofono", "simbolos"], ["testigo", "cables", "tapones"], ["simbolos", "testigo", "citofono"], ["tapones", "citofono", "cables", "simbolos"]];
const SEGUNDOS = [150, 150, 180, 180, 210];
export const RITMOS = [{ valor: "calma", nombre: "Con calma", por: 1.8 }, { valor: "normal", nombre: "Normal", por: 1 }, { valor: "apuro", nombre: "Con apuro", por: 0.7 }] as const;
export type Ritmo = (typeof RITMOS)[number]["valor"];
/** Lo que cuesta equivocarse, en milisegundos. */
export const CASTIGO = 15_000;

export const APARATOS = ["ampolleta", "cocina", "lavadora", "enchufe", "ducha", "timbre", "refrigerador", "tele"] as const;
export type Aparato = (typeof APARATOS)[number];
export const COLORES = ["rojo", "azul", "blanco", "amarillo", "verde", "negro"] as const;
export type Color = (typeof COLORES)[number];
/** Palabras que suenan igual o casi: leerlas en voz alta no basta, hay que deletrear. */
export const PALABRAS = ["allá", "aya", "halla", "haya", "vaya", "valla", "baya", "tuvo", "tubo", "hecho", "echo", "cien", "sien", "casa", "caza", "hola", "ola", "botar", "votar", "voz", "vos", "hasta", "asta"] as const;
const SUENAN: readonly (readonly string[])[] = [["allá", "aya", "halla", "haya"], ["vaya", "valla", "baya"], ["tuvo", "tubo"], ["hecho", "echo"], ["cien", "sien"], ["casa", "caza"], ["hola", "ola"], ["botar", "votar"], ["voz", "vos"], ["hasta", "asta"]];
/** Los signos raros: siete formas con tres marcas. El número dice las dos cosas. */
export const FORMAS = ["luna", "espiral", "gancho", "ola", "casa", "pez", "llave"] as const;
export const MARCAS = ["nada", "punto", "raya"] as const;
export const SIGNOS = FORMAS.length * MARCAS.length;
export const formaDe = (s: number) => FORMAS[Math.floor(s / MARCAS.length)]!;
export const marcaDe = (s: number) => MARCAS[s % MARCAS.length]!;
export const VOLTAJES = [180, 190, 200, 210, 220, 230, 240, 250] as const;

/** Una regla de los cables: si se cumple, dice cuál cortar. */
export type ReglaCable =
    | { si: "varios"; color: Color } | { si: "unico"; color: Color } | { si: "ninguno"; color: Color; corta: number } | { si: "ultimo"; color: Color; corta: number }
    | { si: "par"; corta: number } | { si: "resto"; corta: number };
export interface Manual {
    /** Por aparato: ¿se sube con el medidor par?, ¿e impar? */
    tapones: Record<Aparato, readonly [boolean, boolean]>;
    /** Manda la primera que se cumple. */
    cables: readonly ReglaCable[];
    /** Lo que dice la pantalla → el botón que se aprieta. */
    citofono: Readonly<Record<string, string>>;
    /** Cinco columnas de seis signos: una sola tiene los cuatro del tablero. */
    simbolos: readonly (readonly number[])[];
    /** Cuatro destellos (1 largo, 0 corto) → voltaje. */
    testigo: readonly { destellos: readonly number[]; voltaje: number }[];
}

export function armarManual(semilla: number): Manual {
    const azar = azarCon(semilla ^ 0x5eed), entero = (n: number) => Math.floor(azar() * n);
    // Al menos un aparato que cambia con el medidor y uno que no: si no, el número sobra o confunde siempre.
    const casos = barajar([[true, false], [false, true], [true, true], [false, false], [true, false], [false, true], [true, true], [true, false]] as [boolean, boolean][], azar);
    const tapones = Object.fromEntries(APARATOS.map((a, i) => [a, casos[i]!])) as Record<Aparato, [boolean, boolean]>;
    const colores = barajar([...COLORES], azar), condiciones = barajar<ReglaCable>([
        { si: "varios", color: colores[0]! }, { si: "ninguno", color: colores[1]!, corta: entero(3) }, { si: "ultimo", color: colores[2]!, corta: entero(3) }, { si: "unico", color: colores[3]! },
    ], azar).slice(0, 3);
    const cables: ReglaCable[] = [...condiciones, { si: "par", corta: entero(4) }, { si: "resto", corta: entero(4) }];
    // Cada palabra apunta a otra, nunca a sí misma.
    const orden = barajar([...PALABRAS] as string[], azar), citofono = Object.fromEntries(orden.map((p, i) => [p, orden[(i + 1) % orden.length]!]));
    const simbolos = Array.from({ length: 5 }, () => barajar(Array.from({ length: SIGNOS }, (_, i) => i), azar).slice(0, 6));
    const patrones = barajar(Array.from({ length: 16 }, (_, i) => [3, 2, 1, 0].map((b) => (i >> b) & 1)), azar).slice(0, VOLTAJES.length), volts = barajar([...VOLTAJES] as number[], azar);
    return { tapones, cables, citofono, simbolos, testigo: patrones.map((destellos, i) => ({ destellos, voltaje: volts[i]! })) };
}

export type Modulo =
    | { tipo: "tapones"; aparatos: Aparato[] } | { tipo: "cables"; colores: Color[] } | { tipo: "citofono"; etapas: { pantalla: string; botones: string[] }[] }
    | { tipo: "simbolos"; signos: number[] } | { tipo: "testigo"; destellos: number[] };
export interface Tablero { medidor: string; par: boolean; modulos: Modulo[] }

/** Qué cable manda cortar el manual. */
export function cableCorrecto(reglas: readonly ReglaCable[], colores: readonly Color[], par: boolean): number {
    for (const r of reglas) {
        if (r.si === "resto") return r.corta;
        if (r.si === "par") { if (par) return r.corta; continue; }
        const donde = colores.flatMap((c, i) => (c === r.color ? [i] : []));
        if (r.si === "varios" && donde.length > 1) return donde.at(-1)!;
        if (r.si === "unico" && donde.length === 1) return donde[0]!;
        if (r.si === "ninguno" && !donde.length) return r.corta;
        if (r.si === "ultimo" && colores.at(-1) === r.color) return r.corta;
    }
    throw new Error("la última regla siempre se cumple");
}
export const subenDe = (m: Manual, aparatos: readonly Aparato[], par: boolean): number => aparatos.reduce((n, a, i) => (m.tapones[a][par ? 0 : 1] ? n | (1 << i) : n), 0);
/** En qué orden se aprietan los signos: el de la columna que los tiene todos. */
export function ordenDeSignos(columnas: readonly (readonly number[])[], signos: readonly number[]): number[] | null {
    const c = columnas.filter((x) => signos.every((s) => x.includes(s)));
    return c.length === 1 ? c[0]!.filter((s) => signos.includes(s)) : null;
}
export const voltajeDe = (m: Manual, destellos: readonly number[]) => m.testigo.find((t) => t.destellos.every((d, i) => d === destellos[i]))?.voltaje ?? null;

export function armarTablero(semilla: number, casa: number, intento: number, manual: Manual): Tablero {
    const azar = azarCon((semilla ^ Math.imul(casa + 1, 7919) ^ Math.imul(intento + 1, 104729)) >>> 0), entero = (n: number) => Math.floor(azar() * n);
    const medidor = Array.from({ length: 6 }, () => entero(10)).join(""), par = Number(medidor.at(-1)) % 2 === 0;
    const modulos = CASAS[casa]!.map((tipo): Modulo => {
        if (tipo === "tapones") for (;;) {
            const aparatos = barajar([...APARATOS], azar).slice(0, casa < 2 ? 5 : 6), suben = subenDe(manual, aparatos, par).toString(2).replace(/0/g, "").length;
            if (suben >= 2 && suben < aparatos.length) return { tipo, aparatos };
        }
        if (tipo === "cables") return { tipo, colores: Array.from({ length: casa < 2 ? 4 : 5 }, () => COLORES[entero(COLORES.length)]!) };
        if (tipo === "testigo") return { tipo, destellos: [...manual.testigo[entero(manual.testigo.length)]!.destellos] };
        if (tipo === "simbolos") for (;;) {
            const signos = barajar(barajar([...manual.simbolos[entero(manual.simbolos.length)]!], azar).slice(0, 4), azar);
            if (ordenDeSignos(manual.simbolos, signos)) return { tipo, signos };
        }
        return { tipo: "citofono", etapas: barajar([...PALABRAS] as string[], azar).slice(0, casa < 2 ? 2 : 3).map((pantalla) => {
            // El botón correcto va con los que suenan como él: ahí está la gracia.
            const bien = manual.citofono[pantalla]!, parecidas = SUENAN.find((g) => g.includes(bien))!.filter((p) => p !== bien), otras = barajar((PALABRAS as readonly string[]).filter((p) => p !== bien && !parecidas.includes(p)), azar);
            return { pantalla, botones: barajar([bien, ...parecidas, ...otras].slice(0, 6), azar) };
        }) };
    });
    return { medidor, par, modulos };
}

/** Lo resuelto de cada módulo, en un número: los tapones arriba o los cables cortados (un bit cada uno), o cuántos pasos van. */
export type Avance = readonly number[];
export function listo(m: Modulo, avance: number, t: Tablero, manual: Manual): boolean {
    if (m.tipo === "tapones") return avance === subenDe(manual, m.aparatos, t.par);
    if (m.tipo === "cables") return ((avance >> cableCorrecto(manual.cables, m.colores, t.par)) & 1) === 1;
    if (m.tipo === "citofono") return avance >= m.etapas.length;
    return m.tipo === "simbolos" ? avance >= m.signos.length : avance === 1;
}
export type Efecto = "nada" | "bien" | "chispa";
/** Tocar algo del tablero. `cual` es el tapón, el cable, el botón, el signo o el voltaje. */
export function tocar(t: Tablero, manual: Manual, avance: Avance, modulo: number, cual: number): { avance: Avance; efecto: Efecto } {
    const m = t.modulos[modulo], a = avance[modulo] ?? 0, nada = { avance, efecto: "nada" as const };
    if (!m || !Number.isInteger(cual) || cual < 0 || listo(m, a, t, manual)) return nada;
    const con = (v: number, efecto: Efecto) => ({ avance: avance.map((x, i) => (i === modulo ? v : x)), efecto });
    if (m.tipo === "tapones") {
        if (cual >= m.aparatos.length || (a >> cual) & 1) return nada;
        return (subenDe(manual, m.aparatos, t.par) >> cual) & 1 ? con(a | (1 << cual), "bien") : con(a, "chispa");
    }
    if (m.tipo === "cables") {
        if (cual >= m.colores.length || (a >> cual) & 1) return nada;
        return con(a | (1 << cual), cual === cableCorrecto(manual.cables, m.colores, t.par) ? "bien" : "chispa");
    }
    if (m.tipo === "citofono") { const e = m.etapas[a]!, b = e.botones[cual]; return b === undefined ? nada : b === manual.citofono[e.pantalla] ? con(a + 1, "bien") : con(a, "chispa"); }
    if (m.tipo === "simbolos") {
        const orden = ordenDeSignos(manual.simbolos, m.signos)!, s = m.signos[cual];
        return s === undefined || orden.indexOf(s) < a ? nada : orden[a] === s ? con(a + 1, "bien") : con(a, "chispa");
    }
    return VOLTAJES[cual] === undefined ? nada : VOLTAJES[cual] === voltajeDe(manual, m.destellos) ? con(1, "bien") : con(a, "chispa");
}

export type Fase = "jugando" | "casa" | "tiempo" | "fin";
export interface Partida {
    semilla: number; ritmo: Ritmo; casa: number; intento: number; fase: Fase; avance: Avance;
    /** Milisegundos que quedan en esta casa, y los usados en las ya resueltas. */
    queda: number; usado: number; chispas: number;
}
export const tiempoDe = (casa: number, ritmo: Ritmo) => Math.round(SEGUNDOS[casa]! * RITMOS.find((r) => r.valor === ritmo)!.por) * 1000;
const parado = (casa: number) => CASAS[casa]!.map(() => 0);
export const nuevaPartida = (semilla: number, ritmo: Ritmo): Partida => ({ semilla, ritmo, casa: 0, intento: 0, fase: "jugando", avance: parado(0), queda: tiempoDe(0, ritmo), usado: 0, chispas: 0 });
/** Las dos cosas que se arman con la semilla, para no rehacerlas en cada toque. */
export function armar(p: Pick<Partida, "semilla" | "casa" | "intento">, manual = armarManual(p.semilla)) { return { manual, tablero: armarTablero(p.semilla, p.casa, p.intento, manual) }; }

export function jugar(p: Partida, t: Tablero, manual: Manual, modulo: number, cual: number): { p: Partida; efecto: Efecto } {
    if (p.fase !== "jugando") return { p, efecto: "nada" };
    const { avance, efecto } = tocar(t, manual, p.avance, modulo, cual);
    if (efecto === "nada") return { p, efecto };
    if (efecto === "chispa") return { p: pasar({ ...p, avance, chispas: p.chispas + 1 }, CASTIGO), efecto };
    const todo = t.modulos.every((m, i) => listo(m, avance[i]!, t, manual));
    return { p: todo ? { ...p, avance, usado: p.usado + tiempoDe(p.casa, p.ritmo) - p.queda, fase: p.casa === CASAS.length - 1 ? "fin" : "casa" } : { ...p, avance }, efecto };
}
/** Corre el reloj. */
export function pasar(p: Partida, ms: number): Partida {
    if (p.fase !== "jugando" || ms <= 0) return p;
    const queda = Math.max(0, p.queda - ms);
    return { ...p, queda, fase: queda ? "jugando" : "tiempo" };
}
/** La casa que sigue, o la misma con otro tablero si se acabó el tiempo. */
export function seguir(p: Partida): Partida {
    if (p.fase === "casa") return { ...p, casa: p.casa + 1, intento: 0, fase: "jugando", avance: parado(p.casa + 1), queda: tiempoDe(p.casa + 1, p.ritmo) };
    if (p.fase === "tiempo") return { ...p, intento: p.intento + 1, fase: "jugando", avance: parado(p.casa), queda: tiempoDe(p.casa, p.ritmo) };
    return p;
}

/** A quién le toca el tablero en esta casa: se turnan, y si se acaba el tiempo lo intenta otra persona. */
export function turnoDe(gente: readonly number[], casa: number, intento: number): number {
    const orden = [...gente].sort((a, b) => a - b);
    return orden[(casa + intento) % orden.length]!;
}
/** Qué hojas del manual le tocan a cada uno de los demás. A solas, la misma persona tiene el tablero y todas las hojas. */
export function hojasDe(gente: readonly number[], tablero: number, casa: number): Map<number, Tipo[]> {
    const lectores = gente.length > 1 ? [...gente].filter((g) => g !== tablero).sort((a, b) => a - b) : [...gente], hojas = new Map(lectores.map((l) => [l, [] as Tipo[]]));
    CASAS[casa]!.forEach((t, i) => hojas.get(lectores[i % lectores.length]!)!.push(t));
    return hojas;
}
