"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { FichaAbierta, fallasDe } from "@/modules/pulse/blog/FichaAbierta";
import { OtroPrograma } from "@/modules/pulse/blog/OtroPrograma";
import type { Ficha } from "@/modules/pulse/lib/programa-abierto";
import { DE_ENTRADA, DIAS_RADAR, GRUPOS_PROGRAMAS, PROGRAMAS, diasEntre, programaPorId, type DatosRadar, type Falla, type Programa } from "@/modules/pulse/lib/programas";

const MIS_PROGRAMAS = "radar-programas", VISITA = "radar-visita", MIS_OTROS = "radar-otros", MAX_OTROS = 12;
/** Un programa agregado por su nombre: la clave con que se pide su ficha. */
interface Otro { c: string; n: string }
const leer = <T,>(clave: string): T | null => { try { return JSON.parse(localStorage.getItem(clave) ?? "null") as T | null; } catch { return null; } };
const guardar = (clave: string, v: unknown) => { try { localStorage.setItem(clave, JSON.stringify(v)); } catch { /* sin almacenamiento: vale para esta visita */ } };

const dias = (n: number) => (n <= 0 ? "hoy" : n === 1 ? "ayer" : `hace ${n} días`);
const [DIA, DIA_Y_AÑO] = [{}, { year: "numeric" } as const].map((x) => new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", ...x, timeZone: "UTC" })) as [Intl.DateTimeFormat, Intl.DateTimeFormat];
/** Con el año solo si no es el del catálogo. */
const fechaCon = (al: string) => (iso: string) => (iso.slice(0, 4) === al.slice(0, 4) ? DIA : DIA_Y_AÑO).format(new Date(`${iso}T12:00:00Z`));
const cuantas = (n: number) => (n === 1 ? "Una falla en uso" : `${n} fallas en uso`);

/** Dónde va cada falla en el dibujo: el ángulo es el programa; la distancia, los días que lleva conocida. */
function puntosDe(elegidos: { id: string }[], fallas: Falla[], hoy: string) {
    return elegidos.flatMap((p, i) => fallas.filter((f) => f.programas.includes(p.id)).map((f, j) => {
        const abanico = (Math.PI * 2) / elegidos.length, giro = -Math.PI / 2 + abanico * i + abanico * 0.6 * (((j * 0.618) % 1) - 0.5);
        const r = 16 + 78 * Math.sqrt(Math.min(1, Math.max(0, diasEntre(f.fecha, hoy)) / DIAS_RADAR));
        return { id: `${p.id}-${f.cve}`, programa: p.id, x: 100 + r * Math.cos(giro), y: 100 + r * Math.sin(giro), reciente: diasEntre(f.fecha, hoy) <= 14, giro: ((giro * 180) / Math.PI + 450) % 360 };
    }));
}

async function pedirFicha(que: { id: string } | { q: string }): Promise<Ficha> {
    const r = await fetch("/api/pulse/radar/programa", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(que) }).catch(() => { throw new Error("No hay conexión. Prueba en un rato."); });
    const d = await r.json().catch(() => ({})) as Ficha & { error?: string };
    if (!r.ok) throw new Error(d.error ?? "No se pudo buscar. Prueba en un rato.");
    return d;
}

/**
 * «¿Te afecta?»: se marcan los programas que uno usa y aparece qué fallas se están aprovechando en ellos, qué hacer y qué
 * versiones se quedan sin parches. La lista se guarda en el navegador; los datos ya vienen en la página, así que marcar no
 * manda nada a ninguna parte. Los que se agregan por su nombre sí se consultan al servidor, que no anota quién los pidió.
 */
