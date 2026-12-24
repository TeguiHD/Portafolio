"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { DE_ENTRADA, DIAS_RADAR, GRUPOS_PROGRAMAS, PROGRAMAS, diasEntre, programaPorId, type DatosRadar, type Falla, type Programa } from "@/modules/pulse/lib/programas";

const MIS_PROGRAMAS = "radar-programas", VISITA = "radar-visita";
const leer = <T,>(clave: string): T | null => { try { return JSON.parse(localStorage.getItem(clave) ?? "null") as T | null; } catch { return null; } };
const guardar = (clave: string, v: unknown) => { try { localStorage.setItem(clave, JSON.stringify(v)); } catch { /* sin almacenamiento: vale para esta visita */ } };

const dias = (n: number) => (n <= 0 ? "hoy" : n === 1 ? "ayer" : `hace ${n} días`);
/** Con el año solo si no es el del catálogo. */
const fechaCon = (al: string) => (iso: string) => new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", ...(iso.slice(0, 4) === al.slice(0, 4) ? {} : { year: "numeric" }), timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));
const cuantas = (n: number) => (n === 1 ? "Una falla en uso" : `${n} fallas en uso`);

/** Dónde va cada falla en el dibujo: el ángulo es el programa; la distancia, los días que lleva conocida. */
function puntosDe(elegidos: Programa[], fallas: Falla[], hoy: string) {
    return elegidos.flatMap((p, i) => fallas.filter((f) => f.programas.includes(p.id)).map((f, j) => {
        const abanico = (Math.PI * 2) / elegidos.length, giro = -Math.PI / 2 + abanico * i + abanico * 0.6 * (((j * 0.618) % 1) - 0.5);
        const r = 16 + 78 * Math.sqrt(Math.min(1, Math.max(0, diasEntre(f.fecha, hoy)) / DIAS_RADAR));
        return { id: `${p.id}-${f.cve}`, programa: p.id, x: 100 + r * Math.cos(giro), y: 100 + r * Math.sin(giro), reciente: diasEntre(f.fecha, hoy) <= 14, giro: ((giro * 180) / Math.PI + 450) % 360 };
    }));
}

/**
 * «¿Te afecta?»: se marcan los programas que uno usa y aparece qué fallas se están aprovechando en ellos, qué hacer y qué
 * versiones se quedan sin parches. La lista se guarda en el navegador; los datos ya vienen en la página, así que marcar no
 * manda nada a ninguna parte.
 */
