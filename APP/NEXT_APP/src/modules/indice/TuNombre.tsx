import type { RevisionDominio } from "@/lib/tools/dominio-revision";
import { busquedasDe } from "@/lib/tools/dominio-buscar";
import { Copiar } from "./Cliente";

const CORREO = {
    protegido: ["Es difícil.", "pide frenar los correos falsos."],
    "a medias": ["Sí.", "vigila los correos falsos, pero no pide frenarlos."],
    abierto: ["Sí.", "no pide frenar los correos falsos."],
    "no se sabe": ["No se pudo saber.", "no contestó a tiempo. Prueba de nuevo en un rato."],
} as const;
const MARCA = { bien: "si", "a medias": "no", falta: "no", "no hallada": "nd", "sin datos": "nd" } as const;
const ESTADO = { bien: "Bien", "a medias": "A medias", falta: "Falta", "no hallada": "No hallada", "sin datos": "Sin datos" } as const;

/** Lo que otra persona puede hacer con tu nombre: mandar correos como si fueras tú o inscribir un dominio que se confunde con el tuyo. */
export function TuNombre({ r, id }: { r: RevisionDominio; id: string }) {
    if (!r.correo) return <p className="ix-nombre-nada">{r.existe === false ? `${r.dominio} no existe en el DNS.` : `El DNS de ${r.dominio} no contestó. Si es tuyo, avísale a tu proveedor.`}</p>;
    const [corta, resto] = CORREO[r.correo.respuesta];
    return (
        <>
            <section aria-labelledby={`${id}-correo`}>
                <h2 id={`${id}-correo`}>¿Pueden mandar correos en tu nombre?</h2>
                <p className="ix-nombre-dice"><b>{corta}</b> {r.dominio} {resto}</p>
                <ul className="ix-controles">
                    {r.correo.filas.map((f) => (
                        <li key={f.id} data-ok={MARCA[f.estado]}>
                            <span className="ix-marca" aria-hidden="true" />
                            <div><p><b>{f.nombre}</b> <span className={MARCA[f.estado] === "si" ? "sr-only" : "ix-estado"}>{ESTADO[f.estado]}</span></p><p className="ix-arreglo">{f.texto}</p></div>
                        </li>
                    ))}
                </ul>
                {r.correo.lineas.length > 0 && (
                    <div className="ix-lineas">
                        <h3>Para agregar en tu DNS, como registro TXT</h3>
                        <dl>{r.correo.lineas.map((l, i) => <div key={l.nombre}><dt id={`${id}-linea-${i}`}>{l.nombre}</dt><dd><code>{l.valor}</code> <Copiar texto={l.valor} etiqueta="Copiar" describe={`${id}-linea-${i}`} /><span>{l.nota}</span></dd></div>)}</dl>
                    </div>
                )}
                <p className="ix-enlaces"><a className="enlace-ir" href={`/herramientas/dns?dominio=${encodeURIComponent(r.dominio)}&ver=correo`}>Ver cada registro</a></p>
            </section>
            <section aria-labelledby={`${id}-parecidos`}>
                <h2 id={`${id}-parecidos`}>Dominios que se confunden con el tuyo</h2>
                <p className="ix-nombre-dice">
                    {r.parecidos.length ? <><b>{r.parecidos.length}</b> de los {r.preguntados} parecidos que busqué ya {r.parecidos.length === 1 ? "existe" : "existen"}. Pueden ser de otra empresa.</> : <>Ninguno de los {r.preguntados} parecidos que busqué existe.</>}
                    {r.sinRespuesta > 0 && ` ${r.sinRespuesta} no ${r.sinRespuesta === 1 ? "contestó" : "contestaron"}.`}
                </p>
                {r.parecidos.length > 0 && <ul className="ix-parecidos">{r.parecidos.map((p) => <li key={p.dominio}><b translate="no">{p.dominio}</b><span>{p.mismosServidores ? "Usa tus mismos servidores: puede ser tuyo" : p.motivo}</span></li>)}</ul>}
                {r.parecidos.some((p) => p.dominio.endsWith(".cl") && !p.mismosServidores) && <p className="ix-enlaces"><a className="enlace-ir" href="https://www.nic.cl/normativa/reglamentacion.html" target="_blank" rel="noopener noreferrer">Cómo se reclama un .cl en NIC Chile</a></p>}
            </section>
            <section aria-labelledby={`${id}-google`}>
                <h2 id={`${id}-google`}>Qué muestra Google de tu sitio</h2>
                <p className="ix-nombre-dice">Cada línea abre la búsqueda en Google. Si aparece algo que no debía estar a la vista, primero sácalo de tu sitio y después <a href="https://search.google.com/search-console/removals" target="_blank" rel="noopener noreferrer">pide que lo quite</a>.</p>
                <ul className="ix-buscar">{busquedasDe(r.dominio).map((b) => <li key={b.que}><a href={b.url} target="_blank" rel="noopener noreferrer"><b>{b.que}</b><span>{b.para}</span></a></li>)}</ul>
            </section>
        </>
    );
}
