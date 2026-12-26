import Link from "next/link";
import { notFound } from "next/navigation";
import { planVisible } from "@/lib/plan/ajustes.server";
import { cuentaActual } from "@/lib/plan/cuentas.server";
import { ARREPENTIRSE_DIAS, pesos } from "@/lib/plan/reglas";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import { LecturaHecha } from "@/modules/plan/LecturaHecha";
import { EJEMPLO } from "@/modules/plan/ejemplo";

export default async function Plan() {
    const [plan, cuenta] = await Promise.all([planVisible(), cuentaActual()]); if (!plan) notFound();
    return (
        <Esqueleto>
            <main id="main-content" className="pl-pagina">
                <header className="pl-cabeza">
                    <h1>La IA lee tu CV frente al aviso</h1>
                    <p>Te dice si conviene postular, qué dudas deja tu CV, cómo redactar mejor lo que ya hiciste y qué te pueden preguntar.</p>
                    <p>No agrega experiencia que no tienes: cada cambio se revisa contra tu CV, y si nombra una cifra o una tecnología que no estaba, se descarta.</p>
                    <p className="pl-precio"><strong>{pesos(plan.precio)}</strong> al mes, IVA incluido. Son {plan.lecturas} lecturas cada mes.</p>
                    <div className="pl-botones">
                        <Link className="pl-boton" data-principal href="/plan/cuenta">{cuenta ? "Ir a mi cuenta" : "Suscribirme"}</Link>
                        {cuenta ? null : <Link className="pl-boton" href="/plan/cuenta#entrar">Ya tengo cuenta</Link>}
                    </div>
                    {plan.estado === "prueba" ? <p className="pl-nota">Está en pruebas: solo tú ves esta página.</p> : null}
                </header>

                <div className="pl-parte">
                    <h2>Así responde</h2>
                    <p className="pl-nota">Un CV y un aviso inventados.</p>
                    <LecturaHecha lectura={EJEMPLO} />
                </div>

                <div className="pl-parte">
                    <h2>Cómo se usa</h2>
                    <ol className="pl-pasos">
                        <li><b>Creas una cuenta.</b> Es una clave que guardas tú: no pido nombre ni contraseña.</li>
                        <li><b>Pagas en Mercado Pago.</b> La tarjeta se escribe en su página, nunca en esta.</li>
                        <li><b>Pegas tu CV y el aviso.</b> La respuesta tarda menos de un minuto.</li>
                    </ol>
                </div>

                <div className="pl-parte">
                    <h2>Antes de pagar</h2>
                    <ul className="pl-lista">
                        <li>Cancelas con un botón, y lo pagado sigue sirviendo hasta que se cumpla el mes.</li>
                        <li>Si te arrepientes en los primeros {ARREPENTIRSE_DIAS} días, otro botón devuelve el pago completo.</li>
                        <li>No guardo tu CV ni el aviso. Antes de leerlos se quitan tu nombre, correo, teléfono, RUT y enlaces.</li>
                        <li>Es una opinión escrita por una IA: puede equivocarse, y no asegura que te llamen.</li>
                        <li><Link href="/herramientas/comparar-cv">Comparar tu CV con un aviso</Link> sigue siendo gratis y no necesita cuenta.</li>
                    </ul>
                    <p><Link href="/plan/condiciones">Condiciones y quién vende</Link></p>
                </div>
            </main>
        </Esqueleto>
    );
}
