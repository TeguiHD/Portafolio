"use client";

import { useId, useState, type ReactNode } from "react";
import { useCopiar } from "@/lib/tools/copiar";
import { Glifo } from "./glifos";
import { leerCodigo, nuevoCodigo, type EstadoSala } from "./sala";

/** Lo que pasa con una sala, en palabras. */
export const SALA: Record<EstadoSala, string> = {
    conectando: "Conectando con la sala", lista: "", "sin-sala": "Esa sala no existe o ya se cerró.", llena: "Esa sala ya está completa.", "otra-pestana": "Esta sala se abrió en otra pestaña.",
    vencida: "La sala se cerró. Crea otra para seguir.", "sin-red": "No se pudo conectar con la sala. Revisa tu conexión e inténtalo de nuevo.",
};
interface Sentados {
    /** Mi puesto (0 creó la sala), quiénes están y cuántos caben. */
    yo: number; estan: number[]; max: number;
    /** Los puestos libres los juega el bot. */
    conBots?: boolean;
    /** Cada persona juega por su cuenta, sin equipos. */
    todosContraTodos?: boolean;
    /** Cómo se llama cada puesto, si lo dijo. */
    nombres?: readonly string[];
}
/** Los puestos de la sala: tú, quien llegó y quien falta. El color es el del equipo. */
export function Puestos({ yo, estan, max, conBots, todosContraTodos, nombres }: Sentados) {
    // Mientras falte gente, late solo el primer puesto libre: es el que se está esperando.
    const espera = Array.from({ length: max }, (_, i) => i).find((i) => !estan.includes(i));
    // Con más de cuatro a la vista van en dos filas: así cada equipo queda en la suya y nadie se sale de la tarjeta.
    const aLaVista = conBots ? max : Math.max(2, estan.length);
    return (
        <ul className="pt-puestos" data-gente={!conBots || undefined} data-dos-filas={aLaVista > 4 || undefined} data-cuatro={aLaVista === 4 || undefined} aria-label="Quiénes están en la sala">
            {Array.from({ length: max }, (_, i) => {
                const esta = estan.includes(i), soy = i === yo;
                return (
                    <li key={`${i}${esta}`} data-vacio={!esta || undefined} data-espera={i === espera || undefined} data-llego={(esta && !soy) || undefined}>
                        <b><Glifo de={esta || !conBots ? "persona" : "bot-medio"} /></b>
                        {soy ? "Tú" : esta ? nombres?.[i] || (max === 2 ? "Tu rival" : todosContraTodos ? `Persona ${i + 1}` : i % 2 === yo % 2 ? "Tu equipo" : "Rival") : conBots || todosContraTodos ? "Libre" : "Falta"}
                    </li>
                );
            })}
        </ul>
    );
}

interface PropsPrevia extends Sentados { estado: EstadoSala | null; /** El código que venía en el enlace, si lo invitaron. */ invitado: string | null; alEntrar(codigo: string, crear: boolean): void; alCompartir(): void; copiado: boolean; alEmpezar(): void; otra?: boolean }
/** Lo que se ve sobre la cancha antes de empezar un partido por enlace: qué falta y el botón que toca. */
export function Previa({ estado, invitado, yo, estan, max, conBots, todosContraTodos, nombres, alEntrar, alCompartir, copiado, alEmpezar, otra }: PropsPrevia) {
    const listos = estan.length > 1, visita = yo > 0;
    if (estado !== "lista") return (
        <div className="pt-previa">
            <p data-larga={(!estado && !invitado) || undefined}>{estado === "conectando" ? "Conectando con la sala" : estado ? SALA[estado] : invitado ? "Te invitaron a jugar" : "Crea una sala y manda el enlace: se juega desde cualquier equipo, sin cuenta."}</p>
            {estado === "conectando" ? null : invitado && !estado ? <button type="button" className="boton lleno" onClick={() => alEntrar(invitado, false)}><Glifo de="empezar" lado={18} />Entrar a jugar</button>
                : <button type="button" className="boton lleno" onClick={() => alEntrar(nuevoCodigo(), true)}><Glifo de="enlace" lado={20} />Crear la sala aquí</button>}
        </div>
    );
    return (
        <div className="pt-previa">
            <Puestos yo={yo} estan={estan} max={max} conBots={conBots} todosContraTodos={todosContraTodos} nombres={nombres} />
            <p role="status">{!listos ? "Esperando a que alguien abra tu enlace" : visita ? (otra ? "Quien creó la sala puede dar la revancha" : "Estás adentro. Empieza quien creó la sala") : max === 2 ? "Llegó tu rival" : `Son ${estan.length}. Pueden empezar o esperar a más`}</p>
            {!listos ? <button type="button" className="boton lleno" onClick={alCompartir}><Glifo de="compartir" lado={20} />{copiado ? "Enlace copiado" : "Mandar el enlace"}</button>
                : visita ? null : <button type="button" className="boton lleno" onClick={alEmpezar}><Glifo de="empezar" lado={18} />{otra ? "La revancha" : "Empezar"}</button>}
        </div>
    );
}

