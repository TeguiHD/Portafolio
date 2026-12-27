"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Maqueta, type ListaDeMaqueta } from "@/modules/barrio/Maqueta";
import type { NombreMaqueta } from "@/modules/barrio/maquetas";
import { puede } from "@/modules/esquina/equipo";
import { bajar } from "./bajar";

const LUGARES: { nombre: NombreMaqueta; titulo: string; texto: string; ruta: string; enlace: string }[] = [
    { nombre: "kiosko", titulo: "El kiosko", texto: "Donde vive el blog: diarios que se abren, una campanilla y un quiltro durmiendo.", ruta: "/blog", enlace: "Ir al blog" },
    { nombre: "plaza", titulo: "La plaza", texto: "Donde están los juegos: un arco, un tablero de ajedrez, un taca-taca y un volantín.", ruta: "/juegos", enlace: "Ir a los juegos" },
    { nombre: "ferreteria", titulo: "La ferretería", texto: "Las herramientas del sitio, en cajones que se abren de verdad.", ruta: "/herramientas", enlace: "Ir a las herramientas" },
    { nombre: "mirador", titulo: "El mirador", texto: "El Índice web chilena visto desde el cerro, con su ascensor y su telescopio.", ruta: "/indice-web-chilena", enlace: "Ir al Índice" },
    { nombre: "oficina", titulo: "La oficina", texto: "Un lector de IA pasa las boletas a una planilla, y la que no se lee queda aparte.", ruta: "/servicios/inteligencia-artificial", enlace: "Ver el servicio de IA" },
    { nombre: "puerta", titulo: "La puerta", texto: "La casa del contacto: citófono, buzón y una puerta que se abre.", ruta: "/#contacto", enlace: "Escribirme" },
];

/** Los otros seis lugares del sitio, para girarlos, usar cada pieza y llevárselos. Una maqueta a la vez: cambiar de lugar cambia la escena. */
export function Lugares() {
    const [n, setN] = useState(0), [lista, setLista] = useState<ListaDeMaqueta | null>(null), [sin, setSin] = useState(false);
    const [senalada, setSenalada] = useState<string | null>(null), [golpe, setGolpe] = useState<{ pieza: string; golpe: number } | null>(null);
    const [usadas, setUsadas] = useState<ReadonlySet<string>>(new Set()), [armando, setArmando] = useState(false), [aviso, setAviso] = useState("");
    const lugar = LUGARES[n];
    useEffect(() => { queueMicrotask(() => setSin(!puede())); }, []);

    const ir = (i: number) => { setN(i); setLista(null); setSenalada(null); setGolpe(null); setAviso(""); };
    const alUsar = useCallback((id: string) => setUsadas((u) => new Set(u).add(`${LUGARES[n].nombre}/${id}`)), [n]);
    const descargar = async () => {
        if (!lista) return;
        setArmando(true); setAviso("");
        const datos = await lista.exportar();
        setArmando(false);
        if (datos) { bajar(datos, "model/gltf-binary", `${lugar.nombre}.glb`); setAviso("Modelo descargado."); } else setAviso("No se pudo armar el archivo. Inténtalo de nuevo.");
    };

    return (
        <div className="t3 t3-lugares">
            <div role="radiogroup" aria-label="Qué lugar mirar" className="t3-opciones t3-cuales">
                {LUGARES.map((l, i) => <label key={l.nombre}><input type="radio" name="t3-lugar" checked={i === n} onChange={() => ir(i)} /><span>{l.titulo}</span></label>)}
            </div>
            <Maqueta nombre={lugar.nombre} acciona={golpe} senalada={senalada} onLista={setLista} onPieza={alUsar} sizes="(max-width: 960px) 92vw, 720px" />
            <div className="t3-lugar">
                <p className="t3-lugar-texto">{lugar.texto} {lista ? <>Son <strong>{lista.triangulos.toLocaleString("es-CL")}</strong> triángulos.</> : null}</p>
                {sin ? <p className="t3-lugar-texto">Este equipo muestra la imagen. En uno con WebGL 2 la puedes girar, usar y descargar.</p> : (
                    <div className="t3-cosas" role="group" aria-label={`Lo que responde en ${lugar.titulo.toLowerCase()}`}>
                        <div>{(lista?.piezas ?? []).map((p) => (
                            <button key={p.id} type="button" data-tocada={usadas.has(`${lugar.nombre}/${p.id}`) ? "" : undefined}
                                onPointerEnter={() => setSenalada(p.id)} onPointerLeave={() => setSenalada(null)} onFocus={() => setSenalada(p.id)} onBlur={() => setSenalada(null)}
                                onClick={() => setGolpe((g) => ({ pieza: p.id, golpe: (g?.golpe ?? 0) + 1 }))}>{p.toca}</button>
                        ))}</div>
                    </div>
                )}
                <div className="t3-lugar-salidas">
                    {sin ? null : <button type="button" className="boton lleno" disabled={!lista || armando} onClick={() => void descargar()}>{armando ? "Armando el archivo" : "Descargar en 3D (GLB)"}</button>}
                    <Link className="enlace-ir" href={lugar.ruta}>{lugar.enlace}</Link>
                </div>
                <p className="sr-only" role="status">{aviso}</p>
            </div>
        </div>
    );
}
