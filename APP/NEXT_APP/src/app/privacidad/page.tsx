import { EnlaceCorreo } from "@/components/ui/EnlaceCorreo";
import { PaginaLegal } from "@/modules/legal/PaginaLegal";

export const metadata = {
    // absolute evita que el template "%s | Nicoholas Lopetegui" del root
    // layout vuelva a sufijar un title que ya trae el sufijo incluido.
    title: { absolute: "Política de Privacidad | Nicoholas Lopetegui" },
    description: "Qué datos recoge devnico.cl: analítica de visitas, el formulario de contacto, los avisos y las herramientas, que procesan tus datos en el navegador.",
    alternates: { canonical: "/privacidad" },
};

/** Mismo texto que antes; cambió la presentación y el correo de contacto (contacto@, confirmado por el titular). */
export default function PrivacyPage() {
    return (
        <PaginaLegal titulo="Privacidad" actualizado="23 de diciembre de 2026" secciones={[
            { id: "introduccion", titulo: "Introducción", contenido: (
                <p>Esta política de privacidad describe cómo se maneja la información en el sitio web y las herramientas de <strong>Nicoholas Lopetegui</strong> (en adelante «el Sitio»). Mi compromiso es la transparencia técnica y el respeto absoluto por tus datos.</p>
            ) },
            { id: "herramientas", titulo: "Herramientas y procesamiento de datos", contenido: (<>
                <p>La mayoría de las herramientas disponibles en este Sitio (como el generador de QR, el probador de regex o el conversor de unidades) están diseñadas para funcionar del lado del cliente.</p>
                <ul>
                    <li><strong>Procesamiento local:</strong> los datos que ingresas (texto para QR, contraseñas generadas, cadenas regex) se procesan directamente en tu navegador y <strong>no se envían</strong> a mis servidores para su almacenamiento.</li>
                    <li><strong>Sin persistencia:</strong> no guardo registros de las contraseñas generadas ni del contenido de tus códigos QR.</li>
                </ul>
                <p>Las excepciones, con lo que sale de tu equipo en cada una:</p>
                <ul>
                    <li><strong>Probador de regex, funciones con IA:</strong> si usas «Generar con IA» o «Generar ejemplos», la descripción o el patrón (nunca el texto de prueba) van a mi servidor y de ahí al modelo Mistral que corre en Cloudflare (Workers AI). No guardo lo que escribes: en el registro de uso queda cuántos caracteres tenía, si funcionó y cuánto tardó, con un hash de tu IP en vez de la IP.</li>
                    <li><strong>Verificador DNS:</strong> el dominio que escribes va a mi servidor, que lo consulta a seis resolvedores públicos; la respuesta queda 30 segundos en memoria.</li>
                    <li><strong>Generador de contraseñas, «¿se filtró?»:</strong> si revisas una contraseña que ya usas, tu navegador calcula su huella y manda solo los 5 primeros caracteres al servicio Pwned Passwords de Have I Been Pwned, que ve tu dirección IP. La contraseña no sale de tu equipo y yo no recibo nada.</li>
                    <li><strong>Quitar fondo y encajar al sujeto:</strong> la primera vez, el navegador descarga el modelo desde el servidor de IMG.LY (staticimgly.com); la foto no sale de tu equipo.</li>
                    <li><strong>Vista 3D del generador de QR:</strong> el visor carga el modelo desde la dirección que escribes.</li>
                </ul>
            </>) },
            { id: "amigo-secreto", titulo: "Amigo secreto", contenido: (<>
                <p>El amigo secreto es la única herramienta que guarda en mi servidor lo que escribes, porque el sorteo tiene que ser el mismo para todo el grupo.</p>
                <ul>
                    <li><strong>Qué se guarda:</strong> el nombre del grupo, la fecha del intercambio, el monto sugerido, los nombres de las personas, los deseos que cada una escribe y a quién le regala cada una. No pido correos ni teléfonos, y estas tablas no guardan direcciones IP.</li>
                    <li><strong>Los enlaces:</strong> de la clave de cada enlace guardo solo una huella (SHA-256). La sesión es una cookie firmada, necesaria para entrar, que vive solo en las páginas del amigo secreto.</li>
                    <li><strong>Quién lo ve:</strong> cada persona ve a quién le regala y los deseos de esa persona. Quien organiza ve la lista del grupo y quién abrió su enlace. El panel de administración no tiene una vista de estos datos.</li>
                    <li><strong>Cuándo se borra:</strong> solo, 30 días después de la fecha del intercambio; quien organiza puede borrarlo antes. Estas tablas no entran en las copias de respaldo: lo borrado queda borrado.</li>
                </ul>
            </>) },
            { id: "avisos", titulo: "Avisos del navegador", contenido: (<>
                <p>Los avisos del blog llegan solo si los activas con la campana, y no piden nombre ni correo.</p>
                <ul>
                    <li><strong>Qué se guarda:</strong> la dirección de avisos que tu navegador genera para este sitio, las claves con que se cifra cada aviso, los temas y el ritmo que elegiste y tu zona horaria, para no escribirte de noche. También, por tres días, qué notas ya te llegaron, para no repetirlas.</li>
                    <li><strong>Por dónde pasan:</strong> los entrega el servicio de tu navegador (Google, Mozilla, Apple o Microsoft). El contenido va cifrado y ese servicio no puede leerlo.</li>
                    <li><strong>Cómo se borra:</strong> con «Apagar» en la misma campana. Si quitas el permiso desde el navegador, la dirección deja de funcionar y se elimina en el siguiente envío.</li>
                </ul>
            </>) },
            { id: "juegos", titulo: "Juegos por enlace", contenido: (<>
                <p>Los juegos son gratis y sin cuenta. Contra el bot o de a dos en el mismo equipo, nada del partido sale de tu navegador, y tus marcadores quedan ahí. Al jugar por enlace, como en Taca-taca, Pichanga o Pool:</p>
                <ul>
                    <li><strong>Quién se conecta con quién:</strong> los navegadores se comunican directo entre ellos, así que el equipo de cada persona de la sala puede conocer la dirección IP de los demás. Comparte el enlace solo con gente que conoces.</li>
                    <li><strong>La sala:</strong> un servicio mío en Cloudflare los presenta (ve la dirección IP de cada uno para que se encuentren) y, si la conexión directa no resulta, pasa los movimientos del partido. No los guarda. De la sala quedan el código y una clave al azar por jugador, y se borran cinco minutos después de que se vacía.</li>
                    <li><strong>Lo que no hay:</strong> chat, nombres, micrófono ni cámara.</li>
                </ul>
            </>) },
            { id: "sin-conexion", titulo: "Páginas guardadas en tu equipo", contenido: (
                <p>Tu navegador guarda una copia de las últimas 40 páginas públicas que abriste aquí, para que funcionen sin internet. Esa copia no sale de tu equipo y se borra con los datos del sitio, desde los ajustes del navegador. El acceso, las cotizaciones y el amigo secreto no se guardan.</p>
            ) },
            { id: "analiticas", titulo: "Analíticas y cookies", contenido: (<>
                <p>Cuento las visitas con un registro propio, en mi servidor, para saber qué se usa y qué mejorar. De cada visita queda:</p>
                <ul>
                    <li>La página o la herramienta que abriste, y el sitio desde el que llegaste (solo su nombre, no la dirección completa).</li>
                    <li>El navegador, el tipo de equipo y, en las herramientas, el país.</li>
                    <li>Una huella de tu dirección IP hecha con una clave secreta, para no contar dos veces a la misma persona. La IP no se guarda.</li>
                </ul>
                <p>Se borra solo a los 13 meses. Los registros de seguridad (intentos de ataque) se borran a los 6 meses.</p>
                <p>No utilizo cookies de rastreo publicitario ni vendo datos a terceros.</p>
            </>) },
            { id: "formularios", titulo: "Formularios de contacto", contenido: (
                <p>Si decides contactarme a través de los formularios disponibles o por correo electrónico, la información que proporciones (nombre, correo, mensaje) será utilizada exclusivamente para responder a tu consulta. Estos datos no se añaden a listas de marketing sin tu consentimiento explícito. Para frenar el spam, junto al mensaje se guarda una huella (hash) de tu IP, no la IP en sí, y el tipo de navegador.</p>
            ) },
            { id: "enlaces", titulo: "Enlaces externos", contenido: (
                <p>El Sitio puede contener enlaces a sitios web de terceros (como GitHub, LinkedIn o recursos de documentación). No soy responsable de las prácticas de privacidad o el contenido de esos sitios externos.</p>
            ) },
            { id: "contacto", titulo: "Contacto", contenido: (<>
                <p>Si tienes preguntas técnicas sobre cómo funcionan mis herramientas o sobre esta política, puedes escribirme directamente.</p>
                <p><EnlaceCorreo usuario="contacto" dominio="devnico.cl" /></p>
            </>) },
        ]} />
    );
}
