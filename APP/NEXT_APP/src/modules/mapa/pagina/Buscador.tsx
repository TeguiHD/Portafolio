"use client";

import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { leePunto } from "./enlace";
import { traeCiudades, type Ciudad, type Ciudades } from "./planeta/paises";

export type Centro = readonly [codigo: number, nombre: string, la: number, lo: number];
const limpia = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
const NO = "No encontramos ese lugar.";

/** Un solo campo para llegar a una comuna, a una ciudad de cualquier país o a unas coordenadas. Con un lugar puesto muestra su nombre, y la equis lo quita. */
export function Buscador({ centros, pais, puesto, aviso, alAvisar, alComuna, alCiudad, alPunto, alQuitar, alUbicar, ubicando, children }: {
    centros: readonly Centro[]; /** El país que se mira, si no es Chile: sus ciudades van primero. */ pais: string | null; puesto: string | null; aviso: string; alAvisar: (s: string) => void;
    alComuna: (c: Centro) => void; alCiudad: (c: Ciudad) => void; alPunto: (p: NonNullable<ReturnType<typeof leePunto>>) => void; alQuitar: () => void; alUbicar: () => void; ubicando: boolean; children?: ReactNode;
}) {
    const id = useId(), campo = useRef<HTMLInputElement>(null), [texto, setTexto] = useState(puesto ?? ""), [antes, setAntes] = useState(puesto);
    // Los nombres se arman al tocar el buscador: las 346 comunas eran un tercio de la página y casi nadie las usa al llegar.
    const [abierto, setAbierto] = useState(false), [ciudades, setCiudades] = useState<Ciudades | null>(null);
    if (antes !== puesto) { setAntes(puesto); setTexto(puesto ?? ""); }
    const abre = () => { setAbierto(true); traeCiudades().then(setCiudades, () => {}); };
    const busca = async (e: FormEvent) => {
        e.preventDefault();
        const q = limpia(texto), p = leePunto(texto);
        if (!q || texto === puesto) return;
        if (p) { alAvisar(""); alPunto(p); return; }
        const comuna = (como: (n: string) => boolean) => centros.find((c) => como(limpia(c[1]))), va = (c: Centro | undefined) => { if (c) { alAvisar(""); alComuna(c); } return !!c; };
        if (!pais && va(comuna((n) => n === q))) return;
        const c = ciudades ?? (await traeCiudades().catch(() => null)), exacta = (l: readonly Ciudad[]) => l.find((x) => limpia(x[0]) === q || limpia(`${x[0]}, ${x[1]}`) === q);
        const suya = pais ? c?.busca(texto, 1, pais)[0] : undefined, de = c?.busca(texto, 8) ?? [], ciudad = suya ?? exacta(de.filter((x) => x[1] !== "Chile"));
        if (ciudad) { alAvisar(""); alCiudad(ciudad); return; }
        if (va(comuna((n) => n === q)) || va(comuna((n) => n.startsWith(q)))) return;
        if (de[0]) { alAvisar(""); alCiudad(de[0]); return; }
        alAvisar(/\d/.test(q) ? "Esas coordenadas no se entienden. Van así: -33.45, -70.67" : c ? NO : "No se pudo bajar la lista de ciudades. Vuelve a intentar.");
    };
    const suyas = ciudades && texto.trim().length > 1 ? [...(pais ? ciudades.busca(texto, 6, pais) : []), ...ciudades.busca(texto, 8)].filter((x) => pais || x[1] !== "Chile") : [], nombres = [...new Set(suyas.map((x) => `${x[0]}, ${x[1]}`))];
    return (
        <form className="mp-busca" role="search" onSubmit={(e) => void busca(e)}>
            <label htmlFor={id} className="mp-oculto">Comuna, ciudad o coordenadas</label>
            <input ref={campo} id={id} name="lugar" list={`${id}l`} value={texto} placeholder="Lugar o coordenadas" onChange={(e) => setTexto(e.target.value)} onFocus={(e) => { abre(); e.currentTarget.select(); }} autoComplete="off" enterKeyHint="search" aria-describedby={`${id}a`} />
            <datalist id={`${id}l`}>{abierto && <>{nombres.map((n) => <option key={n} value={n} />)}{!pais && centros.map((x) => <option key={x[0]} value={x[1]} />)}</>}</datalist>
            {puesto !== null && texto === puesto
                ? <button type="button" className="mp-lupa" aria-label={`Quitar ${puesto}`} onClick={() => { alAvisar(""); alQuitar(); campo.current?.focus({ preventScroll: true }); }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" /></svg></button>
                : <button type="submit" className="mp-lupa" aria-label="Buscar"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.500" cy="10.500" r="6.500" /><path d="m15.500 15.500 5 5" /></svg></button>}
            <button type="button" className="mp-aqui" onClick={() => { alAvisar(""); alUbicar(); }}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6.500" /><circle cx="12" cy="12" r="2" /><path d="M12 2v3.500M12 18.500V22M2 12h3.500M18.500 12H22" /></svg><span>{ubicando ? "Buscando…" : "Mi ubicación"}</span></button>
            <p id={`${id}a`} role="status">{aviso}</p>
            {children}
        </form>
    );
}
