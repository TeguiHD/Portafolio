import Link from "next/link";
import { avisosDe, porciento } from "@/lib/estado-servidor";
import { estadoServidor } from "@/services/servidor";

/** El estado de la máquina en tres barras y lo que haya que revisar (la misma fuente que «Servidor»). */
export async function Servidor() {
    const e = await estadoServidor(), avisos = avisosDe(e);
    const medidas = [
        e.memoria && { nombre: "Memoria", v: porciento(e.memoria.usada, e.memoria.total) },
        e.disco && { nombre: "Disco", v: porciento(e.disco.usado, e.disco.total) },
        { nombre: "Procesador", v: porciento(e.carga.minuto, e.carga.nucleos) },
    ].filter((x) => !!x);
    return (
        <section className="hoy-servidor" aria-labelledby="hoy-servidor">
            <h2 id="hoy-servidor">Servidor</h2>
            <dl>
                {medidas.map((m) => (
                    <div key={m.nombre} className="hoy-medida" data-alto={m.v >= 85 ? "" : undefined}>
                        <dt>{m.nombre}</dt>
                        <dd><s aria-hidden="true"><i style={{ width: `${Math.max(2, m.v)}%` }} /></s><b>{m.v} %</b></dd>
                    </div>
                ))}
            </dl>
            <p className="hoy-suave">{avisos.length ? `${avisos[0]!.titulo}${avisos.length > 1 ? ` y ${avisos.length - 1} más por revisar` : ""}.` : "Todo en orden."}</p>
            <Link className="hoy-ir" href="/admin/servidor">Ver el servidor</Link>
        </section>
    );
}
