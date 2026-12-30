"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type RefObject } from "react";
import { nombreEstilo, pesoEstilo } from "@/lib/tools/word/avisos";
import { prepararLetra, type Alineacion, type Editor } from "@/lib/tools/word/motor";
import type { Mirada } from "./mirada";
import { Icono, type NombreIcono } from "./iconos";
import { Menu, Opcion, sinRobar } from "./Menu";

const LETRAS = ["Arial", "Calibri", "Cambria", "Courier New", "Montserrat", "Open Sans", "Oswald", "Source Sans Pro", "Times New Roman"], TAMANOS = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 36, 48, 72];
const TINTAS: [string, string][] = [["auto", "Automático"], ["595959", "Gris"], ["C00000", "Rojo"], ["C55A11", "Naranjo"], ["7F6000", "Mostaza"], ["375623", "Verde"], ["1F6B66", "Verde agua"], ["1F4E79", "Azul marino"], ["2E74B5", "Azul"], ["7030A0", "Morado"], ["B0246B", "Fucsia"], ["FFFFFF", "Blanco"]];
const MARCAS: [string, string, string][] = [["none", "Sin resaltar", ""], ["yellow", "Amarillo", "#ffff00"], ["green", "Verde", "#00ff00"], ["cyan", "Celeste", "#00ffff"], ["magenta", "Fucsia", "#ff00ff"], ["red", "Rojo", "#ff0000"], ["darkYellow", "Mostaza", "#808000"], ["lightGray", "Gris", "#d3d3d3"]];
const LADOS: [Alineacion, NombreIcono, string][] = [["left", "izquierda", "Alinear a la izquierda"], ["center", "centro", "Centrar"], ["right", "derecha", "Alinear a la derecha"], ["both", "ambos", "Justificar"]];

/** Una sola parada con Tab y flechas para moverse por dentro. Donde el navegador ya lo hace (`focusgroup`), lo hace él. */
function useUnaParada(barra: RefObject<HTMLDivElement | null>) {
    useEffect(() => {
        const b = barra.current; if (!b || "focusGroup" in HTMLElement.prototype) return;
        const todos = () => [...b.querySelectorAll<HTMLElement>(".wd-boton, .wd-lista")].filter((x) => x.checkVisibility?.() ?? true);
        const dejar = (uno?: HTMLElement) => { const t = todos(), queda = uno && t.includes(uno) ? uno : t.find((x) => x.tabIndex === 0) ?? t[0]; for (const x of b.querySelectorAll<HTMLElement>(".wd-boton, .wd-lista")) x.tabIndex = x === queda ? 0 : -1; };
        const alEntrar = (e: FocusEvent) => { if (e.target instanceof HTMLElement && e.target.matches(".wd-boton, .wd-lista")) dejar(e.target); };
        dejar(); b.addEventListener("focusin", alEntrar);
        return () => b.removeEventListener("focusin", alEntrar);
    }, [barra]);
    return (e: KeyboardEvent<HTMLDivElement>) => {
        const b = barra.current; if (!b || "focusGroup" in HTMLElement.prototype || !(e.target instanceof HTMLElement) || !e.target.matches(".wd-boton, .wd-lista")) return;
        const t = [...b.querySelectorAll<HTMLElement>(".wd-boton, .wd-lista")].filter((x) => x.checkVisibility?.() ?? true), i = t.indexOf(e.target);
        const a = e.key === "ArrowRight" ? (i + 1) % t.length : e.key === "ArrowLeft" ? (i - 1 + t.length) % t.length : e.key === "Home" ? 0 : e.key === "End" ? t.length - 1 : -1;
        if (a < 0) return;
        e.preventDefault(); t[a]!.focus();
    };
}

function Boton({ n, nombre, puesto, apagado, hacer, letra }: { n?: NombreIcono; nombre: string; puesto?: boolean; apagado?: boolean; hacer: () => void; letra?: string }) {
    return <button type="button" className="wd-boton" aria-label={nombre} title={nombre} aria-pressed={puesto} aria-disabled={apagado || undefined} onClick={() => { if (!apagado) hacer(); }} {...sinRobar}>{n ? <Icono n={n} /> : <b data-letra={letra}>{letra}</b>}</button>;
}