export function TeAfecta({ datos }: { datos: DatosRadar }) {
    const [elegidos, setElegidos] = useState<string[]>(DE_ENTRADA);
    const [propia, setPropia] = useState(false);
    const [desde, setDesde] = useState<string | null>(null);
    const [mirando, setMirando] = useState<string | null>(null);

    useEffect(() => {
        const mios = leer<unknown>(MIS_PROGRAMAS);
        if (Array.isArray(mios)) { setElegidos(PROGRAMAS.filter((p) => mios.includes(p.id)).map((p) => p.id)); setPropia(true); }
        // «Desde tu última visita»: se recuerda el día del catálogo que se vio y el anterior, para que recargar no lo borre.
        const v = leer<{ al?: string; antes?: string | null }>(VISITA);
        const antes = v?.al && v.al < datos.al ? v.al : v?.antes ?? null;
        setDesde(antes); guardar(VISITA, { al: datos.al, antes });
    }, [datos.al]);

    const fecha = fechaCon(datos.al);
    const marcar = (id: string) => {
        const nueva = PROGRAMAS.filter((p) => (p.id === id ? !elegidos.includes(id) : elegidos.includes(p.id))).map((p) => p.id);
        setElegidos(nueva); setPropia(true); guardar(MIS_PROGRAMAS, nueva);
    };

    const { lista, limpios, versiones, puntos, nuevas } = useMemo(() => {
        const mios = elegidos.map(programaPorId).filter((p): p is Programa => Boolean(p));
        const con = mios.map((p) => ({ p, fallas: datos.fallas.filter((f) => f.programas.includes(p.id)) }));
        return {
            lista: con.filter((x) => x.fallas.length).sort((a, b) => b.fallas[0]!.fecha.localeCompare(a.fallas[0]!.fecha)),
            limpios: con.filter((x) => !x.fallas.length).map((x) => x.p),
            versiones: datos.versiones.filter((v) => elegidos.includes(v.programa)).sort((a, b) => a.fin.localeCompare(b.fin)),
            puntos: puntosDe(mios, datos.fallas, datos.al),
            nuevas: desde ? new Set(datos.fallas.filter((f) => f.fecha > desde && f.programas.some((x) => elegidos.includes(x))).map((f) => f.cve)) : new Set<string>(),
        };
    }, [elegidos, datos, desde]);

    const total = elegidos.length;
    const veredicto = !total ? "Marca al menos un programa para empezar."
        : !lista.length ? (total === 1 ? "Lo que marcaste está tranquilo." : "Todo lo que marcaste está tranquilo.")
            : lista.length === total ? (total === 1 ? "Sí: tiene fallas que ya se usan en ataques." : `Sí: ${total === 2 ? "los dos" : `los ${total}`} tienen fallas que ya se usan en ataques.`)
                : `Sí: ${lista.length} de los ${total} ${lista.length === 1 ? "tiene" : "tienen"} fallas que ya se usan en ataques.`;

    return (
        <>
            <p className="ra-entrada" data-sube="" style={{ "--i": 1 } as CSSProperties}>Marca lo que usas. El radar te dice qué fallas se están aprovechando ahora, qué hacer y qué versiones se quedan sin parches.</p>
            <div className="ra-elegir" data-sube="" style={{ "--i": 2 } as CSSProperties}>
                {GRUPOS_PROGRAMAS.map((g) => (
                    <fieldset key={g.id}><legend>{g.nombre}</legend>
                        <div>{PROGRAMAS.filter((p) => p.grupo === g.id).map((p) => (
                            <label key={p.id}><input type="checkbox" checked={elegidos.includes(p.id)} onChange={() => marcar(p.id)} />{p.nombre}</label>
                        ))}</div>
                    </fieldset>
                ))}
                <p className="ra-nota">{propia ? "Tu lista queda guardada en este navegador y no se manda a ninguna parte." : "Partimos con lo que usa casi todo el mundo. Lo que marques queda en este navegador."}</p>
            </div>

            <div className="ra-cuerpo" data-sube="" style={{ "--i": 3 } as CSSProperties}>
                {/* El dibujo repite lo que dice la lista: para el lector de pantalla basta la lista. */}
                <div className="ra-pantalla" aria-hidden="true">
                    <svg viewBox="0 0 200 200">
                        {[7, 30, DIAS_RADAR].map((d) => <circle key={d} className="ra-anillo" cx="100" cy="100" r={16 + 78 * Math.sqrt(d / DIAS_RADAR)} />)}
                        <path className="ra-cruz" d="M100 4V196M4 100H196" />
                        <g className="ra-barrido"><path d="M100 100L100 4A96 96 0 0 1 167.9 32.1Z" /><path className="ra-aguja" d="M100 100L167.9 32.1" /></g>
                        {puntos.map((q) => <circle key={q.id} className="ra-punto" data-reciente={q.reciente || undefined} data-lejos={(mirando && mirando !== q.programa) || undefined} cx={q.x} cy={q.y} r={q.reciente ? 3.4 : 2.3} style={{ "--g": q.giro } as CSSProperties} />)}
                        <circle className="ra-centro" cx="100" cy="100" r="3" />
                    </svg>
                    <p><span>Al centro, lo de esta semana</span><span>Al borde, hace tres meses</span></p>
                </div>

                <div className="ra-lista">
                    <p className="ra-veredicto" role="status">{veredicto}{nuevas.size ? <span> {nuevas.size === 1 ? "Una es nueva" : `${nuevas.size} son nuevas`} desde tu última visita.</span> : null}</p>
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
                    {limpios.length ? <p className="ra-limpios">Sin fallas en uso en los últimos {DIAS_RADAR} días: {limpios.map((p) => p.nombre).join(", ")}.</p> : null}
                    {versiones.length ? (
                        <div className="ra-versiones"><h3>Versiones que se quedan sin parches</h3>
                            <ul>{versiones.map((v) => { const d = diasEntre(datos.al, v.fin), n = programaPorId(v.programa)?.nombre.replace(/ (?:o|u) .*/, "");
                                return <li key={`${v.programa}-${v.version}`} data-vencida={d < 0 || undefined}><strong>{n} {v.version}</strong> <span>{d < 0 ? `ya no recibe desde el ${fecha(v.fin)}` : d === 0 ? "deja de recibir hoy" : `deja de recibir el ${fecha(v.fin)}, en ${d} ${d === 1 ? "día" : "días"}`}. La más nueva es la {v.sigue}.</span></li>; })}</ul>
                        </div>
                    ) : null}
                </div>
            </div>
            <p className="bp-aviso" data-sube="" style={{ "--i": 4 } as CSSProperties}>Fallas: catálogo de <a href="https://www.cisa.gov/known-exploited-vulnerabilities-catalog" target="_blank" rel="noopener noreferrer">CISA</a>, que solo anota las que ya se usan en ataques. Versiones: <a href="https://endoflife.date/" target="_blank" rel="noopener noreferrer">endoflife.date</a>. Al {fecha(datos.al)}. Que un programa no aparezca no significa que no tenga fallas.</p>
        </>
    );
}
