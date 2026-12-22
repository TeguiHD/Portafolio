"use client";

import { useId, useState, type ReactNode } from "react";
import { useCopiar } from "@/lib/tools/copiar";
import { leerCodigo, nuevoCodigo, type EstadoSala } from "./sala";

/** Lo que pasa con una sala, en palabras. */
export const SALA: Record<EstadoSala, string> = {
    conectando: "Conectando con la sala", lista: "", "sin-sala": "Esa sala no existe o ya se cerró.", llena: "Esa sala ya está completa.", "otra-pestana": "Esta sala se abrió en otra pestaña.",
    vencida: "La sala se cerró. Crea otra para seguir.", "sin-red": "No se pudo conectar con la sala. Revisa tu conexión e inténtalo de nuevo.",
};
interface Props {
    /** El slug del juego, y con qué texto se invita al compartir. */
    juego: string; nombre: string; texto: string; tactil: boolean;
    estado: EstadoSala | null; codigo: string; visita: boolean;
    /** El código venía en el enlace: solo falta apretar Entrar. */
    invitado: boolean;
    alEntrar(codigo: string, crear: boolean): void; alSalir(): void;
    /** Quiénes están y cómo va la conexión. */
    children: ReactNode;
}
/** Crear una sala, compartir su enlace o entrar con un código: igual en todos los juegos por enlace. */
export function Invitacion({ juego, nombre, texto, tactil, estado, codigo, visita, invitado, alEntrar, alSalir, children }: Props) {
    const { copiado, fallo, copiar } = useCopiar(), id = useId();
    const [escrito, setEscrito] = useState<string | null>(null), [mal, setMal] = useState(false), valor = escrito ?? codigo;
    const enlace = () => `${location.origin}/juegos/${juego}?sala=${codigo}`;
    const compartir = async () => {
        const url = enlace();
        if (tactil && typeof navigator.share === "function") { try { await navigator.share({ title: nombre, text: texto, url }); return; } catch (e) { if ((e as Error).name === "AbortError") return; } }
        void copiar(url, "sala");
    };
    if (estado === "lista" || estado === "conectando") return (
        <div className="pt-sala">
            <p className="pt-codigo"><span>Código</span> <output>{codigo.slice(0, 3)} {codigo.slice(3)}</output></p>
            <div className="pt-botones">
                {visita ? null : <button type="button" className="boton lleno" onClick={() => void compartir()}>{copiado === "sala" ? "Enlace copiado" : "Compartir enlace"}</button>}
                <button type="button" className="boton" onClick={alSalir}>Salir de la sala</button>
            </div>
            {fallo === "sala" ? <p className="pt-nota" role="status">No se pudo copiar. El enlace es {enlace()}</p> : children}
        </div>
    );
    return (
        <div className="pt-sala">
            <button type="button" className="boton lleno" onClick={() => alEntrar(nuevoCodigo(), true)}>Crear una sala</button>
            <form onSubmit={(e) => { e.preventDefault(); const c = leerCodigo(valor); if (c) { setEscrito(null); alEntrar(c, false); } else setMal(true); }}>
                <label htmlFor={id}>{invitado && escrito === null ? "Te invitaron con este código" : "¿Te invitaron? Escribe el código"}</label>
                <div><input id={id} value={valor} onChange={(e) => { setEscrito(e.target.value); setMal(false); }} autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={90} aria-invalid={mal || undefined} aria-describedby={mal ? `${id}-mal` : undefined} /><button type="submit" className="boton">Entrar</button></div>
                {mal ? <p id={`${id}-mal`} className="pt-mal">El código tiene seis letras y números, como K7M 2QX.</p> : estado ? <p className="pt-mal" role="alert">{SALA[estado]}</p> : null}
            </form>
            <p className="pt-nota">Los equipos se conectan directo entre ustedes, así que el navegador de cada uno conoce la dirección IP del otro. No hay chat y nada queda guardado.</p>
        </div>
    );
}
/** ¿Es un teléfono? Ahí los juegos de cancha o mesa llenan la pantalla al empezar. */
export const esTelefono = () => matchMedia("(pointer: coarse) and (max-width: 900px), (pointer: coarse) and (max-height: 500px)").matches;
