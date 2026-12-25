"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { NotebookPen } from "lucide-react";
import type { ApunteFila } from "./datos.server";
import { alHaberNuevo, anotar } from "./eventos";
import { nombrar } from "./texto";
import "./apuntes.css";

/** Los apuntes de un cliente en su ficha. Lo que se anota desde aquí queda atado a ese cliente. */
export function Atados({ apuntes, cliente }: { apuntes: ApunteFila[]; cliente: { id: string; nombre: string } }) {
    const router = useRouter();
    useEffect(() => alHaberNuevo(() => router.refresh()), [router]);
    return (
        <section aria-labelledby="apuntes-cliente">
            <div className="ap-atados-cab">
                <h2 id="apuntes-cliente">Apuntes</h2>
                <button type="button" className="ap-boton" aria-haspopup="dialog" onClick={() => anotar({ cliente })}><NotebookPen size={16} aria-hidden="true" />Anotar</button>
            </div>
            {apuntes.length ? (
                <ul className="ap-atados">
                    {apuntes.map((a) => (
                        <li key={a.id}><Link href={`/admin/apuntes?ver=${a.id}`}><b>{nombrar({ titulo: a.titulo, texto: a.extracto, url: a.url })}</b>{a.reservado ? <span>Reservado</span> : a.titulo && a.extracto ? <span>{a.extracto}</span> : null}</Link></li>
                    ))}
                </ul>
            ) : <p className="ap-atados-vacio">Nada anotado. Aquí queda lo que acuerdes con {cliente.nombre}: llamadas, cambios, claves de prueba.</p>}
        </section>
    );
}
