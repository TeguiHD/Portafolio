import Link from "next/link";
import { avisosDe } from "@/lib/estado-servidor";
import { maquinaAhora } from "@/services/muestras";
import { estadoServidor } from "@/services/servidor";

const ESTA = { holgada: "Holgada", exigida: "Exigida", saturada: "Saturada" } as const;

/** El estado de la máquina en tres barras y lo que haya que revisar (la misma fuente que «Servidor»). */
export async function Servidor() {
    const [e, { veredicto: v, muestra: m }] = await Promise.all([estadoServidor(), maquinaAhora()]), avisos = avisosDe(e);
    // Lo mismo que muestra «Servidor»: la carga del sistema decía otra cosa que el uso y confundía.
    const medidas = [["Memoria", m.memoria], ["Disco", m.disco], ["Procesador", m.cpu]].map(([nombre, x]) => ({ nombre: nombre as string, v: Math.round(x as number) }));
    return (
        <section className="hoy-servidor" aria-labelledby="hoy-servidor">
            <h2 id="hoy-servidor">Servidor</h2>
            <p className="hoy-suave"><b>{ESTA[v.nivel]}.</b> {v.motivo}</p>
            <dl>
                {medidas.map((x) => (
                    <div key={x.nombre} className="hoy-medida" data-alto={x.v >= 85 ? "" : undefined}>
                        <dt>{x.nombre}</dt>
                        <dd><s aria-hidden="true"><i style={{ width: `${Math.max(2, x.v)}%` }} /></s><b>{x.v}&nbsp;%</b></dd>
                    </div>
                ))}
            </dl>
            <p className="hoy-suave">{avisos.length ? `${avisos[0]!.titulo}${avisos.length > 1 ? ` y ${avisos.length - 1} más por revisar` : ""}.` : "Nada por revisar."}</p>
            <Link className="hoy-ir" href="/admin/servidor">Ver el servidor</Link>
        </section>
    );
}
