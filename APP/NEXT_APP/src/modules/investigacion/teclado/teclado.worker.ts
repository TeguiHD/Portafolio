import { abrirGz } from "@/lib/abrir-gz";
import { aprender, calza, conBlanco, fuerza, oir, type Aprendido, type Tecleo } from "./ataque";
import { abrir, type Idioma } from "./idioma";
import { golpes } from "./senal";

/** Aprende tus teclas y después adivina, en otro hilo. Con ruido, el ruido suena también mientras aprende: es lo que oiría quien te graba. */
export type AlHilo = { t: "aprende"; audio: Float32Array; teclas: Tecleo[] } | { t: "oye"; id: number; audio?: Float32Array; db: number | null };
export type DelHilo = { t: "aprendido"; pico: number; segundo: number } | { t: "oido"; id: number; teclas: Tecleo[] } | { t: "falla" };

let clase: Float32Array | null = null, teclas: Tecleo[] = [], energia = 0, prueba: Float32Array = new Float32Array(0), idioma: Promise<Idioma> | null = null; const modelos = new Map<number | null, Aprendido>();
const di = (m: DelHilo) => self.postMessage(m), conRuido = (x: Float32Array, db: number | null, semilla: number) => (db === null ? x : conBlanco(x, energia, db, semilla));
const modelo = (db: number | null) => { let m = modelos.get(db); if (!m) { m = aprender(conRuido(clase!, db, 7), teclas); modelos.set(db, m); } return m; };

self.onmessage = async ({ data: m }: MessageEvent<AlHilo>) => {
    try {
        idioma ??= abrirGz("/investigacion/teclado-es.bin.gz").then(abrir); idioma.catch(() => { idioma = null; });
        if (m.t === "aprende") {
            // El reloj del micrófono va un poco atrás del de las teclas: se busca el calce, como en la medición.
            const c = calza(golpes(m.audio).g, m.teclas.map((q) => q.t), -600, 1200); modelos.clear(); clase = m.audio; teclas = m.teclas.map((q) => ({ t: q.t + c.ms, k: q.k })).filter((q) => q.t > 40 && q.t < m.audio.length / 24 - 100); energia = fuerza(clase, teclas.map((q) => q.t));
            if (c.pico > 0.4 && c.pico > 1.5 * c.segundo) modelo(null); di({ t: "aprendido", pico: c.pico, segundo: c.segundo });
        } else { if (m.audio) prueba = m.audio; const a = modelo(m.db); di({ t: "oido", id: m.id, teclas: oir(conRuido(prueba, m.db, 8), a, await idioma) }); }
    } catch { di({ t: "falla" }); }
};