export function TeAfecta({ datos }: { datos: DatosRadar }) {
    const [elegidos, setElegidos] = useState<string[]>(DE_ENTRADA);
    const [propia, setPropia] = useState(false);
    const [desde, setDesde] = useState<string | null>(null);
    const [mirando, setMirando] = useState<string | null>(null);
    const [otros, setOtros] = useState<Otro[]>([]), [deAntes, setDeAntes] = useState<Otro[]>([]), [fichas, setFichas] = useState<Record<string, Ficha>>({});
    const [buscando, setBuscando] = useState(false), [aviso, setAviso] = useState(""), campo = useRef<HTMLInputElement>(null), zona = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const mios = leer<unknown>(MIS_PROGRAMAS);
        if (Array.isArray(mios)) { setElegidos(PROGRAMAS.filter((p) => mios.includes(p.id)).map((p) => p.id)); setPropia(true); }
        // «Desde tu última visita»: se recuerda el día del catálogo que se vio y el anterior, para que recargar no lo borre.
        const v = leer<{ al?: string; antes?: string | null }>(VISITA);
        const antes = v?.al && v.al < datos.al ? v.al : v?.antes ?? null;
        setDesde(antes); guardar(VISITA, { al: datos.al, antes });
        const suyos = leer<unknown>(MIS_OTROS);
        if (Array.isArray(suyos)) { const l = suyos.filter((o): o is Otro => typeof o?.c === "string" && typeof o?.n === "string" && /^[pkq]:/.test(o.c)).slice(0, MAX_OTROS); setOtros(l); setDeAntes(l); }
    }, [datos.al]);

    // Los que se agregaron en otra visita se consultan recién cuando el radar está por verse, de a uno.
    useEffect(() => {
        if (!deAntes.length || !zona.current) return;
        let vivo = true;
        const mira = new IntersectionObserver((v) => {
            if (!v.some((e) => e.isIntersecting)) return;
            mira.disconnect();
            void (async () => {
                for (const o of deAntes) {
                    const f = await pedirFicha(o.c.startsWith("q:") ? { q: o.n } : { id: o.c }).catch(() => null);
                    if (!vivo) return;
                    if (!f) { setAviso("No se pudo consultar todo lo que agregaste. Recarga en un rato."); return; }
                    setFichas((x) => ({ ...x, [o.c]: f }));
                }
            })();
        }, { rootMargin: "400px" });
        mira.observe(zona.current);
        return () => { vivo = false; mira.disconnect(); };
    }, [deAntes]);

    const guardarOtros = (l: Otro[]) => { setOtros(l); guardar(MIS_OTROS, l); };
    const agregar = async (que: { id: string; n: string } | { q: string; n: string }) => {
        if (otros.length >= MAX_OTROS) { setAviso(`Caben ${MAX_OTROS} programas agregados. Quita alguno para sumar otro.`); return; }
        setBuscando(true); setAviso("");
        try {
            const f = await pedirFicha("id" in que ? { id: que.id } : { q: que.q });
            setFichas((x) => ({ ...x, [f.clave]: f }));
            if (otros.some((o) => o.c === f.clave)) setAviso(`${f.nombre} ya estaba en tu lista.`);
            else { guardarOtros([...otros, { c: f.clave, n: f.nombre }]); setPropia(true); setAviso(`${f.nombre} quedó en tu lista, más abajo.`); }
        } catch (e) { setAviso((e as Error).message); }
        setBuscando(false);
    };
    const quitar = (c: string, n: string) => { guardarOtros(otros.filter((o) => o.c !== c)); setAviso(`${n} ya no está en tu lista.`); setMirando(null); campo.current?.focus({ preventScroll: true }); };

    const fecha = fechaCon(datos.al);
    const marcar = (id: string) => {
        const nueva = PROGRAMAS.filter((p) => (p.id === id ? !elegidos.includes(id) : elegidos.includes(p.id))).map((p) => p.id);
        setElegidos(nueva); setPropia(true); guardar(MIS_PROGRAMAS, nueva);
    };

    const { lista, limpios, versiones, puntos, nuevas, abiertas, conFallas, total } = useMemo(() => {
        const abiertas = otros.flatMap((o) => fichas[o.c] ?? []), suyas = abiertas.flatMap(fallasDe);
        // Si alguien agrega por su nombre uno que también marcó, manda la ficha, que dice más.
        const mios = elegidos.map(programaPorId).filter((p): p is Programa => Boolean(p) && !abiertas.some((f) => f.clave === `p:${p!.ciclos}`));
        const con = mios.map((p) => ({ p, fallas: datos.fallas.filter((f) => f.programas.includes(p.id)) }));
        return {
            abiertas, total: mios.length + abiertas.length, conFallas: con.filter((x) => x.fallas.length).length + abiertas.filter((f) => fallasDe(f).length).length,
            lista: con.filter((x) => x.fallas.length).sort((a, b) => b.fallas[0]!.fecha.localeCompare(a.fallas[0]!.fecha)),
            limpios: con.filter((x) => !x.fallas.length).map((x) => x.p),
            versiones: datos.versiones.filter((v) => elegidos.includes(v.programa)).sort((a, b) => a.fin.localeCompare(b.fin)),
            puntos: puntosDe([...mios, ...abiertas.map((f) => ({ id: f.clave }))], [...datos.fallas, ...suyas], datos.al),
            nuevas: desde ? new Set([...datos.fallas.filter((f) => f.programas.some((x) => elegidos.includes(x))), ...suyas].filter((f) => f.fecha > desde).map((f) => f.cve)) : new Set<string>(),
        };
    }, [elegidos, datos, desde, otros, fichas]);

    const mirados = [...elegidos.map((id) => programaPorId(id)?.nombre ?? ""), ...otros.map((o) => o.n)].filter(Boolean);
    const veredicto = !total ? "Marca al menos un programa para empezar."
        : !conFallas ? (total === 1 ? "Lo que marcaste no tiene fallas en uso conocidas." : "Nada de lo que marcaste tiene fallas en uso conocidas.")
            : conFallas === total ? (total === 1 ? "Tiene fallas que ya se usan en ataques. Revisa que lo tengas al día." : `${total === 2 ? "Los dos" : `Los ${total}`} tienen fallas que ya se usan en ataques. Revisa que los tengas al día.`)
                : `${conFallas} de los ${total} ${conFallas === 1 ? "tiene" : "tienen"} fallas que ya se usan en ataques. Revisa que los tengas al día.`;

    return (
        <>
            <p className="ra-veredicto" role="status" data-sube="" style={{ "--i": 1 } as CSSProperties}>{veredicto}{nuevas.size ? <span> {nuevas.size === 1 ? "Una es nueva" : `${nuevas.size} son nuevas`} desde tu última visita.</span> : null}</p>
            <div ref={zona} className="ra-elegir" data-sube="" style={{ "--i": 2 } as CSSProperties}>
                <OtroPrograma alElegir={(q) => void agregar(q)} ocupado={buscando} aviso={aviso} campo={campo} />
                <details className="ra-marcar">
                    <summary><span>{mirados.slice(0, 6).map((n) => <i key={n}>{n}</i>)}{mirados.length > 6 ? <i>y {mirados.length - 6} más</i> : null}</span><b>Cambiar lista</b></summary>
                {GRUPOS_PROGRAMAS.map((g) => (
                    <fieldset key={g.id}><legend>{g.nombre}</legend>
                        <div>{PROGRAMAS.filter((p) => p.grupo === g.id).map((p) => (
                            <label key={p.id}><input type="checkbox" checked={elegidos.includes(p.id)} onChange={() => marcar(p.id)} />{p.nombre}</label>
                        ))}</div>
                    </fieldset>
                ))}
                <p className="ra-nota">{propia ? "Tu lista queda guardada en este navegador." : "Partimos con lo que usa casi todo el mundo. Lo que marques queda en este navegador."} Al agregar por nombre se consulta ese nombre, sin anotar quién lo pidió.</p>
                </details>
            </div>

            <div className="ra-cuerpo" data-sube="" style={{ "--i": 3 } as CSSProperties}>
                {/* El dibujo repite lo que dice la lista: para el lector de pantalla basta la lista. */}
                <div className="ra-pantalla" aria-hidden="true">
                    <svg viewBox="0 0 200 200">
                        {[7, 30, DIAS_RADAR].map((d) => <circle key={d} className="ra-anillo" cx="100" cy="100" r={16 + 78 * Math.sqrt(d / DIAS_RADAR)} />)}
                        <path className="ra-cruz" d="M100 4V196M4 100H196" />
                        <g className="ra-barrido"><path d="M100 100L100 4A96 96 0 0 1 167.9 32.1Z" /><path className="ra-aguja" d="M100 100L167.9 32.1" /></g>
                        {puntos.map((q) => <circle key={q.id} className="ra-punto" data-reciente={q.reciente || undefined} data-lejos={(mirando && mirando !== q.programa) || undefined} cx={q.x} cy={q.y} r={q.reciente ? 3.4 : 2.3} style={{ "--g": q.giro } as CSSProperties} />)}
                        <circle className="ra-medio" cx="100" cy="100" r="3" />
                    </svg>
                    <p><span>Al centro, lo de esta semana</span><span>Al borde, hace tres meses</span></p>
                </div>

                <div className="ra-lista">
                    {lista.map(({ p, fallas }) => (
                        <details key={p.id} name="radar" onPointerEnter={() => setMirando(p.id)} onPointerLeave={() => setMirando(null)}>
                            <summary>
                                <strong>{p.nombre}</strong>
                                <span>{cuantas(fallas.length)}, {fallas.length === 1 ? "" : "la última "}{dias(diasEntre(fallas[0]!.fecha, datos.al))}{fallas.some((f) => nuevas.has(f.cve)) ? <b> Nueva</b> : null}</span>
                                <em>{p.hacer}</em>
                            </summary>
                            <ul>
                                {fallas.slice(0, 6).map((f) => (
                                    <li key={f.cve}><a href={`https://nvd.nist.gov/vuln/detail/${f.cve}`} target="_blank" rel="noopener noreferrer nofollow">{f.cve}</a> <span>{f.producto}{f.que ? `: ${f.que}` : ""}. Confirmada el {fecha(f.fecha)}.{f.ransomware ? " La usan para secuestrar datos." : ""}</span></li>
                                ))}
                                {fallas.length > 6 ? <li><span>Y {fallas.length - 6} más en los últimos {DIAS_RADAR} días.</span></li> : null}
                            </ul>
                            <a className="enlace-ir" href={p.sitio} target="_blank" rel="noopener noreferrer nofollow">Cómo actualizar {p.nombre} ↗</a>
                        </details>
                    ))}
                    {abiertas.map((f) => <FichaAbierta key={f.clave} f={f} nuevas={nuevas} fecha={fecha} alMirar={setMirando} alQuitar={() => quitar(f.clave, f.nombre)} />)}
                    {limpios.length ? <p className="ra-limpios">Sin fallas en uso en los últimos {DIAS_RADAR} días: {limpios.map((p) => p.nombre).join(", ")}.</p> : null}
                    {versiones.length ? (
                        <div className="ra-versiones"><h3>Versiones que se quedan sin parches</h3>
                            <ul>{versiones.map((v) => { const d = diasEntre(datos.al, v.fin), n = programaPorId(v.programa)?.nombre.replace(/ (?:o|u) .*/, "");
                                return <li key={`${v.programa}-${v.version}`} data-vencida={d < 0 || undefined}><strong>{n} {v.version}</strong> <span>{d < 0 ? `ya no recibe desde el ${fecha(v.fin)}` : d === 0 ? "deja de recibir hoy" : `deja de recibir el ${fecha(v.fin)}, en ${d} ${d === 1 ? "día" : "días"}`}. La más nueva es la {v.sigue}.</span></li>; })}</ul>
                        </div>
                    ) : null}
                </div>
            </div>
            <p className="bp-aviso" data-sube="" style={{ "--i": 4 } as CSSProperties}>Fallas: catálogo de <a href="https://www.cisa.gov/known-exploited-vulnerabilities-catalog" target="_blank" rel="noopener noreferrer">CISA</a>, que solo anota las que ya se usan en ataques. Las de programas agregados suman la <a href="https://euvd.enisa.europa.eu/" target="_blank" rel="noopener noreferrer">base europea de fallas</a>, con la probabilidad de uso que calcula <a href="https://www.first.org/epss/" target="_blank" rel="noopener noreferrer">FIRST</a>. Versiones: <a href="https://endoflife.date/" target="_blank" rel="noopener noreferrer">endoflife.date</a>. Al {fecha(datos.al)}. Que un programa no aparezca no significa que no tenga fallas: algunas empresas publican las suyas sin puntaje.</p>
        </>
    );
}
