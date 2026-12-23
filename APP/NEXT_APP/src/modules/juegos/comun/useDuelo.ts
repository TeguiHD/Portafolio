"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { SlugJuego } from "@/lib/juegos";
import { desempacar, empacar, fundir, LARGO_MAX, otroLado, type Comun, type Contra, type Lado } from "./duelo";
import { useCompartirSala } from "./Invitacion";
import type { Cuenta, Resultado } from "./marcador";
import { abrirSala, leerCodigo, type EstadoSala, type Sala } from "./sala";

/**
 * Un juego de tablero por enlace. El juego pone sus reglas; aquí está la sala, la partida que comparten los dos lados
 * (duelo.ts) y su repetición hasta que el otro la tiene. Letras: P trae la partida y pide respuesta, p solo responde y R pide
 * la revancha.
 */
interface Opciones {
    slug: SlugJuego; nombre: string;
    /** El mensaje que acompaña al enlace. */
    invita: string;
    contra: Contra;
    /** La variante con que se abre la próxima partida. */
    modo?: string;
    /** La partida en curso terminó según las reglas del juego. */
    terminada: boolean;
    /** ¿Son jugadas posibles, en ese orden? */
    vale(e: Comun): boolean;
    /** Mostrar esta partida. Si solo se agregó una jugada, `ultima` lo dice y se puede animar. */
    alPoner(e: Comun, ultima: boolean): void;
    alRendirse(quien: Lado): void;
    /** Alguien llegó con un enlace de invitación. */
    alInvitar(): void;
}
const REPITE_MS = 1200;
/** El código de sala que trae la dirección, si alguien llegó invitado. */
export const codigoInvitado = (): string | null => leerCodigo(new URLSearchParams(location.search).get("sala") ?? "");
const CERO: Cuenta = { ganadas: 0, perdidas: 0, empates: 0 };