/** Elegir el tamaño de la tabla sobre una cuadrícula: con el mouse, el dedo o las flechas. */
function Cuadricula({ poner }: { poner: (filas: number, columnas: number) => void }) {
    const [f, setF] = useState(3), [c, setC] = useState(3), L = 6;
    const flecha = (e: KeyboardEvent) => {
        const d = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] }[e.key]; if (!d) return;
        e.preventDefault(); setF((x) => Math.max(1, Math.min(L, x + d[0]!))); setC((x) => Math.max(1, Math.min(L, x + d[1]!)));
    };
    const de = (e: { clientX: number; clientY: number; currentTarget: HTMLElement }) => { const r = e.currentTarget.getBoundingClientRect(); return [Math.min(L, Math.max(1, Math.ceil(((e.clientY - r.top) / r.height) * L))), Math.min(L, Math.max(1, Math.ceil(((e.clientX - r.left) / r.width) * L)))] as const; };
    return (
        <button type="button" className="wd-cuadricula" data-primero aria-label={`Tabla de ${f} por ${c}. Cambia el tamaño con las flechas.`} onKeyDown={flecha} {...sinRobar}
            onPointerMove={(e) => { const [a, b] = de(e); setF(a); setC(b); }} onClick={(e) => { if (e.detail) { const [a, b] = de(e); poner(a, b); } else poner(f, c); }}>
            <span aria-hidden="true">{Array.from({ length: L * L }, (_, i) => <i key={i} data-si={(Math.floor(i / L) < f && i % L < c) || undefined} />)}</span>
            <b aria-hidden="true">{f} × {c}</b>
        </button>
    );
}

