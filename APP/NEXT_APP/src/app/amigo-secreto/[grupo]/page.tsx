import Link from "next/link";
import { notFound } from "next/navigation";
import { vistaGrupo } from "@/lib/amigo-secreto/datos";
import { leerSesion } from "@/lib/amigo-secreto/sesion";
import { sumarDias } from "@/lib/amigo-secreto/validar";
import { fechaLarga, momento, pesos } from "@/components/amigo-secreto/formato";
import { Globo, NARRADOR, Personaje, caraDe } from "@/components/amigo-secreto/Personaje";
import { Revelacion } from "@/components/amigo-secreto/Revelacion";
import { MisDeseos } from "@/components/amigo-secreto/MisDeseos";
import { PanelOrganizador } from "@/components/amigo-secreto/PanelOrganizador";
import { Conversaciones } from "@/components/amigo-secreto/Conversaciones";
import { Salir } from "@/components/amigo-secreto/Salir";
import "@/components/amigo-secreto/amigo.css";

/** El grupo, como lo ve esta sesión: quien juega ve a quién le regala; quien organiza, los enlaces. Nadie, el sorteo entero. */
export default async function GrupoPage({ params }: { params: Promise<{ grupo: string }> }) {
    const { grupo } = await params;
    const vista = await vistaGrupo(await leerSesion(), grupo);
    if (!vista) notFound();

    const { yo, organizador } = vista;
    const abrieron = vista.personas.filter((p) => p.abrio).length;
    const posicion = (nombre: string) => vista.personas.findIndex((p) => p.nombre === nombre);

    return (
        <main className="as-pagina">
            <header className="as-cabeza">
                <h1>{vista.nombre}</h1>
                <p className="as-meta as-grande">Intercambio el {fechaLarga(vista.fecha)}.{vista.monto !== null ? ` Regalo de hasta ${pesos(vista.monto)}.` : ""}</p>
            </header>

            <section className="as-seccion" aria-labelledby="as-grupo-t">
                <h2 id="as-grupo-t">El grupo</h2>
                <p className="as-meta">{abrieron} de {vista.personas.length} ya abrieron su enlace.</p>
                <ul className="as-personas" aria-label="Personas del grupo">
                    {vista.personas.map((p, i) => {
                        const soy = yo?.nombre === p.nombre;
                        return (
                            <li key={p.nombre}>
                                <Personaje {...caraDe(i)} tenue={!p.abrio} />
                                <span className="as-persona">{p.nombre}</span>
                                <span className="as-estado">{soy ? "tú" : p.abrio ? "entró" : "falta"}</span>
                            </li>
                        );
                    })}
                </ul>
            </section>

            {yo ? (
                <section className="as-seccion" aria-labelledby="as-tuyo-t">
                    <h2 id="as-tuyo-t" className="sr-solo">Tu amigo secreto</h2>
                    <div className="as-dialogo">
                        <Globo cara={NARRADOR}><p>Psst, {yo.nombre}. Ya se sorteó, y nadie más sabe a quién le regalas.</p></Globo>
                        {yo.abiertoEnOtro ? (
                            <Globo cara={NARRADOR}>
                                <p>Tu enlace también se abrió desde otro navegador, el {momento(yo.abiertoEnOtro)}. Si no fuiste tú, avísale a quien organiza.</p>
                            </Globo>
                        ) : null}
                        <Revelacion destino={{ nombre: yo.regalaA.nombre, deseos: yo.regalaA.deseos, cara: caraDe(posicion(yo.regalaA.nombre)) }} />
                        <MisDeseos grupo={vista.id} inicial={yo.deseos} cara={caraDe(posicion(yo.nombre))} />
                    </div>
                </section>
            ) : null}

            {yo ? <Conversaciones grupo={vista.id} /> : null}

            {organizador ? (
                <>
                    {yo ? null : (
                        <div className="as-dialogo">
                            <Globo cara={NARRADOR}><p>Organizas este grupo. Desde aquí reenvías los enlaces y ves quién ya entró; el sorteo no lo ve nadie, tampoco tú.</p></Globo>
                        </div>
                    )}
                    <PanelOrganizador grupo={vista.id} nombreGrupo={vista.nombre} enlaces={organizador.enlaces} como={yo?.nombre ?? null} />
                </>
            ) : null}

            <footer className="as-pie">
                <p className="as-meta">El grupo y todo lo suyo se borran solos el {fechaLarga(sumarDias(vista.fecha, 30))}. Para volver a entrar después de salir, necesitas tu enlace.</p>
                <div className="as-acciones">
                    <Link className="as-boton" href="/amigo-secreto">Mis amigos secretos</Link>
                    <Salir grupo={vista.id} nombreGrupo={vista.nombre} organiza={organizador !== null} />
                </div>
            </footer>
        </main>
    );
}