export function useDuelo(o: Opciones) {
    const [red, setRed] = useState<{ estado: EstadoSala; yo: number; estan: number[] } | null>(null), [codigo, setCodigo] = useState(""), [invitado, setInvitado] = useState(false);
    const [comun, setComun] = useState<Comun | null>(null), [tanteo, setTanteo] = useState<Cuenta>(CERO), [tactil, setTactil] = useState(false), [pedida, setPedida] = useState(false);
    const x = useRef({ sala: null as Sala | null, mia: null as Comun | null, pendiente: false, pide: false, contada: 0, titulo: null as string | null }).current;
    const op = useRef(o);
    useLayoutEffect(() => { op.current = o; });
    const compartir = useCompartirSala(o.slug, o.nombre, o.invita, codigo, tactil);

    const guardar = useCallback((e: Comun | null) => { x.mia = e; setComun(e); }, [x]);
    const mandar = useCallback((letra: "P" | "p") => {
        if (!x.mia || x.sala?.estado !== "lista") return;
        const t = letra + empacar(x.mia); if (t.length <= LARGO_MAX) x.sala.enviar(t);
    }, [x]);
    /** Algo cambió de este lado: se manda ya y se repite hasta que el otro conteste que lo tiene. */
    const avisar = useCallback(() => { x.pendiente = true; mandar("P"); }, [mandar, x]);
    const conectada = red?.estado === "lista";
    useEffect(() => {
        if (!conectada) return;
        const id = setInterval(() => { if ((x.sala?.estan.size ?? 0) < 2) return; if (x.pendiente) mandar("P"); if (x.pide) x.sala!.enviar("R"); }, REPITE_MS);
        return () => clearInterval(id);
    }, [conectada, mandar, x]);

    const abrir = useCallback(() => {
        const e: Comun = { n: Math.max((x.mia?.n ?? 0) + 1, Math.floor(Date.now() / 1000)), abre: x.mia ? otroLado(x.mia.abre) : 0, modo: op.current.modo ?? "", rinde: null, jugadas: [] };
        guardar(e); op.current.alPoner(e, false); avisar();
    }, [avisar, guardar, x]);

    /** Con la pestaña de atrás, el título avisa que ya toca. */
    const llamar = useCallback(() => {
        if (!document.hidden || x.titulo !== null) return;
        x.titulo = document.title; document.title = `Te toca: ${op.current.nombre}`;
        const volver = () => { if (document.hidden) return; document.removeEventListener("visibilitychange", volver); if (x.titulo !== null) document.title = x.titulo; x.titulo = null; };
        document.addEventListener("visibilitychange", volver);
    }, [x]);

    const recibir = useCallback((de: number, t: string) => {
        const s = x.sala; if (!s || (s.yo === 0) === (de === 0)) return;
        const yo: Lado = s.yo === 0 ? 0 : 1;
        if (t === "R") { if (yo === 0 && x.mia && (op.current.terminada || x.mia.rinde !== null)) abrir(); return; }
        const suya = t[0] === "P" || t[0] === "p" ? desempacar(t.slice(1)) : null; if (!suya) return;
        const antes = x.mia, { queda, leFalta } = fundir(antes, suya, yo);
        if (queda !== antes) {
            if (!op.current.vale(queda)) return;
            guardar(queda); if (queda.n !== antes?.n) { x.pide = false; setPedida(false); }
            const sigue = antes?.n === queda.n, una = sigue && queda.jugadas.length === antes!.jugadas.length + 1;
            if (!sigue || queda.jugadas !== antes!.jugadas) { op.current.alPoner(queda, una); llamar(); }
            if (queda.rinde !== null && (!sigue || antes!.rinde === null)) op.current.alRendirse(queda.rinde);
        }
        if (!leFalta) x.pendiente = false;
        // A quien pregunta se le contesta siempre; a quien contesta, solo si todavía le falta algo.
        if (t[0] === "P") mandar("p"); else if (leFalta) avisar();
    }, [abrir, avisar, guardar, llamar, mandar, x]);

    const salir = useCallback(() => {
        x.sala?.cerrar(); x.sala = null; x.pendiente = x.pide = false; x.contada = 0; guardar(null); setRed(null); setTanteo(CERO); setPedida(false);
        if (location.search.includes("sala=")) history.replaceState(history.state, "", location.pathname);
    }, [guardar, x]);
    const entrar = useCallback((cod: string, crear: boolean) => {
        x.sala?.cerrar(); guardar(null); x.pendiente = x.pide = false; setPedida(false);
        x.sala = abrirSala({ juego: op.current.slug, codigo: cod, crear, max: 2, oyente: {
            alMensaje: recibir,
            // Llegó alguien, volvió, o cambió el camino entre los dos: se manda la partida por si le falta.
            alCambiar() { const s = x.sala; if (!s) return; setRed({ estado: s.estado, yo: s.yo, estan: [...s.estan].sort() }); if (x.mia && s.estan.size > 1) avisar(); },
        } });
        setCodigo(cod); setRed({ estado: "conectando", yo: crear ? 0 : -1, estan: crear ? [0] : [] }); history.replaceState(history.state, "", `${location.pathname}?sala=${cod}`);
    }, [avisar, guardar, recibir, x]);

    useEffect(() => {
        setTactil(matchMedia("(pointer: coarse)").matches);
        const c = codigoInvitado();
        if (c) { setCodigo(c); setInvitado(true); op.current.alInvitar(); }
        return () => { x.sala?.cerrar(); x.sala = null; if (x.titulo !== null) document.title = x.titulo; x.titulo = null; };
    }, [x]);

    const jugar = useCallback((j: string) => { if (!x.mia) return; guardar({ ...x.mia, jugadas: [...x.mia.jugadas, j] }); avisar(); }, [avisar, guardar, x]);
    const rendirse = useCallback(() => {
        if (!x.mia || x.mia.rinde !== null || op.current.terminada) return;
        const yo: Lado = x.sala?.yo === 0 ? 0 : 1; guardar({ ...x.mia, rinde: yo }); avisar(); op.current.alRendirse(yo);
    }, [avisar, guardar, x]);
    const revancha = useCallback(() => { if (x.sala?.yo === 0) abrir(); else { x.pide = true; x.sala?.enviar("R"); setPedida(true); } }, [abrir, x]);
    /** Suma el resultado de esta partida, una sola vez aunque llegue repetida. */
    const contar = useCallback((r: Resultado) => {
        if (!x.mia || x.contada === x.mia.n) return;
        x.contada = x.mia.n; setTanteo((t) => ({ ganadas: t.ganadas + +(r === "ganada"), perdidas: t.perdidas + +(r === "perdida"), empates: t.empates + +(r === "empate") }));
    }, [x]);

    const estan = red?.estan ?? [], yo: Lado = (red?.yo ?? 0) > 0 ? 1 : 0;
    return { red, estado: red?.estado ?? null, conectada, estan, solo: conectada && estan.length < 2, codigo, invitado, tactil, compartir, yo, visita: yo === 1, comun, rendido: comun?.rinde ?? null, tanteo, pedida, entrar, salir, abrir, jugar, rendirse, revancha, contar };
}
export type Duelo = ReturnType<typeof useDuelo>;