export function Barra({ editor, m, enlazar, imagen, buscar }: { editor: () => Editor | null; m: Mirada; enlazar: () => void; imagen: () => void; buscar: () => void }) {
    const raiz = useRef<HTMLDivElement>(null), alTeclear = useUnaParada(raiz);
    const con = (f: (e: Editor) => void) => () => { const e = editor(); if (e) f(e); };
    const letra = async (nombre: string) => { const e = editor(); if (!e) return; await prepararLetra(nombre).catch(() => undefined); if (editor() === e) e.setRunFormat({ fontFamily: nombre }); };
    const letras = m.letra && !LETRAS.includes(m.letra) ? [m.letra, ...LETRAS] : LETRAS, tamanos = m.tamano && !TAMANOS.includes(m.tamano) ? [...TAMANOS, m.tamano].sort((a, b) => a - b) : TAMANOS;
    const estilos = [...m.estilos].sort((a, b) => pesoEstilo(a.name) - pesoEstilo(b.name) || a.name.localeCompare(b.name, "es"));
    const lado = LADOS.find(([v]) => v === m.alinea) ?? LADOS[0]!;
    return (
        <div ref={raiz} className="wd-barra" role="toolbar" aria-label="Formato" onKeyDown={alTeclear} {...{ focusgroup: "toolbar wrap" }}>
            <div role="group" aria-label="Deshacer">
                <Boton n="deshacer" nombre="Deshacer (Ctrl+Z)" apagado={!m.deshacer} hacer={con((e) => e.undo())} />
                <Boton n="rehacer" nombre="Rehacer (Ctrl+Y)" apagado={!m.rehacer} hacer={con((e) => e.redo())} />
            </div>
            <div role="group" aria-label="Estilo y letra">
                <select className="wd-lista wd-estilo" aria-label="Estilo del párrafo" title="Estilo del párrafo" value={m.estilo ?? ""} onChange={(ev) => con((e) => e.setParagraphStyle(ev.target.value))()}>
                    {m.estilo === null ? <option value="">Varios</option> : null}
                    {estilos.map((s) => <option key={s.id} value={s.id}>{nombreEstilo(s.name)}</option>)}
                </select>
                <select className="wd-lista wd-letra" aria-label="Letra" title="Letra" value={m.letra ?? ""} onChange={(ev) => void letra(ev.target.value)}>
                    {m.letra === null ? <option value="">Varias</option> : null}
                    {letras.map((l) => <option key={l}>{l}</option>)}
                </select>
                <select className="wd-lista wd-tamano" aria-label="Tamaño de la letra" title="Tamaño" value={m.tamano ?? ""} onChange={(ev) => con((e) => e.setFontSize(Number(ev.target.value)))()}>
                    {m.tamano === null ? <option value="">–</option> : null}
                    {tamanos.map((t) => <option key={t} value={t}>{t.toLocaleString("es-CL")}</option>)}
                </select>
            </div>
            <div role="group" aria-label="Aspecto de la letra">
                <Boton letra="B" nombre="Negrita (Ctrl+B)" puesto={m.negrita} hacer={con((e) => e.toggleBold())} />
                <Boton letra="I" nombre="Cursiva (Ctrl+I)" puesto={m.cursiva} hacer={con((e) => e.toggleItalic())} />
                <Boton letra="U" nombre="Subrayado (Ctrl+U)" puesto={m.subrayado} hacer={con((e) => e.toggleUnderline())} />
                <Boton letra="S" nombre="Tachado" puesto={m.tachado} hacer={con((e) => e.setRunFormat({ strikethrough: m.tachado ? "none" : "single" }))} />
                <Menu nombre="Color de la letra" cara={<b data-letra="A" style={{ "--tinta": m.color && m.color !== "auto" ? `#${m.color}` : "currentColor" } as CSSProperties}>A</b>}>
                    {(cerrar) => <div className="wd-tintas">{TINTAS.map(([v, n], i) => <button key={v} type="button" data-primero={i ? undefined : ""} aria-label={n} title={n} aria-pressed={(m.color ?? "") === v} style={{ "--tinta": v === "auto" ? "#000" : `#${v}` } as CSSProperties} onClick={() => { con((e) => e.setRunFormat({ color: v }))(); cerrar(); }} {...sinRobar} />)}</div>}
                </Menu>
                <Menu nombre="Resaltar" cara={<b data-letra="ab" style={{ "--tinta": MARCAS.find(([v]) => v === m.marca)?.[2] || "#ffff00" } as CSSProperties}>ab</b>}>
                    {(cerrar) => <div className="wd-tintas">{MARCAS.map(([v, n, c], i) => <button key={v} type="button" data-primero={i ? undefined : ""} data-nada={v === "none" || undefined} aria-label={n} title={n} aria-pressed={(m.marca ?? "") === v} style={{ "--tinta": c || "#fff" } as CSSProperties} onClick={() => { con((e) => e.setRunFormat({ highlight: v }))(); cerrar(); }} {...sinRobar} />)}</div>}
                </Menu>
                <Boton n="limpiar" nombre="Quitar el formato de la letra" hacer={con((e) => void e.clearDirectTextFormatting())} />
            </div>
            <div role="group" aria-label="Párrafo">
                <Menu nombre="Alineación" icono={lado[1]}>
                    {(cerrar) => LADOS.map(([v, n, t]) => <Opcion key={v} marcada={m.alinea === v} hacer={() => { con((e) => e.setParagraphAlignment(v))(); cerrar(); }}><Icono n={n} />{t}</Opcion>)}
                </Menu>
                <Boton n="puntos" nombre="Lista con viñetas" puesto={m.lista === "bullet"} hacer={con((e) => e.toggleList("bullet"))} />
                <Boton n="numeros" nombre="Lista numerada" puesto={m.lista === "number"} hacer={con((e) => e.toggleList("number"))} />
                <Boton n="menos" nombre="Menos sangría" hacer={con((e) => e.changeListLevel(-1))} />
                <Boton n="mas" nombre="Más sangría" hacer={con((e) => e.changeListLevel(1))} />
                <Menu nombre="Espacio entre renglones" icono="renglones">
                    {(cerrar) => [1, 1.15, 1.5, 2].map((v) => <Opcion key={v} marcada={m.renglones === v} hacer={() => { con((e) => { e.setParagraphLineSpacing({ lineSpacing: v, lineRule: "auto" }); e.focus(); })(); cerrar(); }}>{v === 1 ? "Sencillo" : v === 2 ? "Doble" : v.toLocaleString("es-CL")}</Opcion>)}
                </Menu>
            </div>
            <div role="group" aria-label="Agregar">
                <Boton n="enlace" nombre="Enlace (Ctrl+K)" puesto={m.enlace ? true : undefined} hacer={enlazar} />
                <Boton n="imagen" nombre="Imagen" hacer={imagen} />
                <Menu nombre="Tabla" icono="tabla">
                    {(cerrar) => m.enTabla ? <OpcionesTabla editor={editor} m={m} cerrar={cerrar} /> : <Cuadricula poner={(f, c) => { con((e) => { e.insertTable(f, c); e.focus(); })(); cerrar(); }} />}
                </Menu>
                <Boton n="buscar" nombre="Buscar y reemplazar (Ctrl+F)" hacer={buscar} />
            </div>
        </div>
    );
}

/** Lo que se puede hacer con el cursor dentro de una tabla: también está en el menú del botón derecho. */
export function OpcionesTabla({ editor, m, cerrar }: { editor: () => Editor | null; m: Mirada; cerrar: () => void }) {
    const o = (texto: string, f: (e: Editor) => void, apagada = false) => <Opcion key={texto} apagada={apagada} hacer={() => { const e = editor(); if (e) f(e); cerrar(); }}>{texto}</Opcion>;
    return <>{[
        o("Agregar una fila abajo", (e) => e.insertTableRow()), o("Agregar una columna a la derecha", (e) => e.insertTableColumn()), o("Unir las celdas", (e) => e.mergeCells(), !m.unir), o("Separar la celda", (e) => e.splitCell(), !m.separar),
        o("Quitar la fila", (e) => e.deleteTablePart("row")), o("Quitar la columna", (e) => e.deleteTablePart("column")), o("Quitar la tabla", (e) => e.deleteTablePart("table")),
    ]}</>;
}