/** Al terminar contra el bot: seguir con una persona. Pasa a jugar por enlace y deja el foco en lo que sigue. */
export function InvitarAlFin({ si, alInvitar }: { si: boolean; alInvitar(): void }) {
    if (!si) return null;
    return <button type="button" className="boton linea pt-invitar" onClick={(e) => { const lugar = e.currentTarget.parentElement; alInvitar(); requestAnimationFrame(() => lugar?.querySelector<HTMLElement>(".pt-previa .boton")?.focus()); }}>Invitar a alguien</button>;
}

/** Cuando no se pudo dibujar en 3D. A veces le falta al navegador y a veces la tarjeta de video estaba ocupada: se puede probar de nuevo. */
export function SinMesa({ alReintentar }: { alReintentar(): void }) {
    return <div className="pt-previa"><p role="alert">No se pudo dibujar la mesa en 3D. Cierra otras pestañas con gráficos y prueba de nuevo.</p><button type="button" className="boton lleno" onClick={alReintentar}>Reintentar</button></div>;
}

/** Compartir el enlace de una sala: la hoja del teléfono si la hay, o copiarlo. */
export function useCompartirSala(juego: string, nombre: string, texto: string, codigo: string, tactil: boolean) {
    const { copiado, fallo, copiar } = useCopiar(), enlace = () => `${location.origin}/juegos/${juego}?sala=${codigo}`;
    const compartir = async () => {
        const url = enlace();
        if (tactil && typeof navigator.share === "function") { try { await navigator.share({ title: nombre, text: texto, url }); return; } catch (e) { if ((e as Error).name === "AbortError") return; } }
        void copiar(url, "sala");
    };
    return { copiado: copiado === "sala", fallo: fallo === "sala", enlace, compartir: () => void compartir() };
}

interface Props extends Sentados {
    tactil: boolean; estado: EstadoSala | null; codigo: string; visita: boolean;
    /** El código venía en el enlace: solo falta apretar Entrar. */
    invitado: boolean;
    compartir: ReturnType<typeof useCompartirSala>;
    alEntrar(codigo: string, crear: boolean): void; alSalir(): void;
    /** Qué ven los demás y qué se guarda, si en este juego hay algo que contar. */
    nota?: string;
    /** El juego ya muestra quiénes están. */
    sinPuestos?: boolean;
    /** Cómo va la conexión y otras notas. */
    children: ReactNode;
}
/** Crear una sala, compartir su enlace o entrar con un código: igual en todos los juegos por enlace. */
export function Invitacion({ tactil, estado, codigo, visita, invitado, compartir, alEntrar, alSalir, nota = "No hay chat y nada queda guardado.", sinPuestos, children, ...sentados }: Props) {
    const id = useId(), [escrito, setEscrito] = useState<string | null>(null), [mal, setMal] = useState(false), valor = escrito ?? codigo;
    if (estado === "lista" || estado === "conectando") return (
        <div className="pt-sala">
            {sinPuestos ? null : <Puestos {...sentados} />}
            <p className="pt-codigo"><span>Código de la sala</span> <output>{codigo.slice(0, 3)} {codigo.slice(3)}</output></p>
            <div className="pt-botones">
                {visita ? null : <button type="button" className={`boton ${sentados.estan.length < 2 ? "lleno" : ""}`} onClick={compartir.compartir}><Glifo de={tactil ? "compartir" : "copiar"} lado={19} />{compartir.copiado ? "Enlace copiado" : "Compartir enlace"}</button>}
                <button type="button" className="boton" onClick={alSalir}>Salir de la sala</button>
            </div>
            {compartir.fallo ? <p className="pt-nota" role="status">No se pudo copiar. El enlace es {compartir.enlace()}</p> : children}
        </div>
    );
    return (
        <div className="pt-sala">
            <div className="pt-botones"><button type="button" className="boton lleno" onClick={() => alEntrar(nuevoCodigo(), true)}><Glifo de="enlace" lado={20} />Crear una sala</button></div>
            <form className="pt-entrar" onSubmit={(e) => { e.preventDefault(); const c = leerCodigo(valor); if (c) { setEscrito(null); alEntrar(c, false); } else setMal(true); }}>
                <label htmlFor={id}>{invitado && escrito === null ? "Te invitaron con este código" : "¿Te invitaron? Escribe el código"}</label>
                <div><input id={id} value={valor} onChange={(e) => { setEscrito(e.target.value); setMal(false); }} autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={90} aria-invalid={mal || undefined} aria-describedby={mal ? `${id}-mal` : undefined} /><button type="submit" className="boton">Entrar</button></div>
                {mal ? <p id={`${id}-mal`} className="pt-mal">El código tiene seis letras y números, como K7M 2QX.</p> : estado ? <p className="pt-mal" role="alert">{SALA[estado]}</p> : null}
            </form>
            <p className="pt-nota">Los equipos se conectan directo entre ustedes, así que el navegador de cada uno conoce la dirección IP del otro. {nota}</p>
        </div>
    );
}
