import Link from "next/link";
import { misGrupos } from "@/lib/amigo-secreto/datos";
import { leerSesion } from "@/lib/amigo-secreto/sesion";
import { fechaLarga } from "@/components/amigo-secreto/formato";
import "@/components/amigo-secreto/amigo.css";

/** «Mis amigos secretos»: los grupos que se abrieron en este navegador, con el papel de cada uno. */
export default async function MisAmigosSecretos() {
    const lista = await misGrupos(await leerSesion());
    // Quien organiza y además juega en un grupo lo ve una sola vez.
    const grupos = new Map<string, { nombre: string; fecha: string; organiza: boolean; como: string | null }>();
    for (const g of lista) {
        const antes = grupos.get(g.id) ?? { nombre: g.nombre, fecha: g.fecha, organiza: false, como: null };
        grupos.set(g.id, { ...antes, organiza: antes.organiza || g.papel === "organizador", como: antes.como ?? g.como });
    }
    const papel = (g: { organiza: boolean; como: string | null }) =>
        g.organiza && g.como ? `Lo organizas y entras como ${g.como}` : g.organiza ? "Lo organizas" : `Entras como ${g.como}`;

    return (
        <main className="as-pagina">
            <h1>Mis amigos secretos</h1>
            {grupos.size > 0 ? (
                <ul className="as-mis" aria-label="Tus grupos">
                    {[...grupos].map(([id, g]) => (
                        <li key={id}>
                            <Link href={`/amigo-secreto/${id}`}>
                                <strong>{g.nombre}</strong>
                                <span>{papel(g)}. Intercambio el {fechaLarga(g.fecha)}.</span>
                            </Link>
                        </li>
                    ))}
                </ul>
            ) : (
                <p className="as-meta as-grande">En este navegador no tienes ningún amigo secreto abierto. Entra con el enlace que te mandaron, o arma uno nuevo.</p>
            )}
            <div className="as-acciones">
                <Link className="as-boton" data-principal={grupos.size === 0 || undefined} href="/herramientas/amigo-secreto">Crear un amigo secreto</Link>
            </div>
        </main>
    );
}
