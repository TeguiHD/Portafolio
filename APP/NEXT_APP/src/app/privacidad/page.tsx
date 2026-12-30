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

/** Cada frase se puede contrastar con el código: qué se guarda está en modules/medidas/fila.ts y el resto, en la ruta que recibe cada dato. */
export default function PrivacyPage() {
    return (
        <PaginaLegal titulo="Privacidad" actualizado="30 de diciembre de 2026" secciones={[
            { id: "introduccion", titulo: "Introducción", contenido: (
                <p>Qué datos quedan cuando usas el sitio y las herramientas de <strong>Nicoholas Lopetegui</strong> (en adelante «el Sitio»), quién más los recibe y cuándo se borran.</p>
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
                    <li><strong>Revisa tu sitio:</strong> mi servidor visita la dirección que escribes, pregunta por ese dominio y sus parecidos al DNS de Cloudflare y, de respaldo, al de Google, y guarda el resultado 10&nbsp;minutos en memoria.</li>
                    <li><strong>¿Dónde es esta foto?:</strong> al soltar una foto, tu navegador calcula su huella (SHA-1) y pregunta por ella a <a href="https://commons.wikimedia.org" target="_blank" rel="noopener noreferrer">Wikimedia Commons</a>, que recibe esa huella y tu dirección IP. La foto no sale de tu equipo.</li>
                    <li><strong>¿Quién me contacta?:</strong> de un correo o un sitio llega a mi servidor solo el dominio, que lo pregunta al DNS de Cloudflare o de Google y a la empresa que administra esa terminación; la respuesta queda 30&nbsp;minutos en memoria. Los teléfonos y las billeteras no salen de tu equipo.</li>
                    <li><strong>¿Está libre el nombre de tu negocio?:</strong> llegan a mi servidor las direcciones que salen de ese nombre, terminadas en .cl y .com, y se preguntan igual que en la herramienta anterior. No anoto cuáles buscaste.</li>
                    <li><strong>Generador de contraseñas, «¿se filtró?»:</strong> si revisas una contraseña que ya usas, tu navegador calcula su huella y manda solo los 5 primeros caracteres al servicio Pwned Passwords de Have I Been Pwned, que ve tu dirección IP. La contraseña no sale de tu equipo y yo no recibo nada.</li>
                    <li><strong>Lápiz:</strong> si tocas «Leer lo escrito», el dibujo de los trazos va a un programa mío en Cloudflare, donde lo lee un modelo de Mistral que devuelve el texto. No lo guardo. Para contar las lecturas del día queda una huella de tu conexión, que se borra antes de 24&nbsp;horas. La imagen de la cámara no sale de tu equipo.</li>
                    <li><strong>Mapa, tu ubicación:</strong> tu punto exacto no se manda. El mapa pide a este sitio los cuadros que lo rodean, de cerca de un kilómetro.</li>
                    <li><strong>Mapa, calles de fuera de Chile:</strong> si tocas «Ver las calles», tu navegador se las pide a <a href="https://openfreemap.org/privacy/" target="_blank" rel="noopener">OpenFreeMap</a>, que recibe tu dirección IP y la zona que miras. La elección queda en tu navegador y se quita en la misma página. Las calles de Chile salen de este sitio.</li>
                    <li><strong>¿Cuánto cambió tu lugar?, fotos de satélite:</strong> si aprietas «Ver cómo era y cómo está», llega a mi servidor el lugar redondeado a cerca de un kilómetro, y con él busco las fotos en el archivo público de <a href="https://registry.opendata.aws/sentinel-2-l2a-cogs/" target="_blank" rel="noopener">Sentinel-2</a>, sin tu dirección IP. No lo anoto en ningún registro.</li>
                    <li><strong>El tiempo del blog:</strong> si tocas «Usar mi ubicación», llega a mi servidor redondeada a cerca de un kilómetro, y con ese punto pido el pronóstico a <a href="https://open-meteo.com/en/terms" target="_blank" rel="noopener">Open-Meteo</a>, sin tu dirección IP. Si escribes una ciudad, le pido esa. No la anoto en ningún registro.</li>
                    <li><strong>Fotos de las noticias y monedas:</strong> al abrir una noticia del blog, tu navegador le pide la foto al medio que la publicó, y en «Mercado», los íconos a CoinGecko. Ven tu dirección IP, no qué página mirabas.</li>
                    <li><strong>Vista 3D del generador de QR:</strong> el visor carga el modelo desde la dirección que escribes.</li>
                </ul>
                <p>Editar Word, Repasar apuntes, Notas y Dividir gastos guardan lo tuyo en ese navegador, para que sigas después. Si el equipo es compartido, bórralo al terminar.</p>
            </>) },
            { id: "amigo-secreto", titulo: "Amigo secreto", contenido: (<>
                <p>El amigo secreto es la única herramienta que guarda en mi servidor lo que escribes, porque el sorteo tiene que ser el mismo para todo el grupo.</p>
                <ul>
                    <li><strong>Qué se guarda:</strong> el nombre del grupo, la fecha del intercambio, el monto sugerido, los nombres de las personas, los deseos que cada una escribe, a quién le regala cada una y los mensajes del chat. No pido correos ni teléfonos, y estas tablas no guardan direcciones IP.</li>
                    <li><strong>Los enlaces:</strong> de la clave de cada enlace guardo solo una huella (SHA-256). La sesión es una cookie firmada, necesaria para entrar, que vive solo en las páginas del amigo secreto.</li>
                    <li><strong>Quién lo ve:</strong> cada persona ve a quién le regala y los deseos de esa persona. Cada conversación del chat la leen solo sus dos lados, y a quien recibe nunca le digo quién le escribe. Quien organiza ve la lista del grupo y quién abrió su enlace, pero no los mensajes. El panel de administración no tiene una vista de estos datos.</li>
                    <li><strong>Cuándo se borra:</strong> solo, 30 días después de la fecha del intercambio; quien organiza puede borrarlo antes. Estas tablas no entran en las copias diarias de respaldo. Sí van en la copia completa del servidor que hago antes de una mantención mayor; guardo las tres últimas.</li>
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
                <p>Lo que anotas en <a href="/manual/comida">la cuenta de la comida</a> también queda solo en ese navegador. Se borra al quitar cada cosa.</p>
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
                <p>Hypersomnia no es mío: se carga desde su propio sitio cuando tocas «Jugar», y ahí ven tu dirección IP.</p>
            </>) },
            { id: "sin-conexion", titulo: "Páginas guardadas en tu equipo", contenido: (
                <p>Tu navegador guarda una copia de las últimas 40 páginas públicas que abriste aquí, para que funcionen sin internet. Esa copia no sale de tu equipo y se borra con los datos del sitio, desde los ajustes del navegador. El acceso, las cotizaciones y el amigo secreto no se guardan.</p>
            ) },
            { id: "analiticas", titulo: "Analíticas y cookies", contenido: (<>
                <p>Cuento las visitas con un registro propio, para saber qué se usa y qué mejorar. No uso Google Analytics ni otro servicio de medición. De cada visita queda:</p>
                <ul>
                    <li><strong>Qué abriste:</strong> la página, el sitio desde el que llegaste (solo su nombre, no la dirección completa), cuánto rato la tuviste a la vista y hasta qué parte llegaste.</li>
                    <li><strong>Qué tocaste:</strong> los botones y enlaces que usaste, y en qué punto de la página, para ver qué se entiende y qué no. Lo que escribes, buscas o subes no se registra.</li>
                    <li><strong>Qué herramienta usaste:</strong> si la abriste, y si copiaste, convertiste o descargaste algo. Nunca el contenido.</li>
                    <li><strong>Con qué:</strong> el navegador, el sistema, el tipo de equipo y el ancho de la ventana.</li>
                    <li><strong>Desde dónde, a grandes rasgos:</strong> el país, la región y la comuna que las bases públicas asocian a tu dirección IP, y el nombre de la empresa de internet. Se busca en una copia guardada en mi servidor (<a href="https://db-ip.com" target="_blank" rel="noopener">IP Geolocation by DB‑IP</a>), sin mandarle tu IP. No pido la ubicación de tu equipo.</li>
                    <li><strong>Tu IP, recortada:</strong> sin su última parte, y solo por 30 días. Para no contar dos veces a la misma persona guardo además una huella de la IP hecha con una clave secreta.</li>
                </ul>
                <p>Para contar las visitas quedan en tu navegador unas marcas, sin cookies: un número al azar que une las páginas de una misma visita y una por cada herramienta que abres, que se van al cerrar la pestaña, y otra que dice que ya habías venido.</p>
                <p>El servidor web anota además cada pedido, con la hora, la página, el sitio de origen, el navegador y la IP sin su última parte. Ese registro se borra solo al llenarse. Y como el sitio se entrega a través de <a href="https://www.cloudflare.com/es-es/privacypolicy/" target="_blank" rel="noopener">Cloudflare</a>, esa empresa ve tu dirección IP completa al pasarte cada página.</p>
                <p>Los toques se borran a los 6 meses, y las visitas y los usos de herramientas a los 13. Los registros de seguridad (intentos de ataque y excesos de pedidos, con la página, el navegador, el idioma, el sitio de origen, la ciudad, la red y una huella de la IP) se borran a los 6&nbsp;meses. Solo al entrar con una cuenta queda la IP completa, para avisar si alguien entra desde un lugar nuevo.</p>
                <p>Cada día sale una copia cifrada de la base a mi correo, con las visitas y sin los toques; las copias completas del servidor traen todo. Pueden guardarse más tiempo y solo sirven para recuperar el sitio si algo falla.</p>
                <p>Si tu navegador pide no ser rastreado («No rastrear» o Global Privacy Control), queda solo la página, el país y el tipo de equipo; el uso de herramientas no se cuenta. Y si prefieres no contar para nada:</p>
                <BotonNoContar />
                <p>El registro del servidor web sigue anotando el pedido, con tu IP sin la última parte.</p>
                <p>No utilizo cookies de rastreo publicitario ni vendo datos a terceros.</p>
            </>) },
            { id: "formularios", titulo: "Formularios de contacto", contenido: (
                <p>Si decides contactarme a través de los formularios disponibles o por correo electrónico, la información que proporciones (nombre, correo, mensaje) la uso solo para responderte. Queda guardada en el sitio y me llega por correo, que pasa por Cloudflare y queda en Gmail. No tiene fecha de borrado: si quieres que la quite, pídemelo. Para frenar el spam, junto al mensaje se guarda una huella (hash) de tu IP, no la IP en sí, y el tipo de navegador.</p>
            ) },
            { id: "cotizaciones", titulo: "Cotizaciones y firmas", contenido: (
                <><p>Si eres cliente y firmas una cotización en el portal, guardo como respaldo el documento que firmaste, lo que respondiste en él, tu nombre, tu RUT, el dibujo de tu firma, la fecha, el navegador y una huella de tu IP. Lo vemos tú, con tu acceso, y yo. No se borra solo, porque es el respaldo de un acuerdo.</p>
                <p>Cada entrada al portal, o intento fallido, queda anotada con su fecha, el país, la ciudad, el navegador, el tipo de equipo y la IP cifrada; con el código de una cotización, solo el navegador y una huella de la IP. Eso lo veo solo yo y se borra a los 12&nbsp;meses.</p></>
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
