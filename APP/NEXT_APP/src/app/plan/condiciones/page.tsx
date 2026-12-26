import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { leerPlan } from "@/lib/plan/ajustes.server";
import { zonaAbierta } from "@/lib/plan/http";
import { ARREPENTIRSE_DIAS, GRACIA_DIAS, pesos } from "@/lib/plan/reglas";
import { PaginaLegal } from "@/modules/legal/PaginaLegal";
import { Imprimir } from "@/modules/plan/Imprimir";

export const metadata: Metadata = { title: "Condiciones del plan" };

export default async function Condiciones() {
    if (!(await zonaAbierta())) notFound();
    const { precio, lecturas, vendedor: v } = await leerPlan();
    return (
        <PaginaLegal titulo="Condiciones" actualizado="26 de diciembre de 2026" cierre={<div className="lg-decide"><Imprimir /><Link href="/plan/cuenta">Volver a tu cuenta</Link></div>} secciones={[
            { id: "quien", titulo: "Quién vende", contenido: v.nombre ? <p>{v.nombre}, RUT {v.rut.replace(/-/g, "\u2011")}, con domicilio en {v.domicilio}. Para cualquier cosa, escribe a <a href={`mailto:${v.correo}`}>{v.correo}</a>.</p> : <p>El plan todavía no está a la venta.</p> },
            { id: "que", titulo: "Qué compras", contenido: <><p>{lecturas} lecturas por mes. En cada una, una inteligencia artificial compara el CV y el aviso que pegas, y responde con dudas, cambios de redacción y preguntas de entrevista. El cupo parte de nuevo el día 1 de cada mes, y lo que no uses no se acumula.</p><p>Es una opinión automática: puede tener errores y no asegura que te llamen ni que te contraten. Tú decides qué usar. Necesitas un navegador al día y conexión a internet.</p></> },
            { id: "precio", titulo: "Precio y cobro", contenido: <><p>{pesos(precio)} al mes, con IVA incluido. El primer cobro es al suscribirte y los siguientes cada mes, el mismo día, hasta que canceles. Cobra Mercado Pago con el medio que elijas en su página; aquí no se escribe ni se guarda ninguna tarjeta.</p><p>Si un cobro no pasa, Mercado Pago lo reintenta y puedes seguir usando el plan {GRACIA_DIAS} días más. El precio con que te suscribiste no cambia mientras no canceles.</p></> },
            { id: "cancelar", titulo: "Cancelar", contenido: <p>Cuando quieras, con un botón en <Link href="/plan/cuenta">tu cuenta</Link>, sin explicar por qué. También puedes hacerlo en tu cuenta de Mercado Pago, en Suscripciones. No se cobra de nuevo, y puedes usar lo pagado hasta que se cumpla el mes.</p> },
            { id: "arrepentirse", titulo: "Arrepentirte", contenido: <p>Tienes {ARREPENTIRSE_DIAS} días desde el primer pago para deshacer la compra, aunque ya la hayas usado. Un botón en tu cuenta cancela la suscripción y devuelve el pago completo al mismo medio.</p> },
            { id: "falla", titulo: "Si algo falla", contenido: <p>Si la inteligencia artificial no responde, esa lectura no se cuenta. Si el servicio no funciona por varios días o dejo de ofrecerlo, puedes pedir la devolución de lo que no alcanzaste a usar. Esto se suma a los derechos que te da la Ley 19.496 de protección al consumidor; si no llegamos a acuerdo, puedes reclamar en el <a href="https://www.sernac.cl" rel="noopener noreferrer" target="_blank">Sernac</a>.</p> },
            { id: "cuenta", titulo: "Tu cuenta y tu clave", contenido: <p>La cuenta es una clave que se muestra una sola vez y que guardas tú. Quien la tenga puede entrar, así que no la compartas. Si la pierdes, escríbeme con el número de operación de tu pago y te doy otra; la anterior deja de servir.</p> },
            { id: "datos", titulo: "Tus datos", contenido: <><p>No pido tu nombre. Tu correo se lo paso a Mercado Pago para abrir el pago y no lo guardo. Guardo la huella de tu clave, las fechas y montos de tus pagos con su número de operación, y cuántas lecturas llevas en el mes.</p><p>Tu CV y el aviso se usan para responder y no los guardo. Antes de leerlos, el servidor les quita correos, teléfonos, RUT, enlaces y la primera línea si parece un nombre; revisa igual que no quede nada que no quieras enviar. El texto lo lee un modelo de Anthropic, de OpenAI o de Cloudflare, que pueden conservarlo un tiempo según sus reglas. Mercado Pago trata tus datos de pago según sus propias reglas.</p><p>Una cuenta que nunca pagó se borra sola a los 90 días sin uso. Para borrar la tuya antes, escríbeme. Lo demás está en <Link href="/privacidad">Privacidad</Link>.</p></> },
            { id: "cambios", titulo: "Si esto cambia", contenido: <p>Al suscribirte queda anotada la versión de estas condiciones que aceptaste. Si cambian en algo que te perjudique, las nuevas no valen para tu suscripción en curso.</p> },
        ]} />
    );
}
