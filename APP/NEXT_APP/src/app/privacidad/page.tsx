import { EnlaceCorreo } from "@/components/ui/EnlaceCorreo";
import { PaginaLegal } from "@/modules/legal/PaginaLegal";
import { BotonNoContar } from "@/modules/medidas/BotonNoContar";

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
        <PaginaLegal titulo="Privacidad" actualizado="29 de diciembre de 2026" secciones={[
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
                    <li><strong>Mapa, calles de fuera de Chile:</strong> si tocas «Ver las calles», tu navegador se las pide a <a href="https://openfreemap.org/privacy/" target="_blank" rel="noopener">OpenFreeMap</a>, que recibe tu dirección IP y la zona que miras. La elección queda en tu navegador y se quita en la misma página. Las calles de Chile salen de este sitio.</li>
                    <li><strong>El tiempo del blog:</strong> si tocas «Usar mi ubicación», llega a mi servidor redondeada a cerca de un kilómetro, y con ese punto pido el pronóstico a <a href="https://open-meteo.com/en/terms" target="_blank" rel="noopener">Open-Meteo</a>, sin tu dirección IP. Si escribes una ciudad, le pido esa. No la anoto en ningún registro.</li>
                    <li><strong>Vista 3D del generador de QR:</strong> el visor carga el modelo desde la dirección que escribes.</li>
                </ul>
            </>) },
            { id: "amigo-secreto", titulo: "Amigo secreto", contenido: (<>
                <p>El amigo secreto es la única herramienta que guarda en mi servidor lo que escribes, porque el sorteo tiene que ser el mismo para todo el grupo.</p>
                <ul>
                    <li><strong>Qué se guarda:</strong> el nombre del grupo, la fecha del intercambio, el monto sugerido, los nombres de las personas, los deseos que cada una escribe, a quién le regala cada una y los mensajes del chat. No pido correos ni teléfonos, y estas tablas no guardan direcciones IP.</li>
                    <li><strong>Los enlaces:</strong> de la clave de cada enlace guardo solo una huella (SHA-256). La sesión es una cookie firmada, necesaria para entrar, que vive solo en las páginas del amigo secreto.</li>
                    <li><strong>Quién lo ve:</strong> cada persona ve a quién le regala y los deseos de esa persona. Cada conversación del chat la leen solo sus dos lados, y a quien recibe nunca le digo quién le escribe. Quien organiza ve la lista del grupo y quién abrió su enlace, pero no los mensajes. El panel de administración no tiene una vista de estos datos.</li>
                    <li><strong>Cuándo se borra:</strong> solo, 30 días después de la fecha del intercambio; quien organiza puede borrarlo antes. Estas tablas no entran en las copias de respaldo: lo borrado queda borrado.</li>
                </ul>
            </>) },
            { id: "kit", titulo: "Kit de emergencia", contenido: (<>
                <p>En <a href="/emergencia/kit">el kit de emergencia</a> puedes anotar quiénes viven en tu casa y si alguien toma remedios, está embarazada, usa silla de ruedas o tiene otra condición. Son datos de salud, y no me llegan.</p>
                <ul>
                    <li><strong>Dónde queda:</strong> en ese navegador y en ese equipo. No va en la dirección de la página, en las estadísticas ni en lo que compartes.</li>
                    <li><strong>Quién lo ve:</strong> cualquiera que abra la página en el mismo equipo y navegador. También sale en la hoja si la imprimes.</li>
                    <li><strong>Cuándo se borra:</strong> al tocar «Borrar lo que anoté», que se puede deshacer por 20 segundos, o al borrar los datos del sitio desde los ajustes del navegador. No vence solo. Si desmarcas una condición, se borra también lo que dependía de ella.</li>
                    <li><strong>Las tiendas:</strong> si tocas un enlace para buscar algo, la tienda recibe una palabra corriente, como «linterna», y nunca la condición.</li>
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
                <p>Cuento las visitas con un registro propio, en mi servidor, para saber qué se usa y qué mejorar. Nada de esto pasa por Google Analytics ni por otra empresa. De cada visita queda:</p>
                <ul>
                    <li><strong>Qué abriste:</strong> la página, el sitio desde el que llegaste (solo su nombre, no la dirección completa), cuánto rato la tuviste a la vista y hasta qué parte llegaste.</li>
                    <li><strong>Qué tocaste:</strong> los botones y enlaces que usaste, y en qué punto de la página, para ver qué se entiende y qué no. Lo que escribes, buscas o subes no se registra.</li>
                    <li><strong>Con qué:</strong> el navegador, el sistema, el tipo de equipo y el ancho de la ventana.</li>
                    <li><strong>Desde dónde, a grandes rasgos:</strong> el país, la región y la comuna que las bases públicas asocian a tu dirección IP, y el nombre de la empresa de internet. Se busca en una copia guardada en mi servidor (<a href="https://db-ip.com" target="_blank" rel="noopener">IP Geolocation by DB‑IP</a>), así que tu IP no se manda a nadie. No pido la ubicación de tu equipo.</li>
                    <li><strong>Tu IP, recortada:</strong> sin su última parte, y solo por 30 días. Para no contar dos veces a la misma persona guardo además una huella de la IP hecha con una clave secreta.</li>
                </ul>
                <p>Para contar las visitas quedan en tu navegador dos marcas, sin cookies: un número al azar que dura lo que dura la pestaña y une las páginas de una misma visita, y una que dice que ya habías venido.</p>
                <p>Los toques se borran a los 6 meses y las visitas a los 13. Los registros de seguridad (intentos de ataque) se borran a los 6 meses. Las copias de respaldo del servidor incluyen las visitas, no los toques, y pueden guardarse más tiempo; solo sirven para recuperar el sitio si algo falla.</p>
                <p>Si tu navegador pide no ser rastreado («No rastrear» o Global Privacy Control), queda solo la página, el país y el tipo de equipo. Y si prefieres no contar para nada:</p>
                <BotonNoContar />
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
