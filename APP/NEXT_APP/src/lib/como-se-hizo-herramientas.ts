import type { EstudioHerramienta } from "./como-se-hizo";

/**
 * El estudio de cada herramienta (sección «Cómo se hizo»). Cada frase sale del código de la herramienta, de sus pruebas
 * (tests/e2e) o de los diseños de noviembre de 2026 (docs/superpowers/specs/2026-11-21-herramientas-*); los parámetros
 * chilenos, de la investigación del 22-11-2026 con fuentes primarias. Las fuentes enlazadas respondieron 200 el 24-11-2026.
 * Donde algo no tiene prueba, el texto lo dice.
 */
export const ESTUDIOS_HERRAMIENTAS: Record<string, EstudioHerramienta> = {
    "convertir-imagen": {
        para: "Pasar una imagen, o hasta 20 a la vez, a WebP, PNG o JPG cuando una web, un formulario o un programa pide otro formato.",
        reviso: "Las firmas de archivo de PNG (W3C), WebP (RFC 9649), GIF y AVIF, para reconocer cada imagen por sus bytes, y la especificación de canvas de WHATWG, que crea el archivo nuevo.",
        funciona: "Corre en tu navegador. Reconoce el formato por los primeros bytes y no por la extensión, que cualquiera cambia al renombrar. Un lote se procesa de a una imagen, porque decodificar 20 juntas puede agotar la memoria de un celular.",
        comprueba: "Las pruebas suben un PNG de 320 × 240 y reciben uno de la misma medida, bajan un lote de tres en ZIP, rechazan un audio disfrazado de WebP y avisan el límite al pasar de 16.000 px.",
        fuentes: [
            { nombre: "PNG, tercera edición: firma del archivo (W3C)", url: "https://www.w3.org/TR/png-3/#5PNG-file-signature" },
            { nombre: "RFC 9649: WebP Image Format", url: "https://www.rfc-editor.org/rfc/rfc9649" },
            { nombre: "HTML: canvas.toBlob (WHATWG)", url: "https://html.spec.whatwg.org/multipage/canvas.html#dom-canvas-toblob" },
        ],
    },
    "recortar-imagen": {
        para: "Recortar una foto a la proporción que pide una red (1:1, 16:9, 9:16, 4:5 y otras), girarla y bajarla en PNG, JPG o WebP.",
        reviso: "La documentación de react-easy-crop 5.5.6, para el encuadre, el zoom y el giro, y la de @imgly/background-removal 1.7.0, para encajar el recorte al sujeto.",
        funciona: "Corre en tu navegador. Para encajar al sujeto, un modelo de segmentación analiza en segundo plano una copia de 512 px como máximo, que basta para una caja de recorte. La máscara se guarda por imagen: cambiar el margen o la proporción no vuelve a correr el modelo.",
        comprueba: "Una prueba encaja una figura y mide que quede entera y centrada; otra gira la imagen 90° y revisa dónde cae cada esquina. El archivo 1:1 sale con el mismo ancho y alto.",
        fuentes: [
            { nombre: "react-easy-crop", url: "https://github.com/ValentinH/react-easy-crop" },
            { nombre: "@imgly/background-removal", url: "https://github.com/imgly/background-removal-js" },
        ],
    },
    "quitar-fondo": {
        para: "Separar a la persona u objeto del fondo de una foto y bajar un PNG transparente o con un color, retocando el borde con un pincel.",
        reviso: "remove.bg, el 21-11-2026: frente a él se dejó a la vista que la descarga sale sin marca de agua, porque es cierto y es una diferencia. El recorte sigue la documentación de @imgly/background-removal 1.7.0.",
        funciona: "Corre en tu navegador con @imgly/background-removal 1.7.0 y su modelo IS-Net, que se descarga de este mismo sitio la primera vez y queda guardado. Trabaja en segundo plano para que el avance y el botón de cancelar sigan respondiendo; la foto no se sube.",
        comprueba: "Una prueba pasa por el modelo una figura de forma conocida y compara el recorte con ella. Otras revisan el editor manual: el pincel deja el centro transparente, deshacer y rehacer funcionan y el PNG descargado conserva su tamaño.",
        fuentes: [
            { nombre: "@imgly/background-removal", url: "https://github.com/imgly/background-removal-js" },
            { nombre: "DIS: el proyecto de IS-Net", url: "https://github.com/xuebinqin/DIS" },
        ],
    },
    "convertir-ico": {
        para: "Armar un archivo .ico con varios tamaños, de 16 a 256 px, desde un logo, para el favicon clásico o para íconos de Windows.",
        reviso: "La estructura de íconos que documenta Microsoft: una cabecera de 6 bytes y una entrada de 16 bytes por tamaño, con cada tamaño guardado como PNG dentro del archivo.",
        funciona: "Corre en tu navegador: dibuja cada tamaño sin deformar la imagen y arma el .ico byte a byte, sin bibliotecas externas. El generador de favicons usa ese mismo armado.",
        comprueba: "Una prueba agrega el tamaño de 256 px y lee el .ico descargado: cuatro imágenes, la de 256 anotada como 0 (así lo pide el formato) y la primera, un PNG de 16 px con la esquina transparente.",
        fuentes: [
            { nombre: "Icons (Microsoft Learn)", url: "https://learn.microsoft.com/en-us/previous-versions/ms997538(v=msdn.10)" },
        ],
    },
    "comprimir-imagen": {
        para: "Bajar el peso de una imagen, o de hasta 20, eligiendo la calidad o el máximo en KB que pide un formulario o una plataforma.",
        reviso: "TinyPNG, el 21-11-2026, junto a otras herramientas sueltas del rubro: de ahí salieron el título centrado y la línea que dice dónde se procesa. La calidad se pasa al codificador del navegador, como define la especificación de canvas.",
        funciona: "Corre en tu navegador. Con un peso objetivo, una búsqueda binaria encuentra la mayor calidad entre 40 y 92 que quepa; si ni con 40 alcanza, achica la imagen. No baja de 40 porque ahí los defectos de la compresión se vuelven muy visibles.",
        comprueba: "Las pruebas suben un JPEG y confirman que sale en JPEG, piden 1 KB y esperan el aviso de si se logró, y revisan que mantener «Comparar» muestre el original.",
        fuentes: [
            { nombre: "HTML: canvas.toBlob y su calidad (WHATWG)", url: "https://html.spec.whatwg.org/multipage/canvas.html#dom-canvas-toblob" },
        ],
    },
    "redimensionar": {
        para: "Cambiar el ancho y el alto de una imagen, o de hasta 20, con medidas listas para Instagram, YouTube, Facebook, LinkedIn, Full HD y 4K.",
        reviso: "La especificación de canvas de WHATWG: drawImage para ajustar, cubrir o estirar, el suavizado en calidad alta al escalar y toBlob para guardar el resultado.",
        funciona: "Corre en tu navegador: dibuja la imagen en un lienzo del tamaño pedido, con la proporción fija si así se elige. Lee «1.080» como mil ochenta y no como 1,08, que redondeado daba 1 px.",
        comprueba: "Una prueba sube un PNG de 320 × 240, escribe 160 de ancho con la proporción fija y confirma que el archivo descargado mide 160 × 120; otra, que un JPEG sale en JPEG.",
        fuentes: [
            { nombre: "HTML: imageSmoothingQuality (WHATWG)", url: "https://html.spec.whatwg.org/multipage/canvas.html#dom-context-2d-imagesmoothingquality" },
        ],
    },
    "paleta-colores": {
        para: "Sacar los colores principales de una foto o un logo, en HEX, RGB y HSL, y llevarlos a CSS como variables.",
        reviso: "CSS Color 4 del W3C, para pasar de RGB a HSL y escribir hsl(), y las propiedades personalizadas de CSS, para el archivo de variables.",
        funciona: "Corre en tu navegador: lee los píxeles de una copia de 320 px, agrupa los colores parecidos, descarta los casi iguales y cuenta cada píxel en el color más cercano, así el «Dominante» es el de mayor porcentaje. Cada color es el promedio de su grupo.",
        comprueba: "Una prueba descarga el CSS y confirma que trae :root, --palette-1 y al menos dos colores distintos; otra, que los porcentajes van de mayor a menor, con el «Dominante» primero.",
        fuentes: [
            { nombre: "CSS Color 4: de RGB a HSL (W3C)", url: "https://www.w3.org/TR/css-color-4/#rgb-to-hsl" },
            { nombre: "CSS Custom Properties (W3C)", url: "https://www.w3.org/TR/css-variables-1/" },
        ],
    },
    "marca-agua": {
        para: "Poner un texto o un logo sobre una foto, en una esquina, al centro o en mosaico, para que el crédito viaje con la imagen.",
        reviso: "La API de canvas 2D de WHATWG: la opacidad, la medida y el dibujo del texto, el giro y la exportación en el formato de la foto original.",
        funciona: "Corre en tu navegador. El tamaño y el espaciado van en porcentaje del ancho, para que la marca se vea igual en una foto de 800 px que en una de 6.000 px. La vista previa mide hasta 1.600 px; la descarga, la foto completa, con la misma composición.",
        comprueba: "Una prueba deja el texto vacío y confirma que no se puede descargar; con un texto al centro y al 100 %, el PNG descargado mide 320 × 240 y cambian más de 100 valores de color.",
        fuentes: [
            { nombre: "HTML: el elemento canvas (WHATWG)", url: "https://html.spec.whatwg.org/multipage/canvas.html" },
        ],
    },
    "favicon": {
        para: "Generar desde un logo los íconos de un sitio: ocho PNG de 16 a 512 px, un favicon.ico, el site.webmanifest y las etiquetas HTML, en un ZIP.",
        reviso: "El HTML de WHATWG para rel=\"icon\" con sizes, el manifiesto de aplicaciones web del W3C y la guía de Apple para el apple-touch-icon.",
        funciona: "Corre en tu navegador: dibuja los ocho tamaños sin deformar el logo, arma el .ico con 16, 32 y 48 px y empaqueta todo con JSZip. El ícono de Apple sale siempre opaco, porque iOS pinta de negro la transparencia.",
        comprueba: "Una prueba abre el ZIP y confirma que trae ocho PNG cuadrados, que cada ícono del manifiesto está adentro y que las instrucciones traen las etiquetas con href=\"/favicon.ico\".",
        fuentes: [
            { nombre: "HTML: rel=\"icon\" (WHATWG)", url: "https://html.spec.whatwg.org/multipage/links.html#rel-icon" },
            { nombre: "Web Application Manifest (W3C)", url: "https://www.w3.org/TR/appmanifest/" },
            { nombre: "Configuring Web Applications (Apple)", url: "https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariWebContent/ConfiguringWebApplications/ConfiguringWebApplications.html" },
        ],
    },
    "qr": {
        para: "Crear códigos QR para un enlace, una red Wi-Fi, un contacto o un modelo 3D, de a uno o desde una lista, y saber a dónde lleva uno ajeno antes de abrirlo.",
        reviso: "QRCode Monkey y TQRCG, el 21-11-2026. El contenido sigue el formato de cada tipo: vCard 3.0 (RFC 2426), eventos iCalendar (RFC 5545), MECARD y Wi-Fi como los lee ZXing y BIP-21 para Bitcoin.",
        funciona: "Corre en tu navegador con la biblioteca qrcode 1.5.4; solo la vista 3D carga el modelo desde su dirección. La forma de cada módulo se define una vez como trazado SVG, así el PNG y el SVG salen iguales. Tras cada cambio, jsQR escanea el dibujo y avisa si no se lee.",
        comprueba: "Las pruebas leen la vista previa y comparan el texto: un enlace, una red Wi-Fi con «año;2026» y un texto con ñ y emojis. El PNG de 512 px mide 512 × 512. Otra pasa una lista a un ZIP, abre los archivos y los escanea.",
        fuentes: [
            { nombre: "RFC 2426: vCard 3.0", url: "https://www.rfc-editor.org/rfc/rfc2426" },
            { nombre: "RFC 5545: iCalendar", url: "https://www.rfc-editor.org/rfc/rfc5545" },
            { nombre: "Barcode Contents (ZXing)", url: "https://github.com/zxing/zxing/wiki/Barcode-Contents" },
            { nombre: "BIP-21: URI de Bitcoin", url: "https://github.com/bitcoin/bips/blob/master/bip-0021.mediawiki" },
            { nombre: "node-qrcode", url: "https://github.com/soldair/node-qrcode" },
        ],
    },
    "claves": {
        para: "Crear una contraseña al azar, de 8 a 128 caracteres, o una frase de 3 a 12 palabras en español, para una cuenta nueva o un gestor de contraseñas.",
        reviso: "Bitwarden y 1Password, el 21-11-2026: de ahí la clave ya generada al abrir. Los niveles usan como referencia los 112 bits de la NIST SP 800-131A. La revisión de filtradas, del 22-12-2026, usa la consulta por rango de Have I Been Pwned.",
        funciona: "Corre en tu navegador con crypto.getRandomValues. Cada carácter se sortea descartando los valores que sesgarían el resultado, y la clave a la que le falta un grupo elegido se descarta entera, para que todas las válidas tengan la misma probabilidad. La entropía lo descuenta.",
        comprueba: "Las pruebas sortean 260.000 letras y miden que todas salgan con la misma frecuencia. También que la frase de seis palabras marque 72 bits con número y 63 sin él, que sin ambiguos no aparezcan l, 1, I, |, o, O ni 0, y que al revisar una contraseña salgan solo 5 caracteres de su huella.",
        fuentes: [
            { nombre: "Web Cryptography API: getRandomValues (W3C)", url: "https://www.w3.org/TR/WebCryptoAPI/#Crypto-method-getRandomValues" },
            { nombre: "NIST SP 800-131A Rev. 2", url: "https://csrc.nist.gov/pubs/sp/800/131/a/r2/final" },
            { nombre: "Pwned Passwords: búsqueda por rango (Have I Been Pwned)", url: "https://haveibeenpwned.com/API/v3#SearchingPwnedPasswordsByRange" },
        ],
    },
    "ascii": {
        para: "Convertir una imagen, o la cámara en vivo, en arte ASCII para un README, una terminal o una firma en texto plano.",
        reviso: "La recomendación ITU-R BT.601, cuyos pesos dan el brillo de cada píxel (0,299 para el rojo, 0,587 para el verde y 0,114 para el azul), y el orden de los puntos braille en Unicode, para que cada uno caiga en su lugar.",
        funciona: "Corre en tu navegador: ni la imagen ni el video se suben. Se reduce a una grilla de 20 a 200 columnas y el brillo elige el carácter. En braille cada carácter dibuja ocho puntos y el error se reparte entre los vecinos, con el método de Floyd y Steinberg. La cámara se convierte 15 veces por segundo.",
        comprueba: "Las pruebas revisan que el dibujo llene el ancho sin salirse, que cada ajuste lo cambie y que baje en los cuatro formatos. Otra pone una cámara de mentira y confirma que se mueve, se congela y se suelta al apagarla.",
        fuentes: [
            { nombre: "ITU-R BT.601", url: "https://www.itu.int/rec/R-REC-BT.601" },
            { nombre: "Unicode: patrones braille", url: "https://www.unicode.org/charts/PDF/U2800.pdf" },
        ],
    },
    "enlaces": {
        para: "Armar enlaces de WhatsApp con mensaje, de correo con asunto, de eventos para Google Calendar, Outlook o un archivo .ics, y de cómo llegar a un lugar.",
        reviso: "RFC 5545 para el archivo .ics (texto escapado, identificador y fecha de creación, líneas plegadas a 75 octetos), RFC 6068 para los enlaces de correo y el formato wa.me de WhatsApp, que pide el código de país.",
        funciona: "Corre en tu navegador, sin acortador. Las horas van en UTC para que cada calendario las muestre en la zona de quien abre el enlace. Un celular chileno de 9 dígitos recibe el 56 solo. Sin hora, el evento es de día completo.",
        comprueba: "Las pruebas revisan que 912345678 pase a wa.me/56912345678 con «&» y «/» codificados, que un evento sin hora vaya del 20 al 21 de noviembre y que uno de 22:00 a 02:00 termine al día siguiente. En el .ics revisan los campos obligatorios, el texto escapado y que ninguna línea pase de 75 octetos.",
        fuentes: [
            { nombre: "RFC 5545: iCalendar", url: "https://www.rfc-editor.org/rfc/rfc5545" },
            { nombre: "RFC 6068: el esquema mailto", url: "https://www.rfc-editor.org/rfc/rfc6068" },
            { nombre: "Cómo usar la función de clic para chatear (WhatsApp)", url: "https://faq.whatsapp.com/5913398998672934" },
        ],
    },
    "aleatorio": {
        para: "Sortear uno o varios ganadores, repartir una lista en grupos o sacar números, con un método que se ve en pantalla, para sorteos en redes, cursos y rifas.",
        reviso: "La Web Cryptography API del W3C: el azar sale de crypto.getRandomValues, con muestreo por rechazo para que ningún nombre tenga más probabilidad, y los ganadores salen del barajado de Fisher-Yates.",
        funciona: "Corre en tu navegador: los nombres no se envían. Todos los ganadores se eligen al empezar, sin repetir, y la ruleta solo gira hasta ellos: la animación no decide nada. Si el sistema pide reducir el movimiento, el resultado sale sin giro.",
        comprueba: "Las pruebas sortean 3 ganadores entre 5 nombres, con giro y sin él, y revisan que salgan 3 distintos, que la ruleta gire una vez por ganador y que «Terminar ya» complete el sorteo. Otra saca 6.000 veces un número del 1 al 6 y revisa que salgan parejos.",
        fuentes: [
            { nombre: "Web Cryptography API (W3C)", url: "https://www.w3.org/TR/WebCryptoAPI/" },
        ],
    },
    "amigo-secreto": {
        para: "Hacer el amigo secreto de una familia, un curso o una oficina sin papelitos: cada persona recibe un enlace, ve a quién le regala y deja sus deseos.",
        reviso: "La RFC 3986, que define el fragmento de una dirección (lo que sigue al #) como algo que el navegador no envía al servidor; la RFC 2104 (HMAC), con que se firman la sesión y se derivan los enlaces, y la Web Cryptography API, de donde sale el azar.",
        funciona: "Es la primera herramienta del sitio que guarda algo en el servidor. El sorteo corre ahí, mezclando con azar criptográfico y descartando las mezclas donde alguien se regala a sí mismo o a una persona excluida. De la clave de cada enlace se guarda solo su huella SHA-256, y el grupo se borra 30 días después del intercambio.",
        comprueba: "Las pruebas hacen 9.000 sorteos de 4 personas y revisan que los 9 resultados posibles salgan parejos. Contra una base de prueba, comprueban que ni el organizador ni un extraño reciban el sorteo, que un enlace inventado y el de un grupo borrado respondan igual, y que quien entra segundo vea que su enlace ya se abrió.",
        fuentes: [
            { nombre: "RFC 3986, sección 3.5: el fragmento", url: "https://www.rfc-editor.org/rfc/rfc3986#section-3.5" },
            { nombre: "RFC 2104: HMAC", url: "https://www.rfc-editor.org/rfc/rfc2104" },
            { nombre: "Web Cryptography API (W3C)", url: "https://www.w3.org/TR/WebCryptoAPI/" },
        ],
    },
    "unidades": {
        para: "Convertir entre 95 unidades de 12 magnitudes, de la longitud al consumo de combustible, y ver de dónde sale cada equivalencia.",
        reviso: "Las definiciones exactas del Sistema Internacional (BIPM): el metro por la velocidad de la luz y el kilogramo por la constante de Planck desde 2019; la pulgada de 2,54 cm del acuerdo de 1959 y la unidad astronómica de la UAI de 2012.",
        funciona: "Corre en tu navegador, con los factores en el código. Cada unidad guarda su valor en la unidad base; la temperatura y el consumo usan fórmulas. Se muestran hasta 12 cifras: bastan para ver 1.609,344 entero y esconden el ruido de los decimales del computador.",
        comprueba: "Las pruebas revisan que abra con 1 km igual a 0,621 millas, que lea un valor con coma decimal desde la dirección y que lo escrito no viaje en la visita que se registra.",
        fuentes: [
            { nombre: "El Sistema Internacional de Unidades (BIPM)", url: "https://www.bipm.org/en/publications/si-brochure" },
            { nombre: "Resoluciones de la UAI", url: "https://www.iau.org/Iau/Publications/List-of-Resolutions" },
        ],
    },
    "base64": {
        para: "Pasar texto a Base64 y de vuelta, con tildes, ñ y emojis, o convertir una imagen en una data URL para incrustarla en HTML o CSS.",
        reviso: "La RFC 4648, para el alfabeto Base64 y su variante para URL; la RFC 2397, para las data URL, y el estándar Encoding de WHATWG, que define cómo se pasa el texto a bytes UTF-8.",
        funciona: "Corre en tu navegador. El texto pasa a bytes UTF-8 antes de codificarse, porque btoa solo acepta Latin-1 y falla con una ñ o un emoji. Al decodificar acepta Base64 para URL, data URL y cabeceras Basic, y avisa si lo que trae no es texto.",
        comprueba: "Las pruebas codifican un texto con ñ y emoji y lo comparan con el de Node.js, lo invierten, decodifican Base64 para URL sin relleno, rechazan bytes que no son UTF-8 y revisan que una imagen salga con sus mismos bytes.",
        fuentes: [
            { nombre: "RFC 4648: The Base16, Base32, and Base64 Data Encodings", url: "https://www.rfc-editor.org/rfc/rfc4648" },
            { nombre: "RFC 2397: The \"data\" URL scheme", url: "https://www.rfc-editor.org/rfc/rfc2397" },
            { nombre: "Encoding Standard (WHATWG)", url: "https://encoding.spec.whatwg.org/" },
        ],
    },
    "binario": {
        para: "Ver un texto como bytes en binario, de a 8 bits, o leer una tira de ceros y unos de un ejercicio, un acertijo o un reto de seguridad.",
        reviso: "La RFC 3629, que define UTF-8: una letra sin tilde es un byte, una ñ son dos y un emoji, cuatro. La conversión usa el estándar Encoding de WHATWG.",
        funciona: "Corre en tu navegador. Cada carácter pasa a sus bytes UTF-8; antes se usaba el código UTF-16, que daba un byte para la ñ y partía los emojis. Al leer binario avisa si sobran bits, en vez de cortar en silencio.",
        comprueba: "Las pruebas convierten «ñ&» en 11000011 10110001 00100110, hacen ir y volver emojis compuestos sin que cambien, avisan que sobran 3 bits en una tira de 19 y leen «Ho» desde dos bytes de 7 bits.",
        fuentes: [
            { nombre: "RFC 3629: UTF-8", url: "https://www.rfc-editor.org/rfc/rfc3629" },
            { nombre: "Encoding Standard (WHATWG)", url: "https://encoding.spec.whatwg.org/" },
        ],
    },
    "impuestos": {
        para: "Agregar o quitar el IVA de un monto sin el error de restar el 19 % a un total, para cotizar, facturar o revisar una boleta.",
        reviso: "La tasa de Chile es la general del DL 825, artículo 14: 19 % sobre la base imponible (texto revisado en la BCN el 24-11-2026). Las de otros países son atajos; la de EE. UU. es un promedio aproximado del impuesto a las ventas.",
        funciona: "Corre en tu navegador. Calcula en la unidad que se muestra (pesos en Chile, centavos en otros países): al agregar se redondea el IVA; al quitar, el neto, y el IVA es la resta. Así el neto más el IVA da siempre el total.",
        comprueba: "Las pruebas quitan el IVA a $47 y esperan $39 de neto más $8 de IVA (antes daba 40 y 8), agregan IVA a 1.190.000 y esperan 1.416.100, y revisan que el ejemplo de 10.000 muestre 11.900.",
        fuentes: [
            { nombre: "DL 825, Ley sobre Impuesto a las Ventas y Servicios (BCN)", url: "https://www.bcn.cl/leychile/navegar?idNorma=6369" },
        ],
    },
    "regex": {
        para: "Probar una expresión regular de JavaScript sobre un texto real: ver cada coincidencia con sus grupos, entender el patrón parte por parte y revisar un reemplazo antes de usarlo.",
        reviso: "La especificación ECMAScript de expresiones regulares, porque el motor es el de JavaScript, y la de workers de WHATWG, que permite detener una ejecución colgada. Para las funciones con IA, la documentación de Workers AI.",
        funciona: "La expresión corre en tu navegador, en un worker que se detiene si pasa de 500 ms, porque la página no puede cortar una regex colgada. Con IA, nuestro servidor manda la descripción o el patrón al modelo Mistral que corre en Cloudflare, nunca el texto de prueba.",
        comprueba: "Las pruebas revisan grupos con nombre, el reemplazo, que «x*» sobre «abc» dé 4 coincidencias, que un patrón pegado se corte a los 500 ms sin congelar la página y que un worker lento no se confunda con una regex colgada.",
        fuentes: [
            { nombre: "ECMAScript: objetos RegExp (TC39)", url: "https://tc39.es/ecma262/#sec-regexp-regular-expression-objects" },
            { nombre: "HTML: Web Workers (WHATWG)", url: "https://html.spec.whatwg.org/multipage/workers.html" },
            { nombre: "Mistral Small 3.1 24B en Workers AI (Cloudflare)", url: "https://developers.cloudflare.com/workers-ai/models/mistral-small-3.1-24b-instruct/" },
        ],
    },
    "jwt": {
        para: "Leer la cabecera y el payload de un JWT, ver sus fechas y comprobar si la firma corresponde al secreto o a la clave pública que se espera.",
        reviso: "Las RFC 7519 (JWT), 7515 (firma), 7517 (formato de las claves) y 7518, que fija los algoritmos y pide que el secreto de HS256 mida al menos 32 bytes, y la Web Cryptography API del W3C.",
        funciona: "Corre en tu navegador y verifica con WebCrypto. La firma se calcula sobre los segmentos tal como llegaron, no sobre el JSON reformateado. Una clave anunciada en jku o x5u no se descarga, para no pedirle al navegador una dirección ajena.",
        comprueba: "Las pruebas firman con OpenSSL tokens RS, PS y ES de 256, 384 y 512 bits: aceptan el bueno y rechazan uno con otro contenido u otra clave. También el HS256 de ejemplo, «Bearer», comillas y un exp que no es número.",
        fuentes: [
            { nombre: "RFC 7519: JSON Web Token", url: "https://www.rfc-editor.org/rfc/rfc7519" },
            { nombre: "RFC 7515: JSON Web Signature", url: "https://www.rfc-editor.org/rfc/rfc7515" },
            { nombre: "RFC 7518: JSON Web Algorithms", url: "https://www.rfc-editor.org/rfc/rfc7518" },
            { nombre: "Web Cryptography API (W3C)", url: "https://www.w3.org/TR/WebCryptoAPI/" },
        ],
    },
    "json": {
        para: "Leer, validar e indentar un JSON que llega en una sola línea o con errores: ver dónde falla, recorrerlo como árbol y bajarlo formateado o compacto.",
        reviso: "JSON Formatter, el 21-11-2026: de ahí sale «Probar con un ejemplo». Y la RFC 8259, que advierte que las claves repetidas y los enteros muy grandes no se leen igual en todos los programas.",
        funciona: "Corre en tu navegador con JSON.parse, sin eval; sobre 200.000 caracteres el análisis pasa a un worker para que la página no se congele. El error se ubica con un lector propio, porque Safari no da la posición. Acepta hasta 5 MB.",
        comprueba: "Las pruebas revisan la línea y la columna de una coma final, los avisos de un entero de 20 cifras y de una clave repetida, un arreglo de 250 elementos en el árbol y un documento de 6.000 filas que se descarga igual.",
        fuentes: [
            { nombre: "RFC 8259: The JSON Data Interchange Format", url: "https://www.rfc-editor.org/rfc/rfc8259" },
        ],
    },
    "dns": {
        para: "Ver si un cambio de DNS ya llegó a seis resolvedores públicos, y revisar el SPF y el DMARC de un dominio cuando el correo rebota o cae en spam.",
        reviso: "La RFC 1035, base de las consultas; la RFC 7208, que limita el SPF a 10 consultas DNS; la RFC 7489, que define DMARC, y la documentación del módulo dns de Node.js, que hace las consultas.",
        funciona: "La consulta la hace nuestro servidor con el módulo dns de Node.js, preguntando por separado a Google, Cloudflare, Quad9, OpenDNS, AdGuard y CleanBrowsing. Cada respuesta se guarda 30 segundos, para no repetir seis consultas. AdGuard y CleanBrowsing filtran: un dominio que bloquean no va a coincidir.",
        comprueba: "Una prueba consulta de verdad el nombre one.one.one.one en los seis resolvedores y revisa que todos los que contestan den las mismas dos IP. Otras rechazan un .localhost sin consultar y un tipo de registro inexistente, y con zonas de ejemplo cuentan las consultas del SPF.",
        fuentes: [
            { nombre: "RFC 1035: Domain Names", url: "https://www.rfc-editor.org/rfc/rfc1035" },
            { nombre: "RFC 7208: Sender Policy Framework", url: "https://www.rfc-editor.org/rfc/rfc7208" },
            { nombre: "RFC 7489: DMARC", url: "https://www.rfc-editor.org/rfc/rfc7489" },
            { nombre: "Node.js: el módulo dns", url: "https://nodejs.org/api/dns.html" },
        ],
    },
    "nginx": {
        para: "Armar un bloque server de Nginx, o un .htaccess de Apache, para servir un sitio o una app tras un proxy, con HTTPS, caché, compresión y cabeceras de seguridad.",
        reviso: "La documentación de nginx.org (http2 on desde la versión 1.25.1, el map para WebSocket, cómo se heredan los add_header y el límite de peticiones), la RFC 6797 para HSTS y la de mod_headers de Apache.",
        funciona: "Corre en tu navegador y arma la configuración desde el formulario, quitando los caracteres que nginx interpretaría. El location de los archivos estáticos no lleva add_header, porque uno ahí anula las cabeceras de seguridad del server.",
        comprueba: "Las pruebas pasan cuatro configuraciones por nginx -t, con SSL y proxy y sin ellos: todas cargan y sin avisos. También revisan que el .htaccess cierre cada bloque y use la sintaxis de Apache 2.4.",
        fuentes: [
            { nombre: "ngx_http_core_module (nginx.org)", url: "https://nginx.org/en/docs/http/ngx_http_core_module.html" },
            { nombre: "ngx_http_headers_module (nginx.org)", url: "https://nginx.org/en/docs/http/ngx_http_headers_module.html" },
            { nombre: "WebSocket proxying (nginx.org)", url: "https://nginx.org/en/docs/http/websocket.html" },
            { nombre: "RFC 6797: HTTP Strict Transport Security", url: "https://www.rfc-editor.org/rfc/rfc6797" },
        ],
    },
    "esteganografia": {
        para: "Esconder un mensaje entre emojis o en un texto con caracteres invisibles, y revisar si un correo, un mensaje o un prompt ya trae invisibles que esconden algo.",
        reviso: "Los documentos de Unicode sobre etiquetas, secuencias de emoji, límites de grafema y texto bidireccional, y el registro del ataque Trojan Source en la base de vulnerabilidades del NIST, que usa los controles bidireccionales.",
        funciona: "Corre en tu navegador. Cada byte UTF-8 del mensaje va en 8 caracteres de ancho cero tras una marca U+2060; antes se separaban con U+200D, que los emojis compuestos también llevan y rompía el mensaje. El detector no marca los invisibles propios de un emoji.",
        comprueba: "Las pruebas esconden un mensaje con emojis y tildes, lo vuelven a leer igual y revisan que a la vista el texto no cambie. También que un espacio de ancho cero suelto no cuente como mensaje.",
        fuentes: [
            { nombre: "UTS #51: Unicode Emoji", url: "https://www.unicode.org/reports/tr51/" },
            { nombre: "UAX #29: Unicode Text Segmentation", url: "https://www.unicode.org/reports/tr29/" },
            { nombre: "CVE-2021-42574, Trojan Source (NIST NVD)", url: "https://nvd.nist.gov/vuln/detail/CVE-2021-42574" },
        ],
    },
    "esteganografia-imagen": {
        para: "Esconder un mensaje en los píxeles de una imagen, con contraseña si hace falta, y leer el que trae otra. Sirve para aprender la técnica LSB o armar retos de seguridad.",
        reviso: "El estándar Encoding de WHATWG, para guardar el mensaje en UTF-8, la especificación de canvas sobre el alfa premultiplicado, que explica por qué los píxeles con transparencia no sirven, y la guía de OWASP para sacar una clave de una contraseña.",
        funciona: "Corre en tu navegador, en segundo plano: guarda una firma, el largo y el mensaje en el último bit de cada color de los píxeles opacos. Con contraseña, antes lo cifra con AES de 256 bits. Vuelve a leer el PNG terminado y, si el mensaje no está completo, no lo entrega.",
        comprueba: "Una prueba esconde un mensaje con ñ y un emoji en un PNG con transparencia, lo descarga y lo lee, con contraseña y sin ella. Otras confirman que una contraseña distinta no lo abre, que tocar un carácter del cifrado se nota y que se avisa si no cabe.",
        fuentes: [
            { nombre: "HTML: alfa premultiplicado en el canvas (WHATWG)", url: "https://html.spec.whatwg.org/multipage/canvas.html#premultiplied-alpha-and-the-2d-rendering-context" },
            { nombre: "Encoding Standard (WHATWG)", url: "https://encoding.spec.whatwg.org/" },
            { nombre: "OWASP: guardar contraseñas (PBKDF2)", url: "https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html#pbkdf2" },
        ],
    },
    "metadatos": {
        para: "Saber qué cuenta un archivo de ti (dónde, cuándo, tu nombre, tu empresa, con qué equipo) antes de mandarlo, y bajar una copia sin esos datos si es una foto, un Word, un PowerPoint o un audio.",
        reviso: "La estructura Exif de CIPA, los bloques de JPEG, PNG y WebP, el formato abierto de Office (ECMA-376), las cajas de MP4, los elementos de Matroska, las etiquetas de MP3 y x-ray, de Free Law Project, que busca en PDF judiciales los tachados que no tapan.",
        funciona: "Corre en tu navegador y trabaja sobre los bytes: quita los datos sin recomprimir la imagen ni el sonido. Antes de entregar la copia la vuelve a leer: si quedara algún dato, no la entrega. En un PDF busca además el texto que sigue debajo de un rectángulo negro.",
        comprueba: "Un modelo que no vio el programa llenó de datos cientos de archivos, y cada examen se corrió una sola vez. Word y video terminaron en 16 de 16; PowerPoint y audio, en 12 de 12. En el último, Excel quedó en 11 de 16, PDF en 10 y OpenDocument en 9: de esos solo se muestra lo que traen.",
        fuentes: [
            { nombre: "Estándares de CIPA (Exif, DC-008)", url: "https://www.cipa.jp/e/std/std-sec.html" },
            { nombre: "ITU-T T.81: JPEG (copia del W3C)", url: "https://www.w3.org/Graphics/JPEG/itu-t81.pdf" },
            { nombre: "PNG, tercera edición: bloques de texto (W3C)", url: "https://www.w3.org/TR/png-3/#11tEXt" },
            { nombre: "RFC 9649: WebP Image Format", url: "https://www.rfc-editor.org/rfc/rfc9649" },
            { nombre: "Microsoft: qué revisa el Inspector de documento", url: "https://support.microsoft.com/es-es/office/collab-files/remove-hidden-data-and-personal-information-by-inspecting-documents-presentations-or-workbooks" },
            { nombre: "x-ray: tachados que no tapan (Free Law Project)", url: "https://github.com/freelawproject/x-ray" },
            { nombre: "IPTC: tipos de origen digital", url: "https://cv.iptc.org/newscodes/digitalsourcetype/" },
        ],
    },
    "reverse-shell": {
        para: "Armar el comando de conexión inversa para una prueba de penetración autorizada o para practicar en un entorno propio, con la IP y el puerto de la máquina que escucha.",
        reviso: "La guía NIST SP 800-115, que describe cómo se hacen las pruebas de seguridad autorizadas, y la técnica T1059 de MITRE ATT&CK, donde los equipos de defensa documentan este tipo de comando para reconocerlo.",
        funciona: "Corre en tu navegador y solo arma el texto del comando: no se conecta a ninguna parte. La IP se acepta si es IPv4 o IPv6 válida y el puerto, si va de 1 a 65.535, para no armar un comando que no sirve.",
        comprueba: "Las pruebas escriben IP y puertos que no existen, y también comandos dentro del campo: ninguno llega al resultado. Con una IP y un puerto válidos, los comandos salen armados.",
        fuentes: [
            { nombre: "NIST SP 800-115: Technical Guide to Information Security Testing and Assessment", url: "https://csrc.nist.gov/pubs/sp/800/115/final" },
            { nombre: "T1059: Command and Scripting Interpreter (MITRE ATT&CK)", url: "https://attack.mitre.org/techniques/T1059/" },
        ],
    },
    "banner-ascii": {
        para: "Escribir un título grande con caracteres para el mensaje de bienvenida de un servidor, un banner SSH o la cabecera de un script.",
        reviso: "El estilo de FIGlet, del que Standard es un subconjunto escrito en el código, y la guía NIST SP 800-123, que recomienda configurar avisos en todos los servicios que los admiten: el script los trae.",
        funciona: "Corre en tu navegador, con las letras escritas en el código. Las tildes y la ñ pasan a su letra base y se avisa qué signos no dibuja la fuente. El script .sh escapa las comillas, el $ y el acento grave para que el texto no se ejecute.",
        comprueba: "Una prueba descarga el .sh en cada fuente, lo ejecuta y compara el dibujo con la vista previa. Otra escribe «¿Ñandú?» y revisa que la Ñ salga como N y que se avisen «¿» y «?».",
        fuentes: [
            { nombre: "NIST SP 800-123: Guide to General Server Security", url: "https://csrc.nist.gov/pubs/sp/800/123/final" },
            { nombre: "sshd_config: la directiva Banner (OpenBSD)", url: "https://man.openbsd.org/sshd_config" },
        ],
    },
    "subredes": {
        para: "Calcular la red, el broadcast, la máscara y los hosts de una IPv4, o el rango de un prefijo IPv6, y repartir una red IPv4 en subredes VLSM del tamaño que pide cada una.",
        reviso: "La RFC 4632 (CIDR), la 3021 para los /31 punto a punto, la 6890 para los rangos especiales (privados, loopback, documentación), la 5952 para escribir IPv6 y la 4180 para el CSV.",
        funciona: "Corre en tu navegador. IPv6 se calcula con BigInt, para tener precisión exacta en sus 128 bits; en VLSM las direcciones se manejan como números comunes, sin operadores de bits, que en JavaScript usan 32 bits con signo.",
        comprueba: "Las pruebas revisan que «192.168.100.0/24» pegado no se corte en /2, que un /31 no invente broadcast, que dividir un /24 en /26 dé sus cuatro partes, que el plan VLSM deje libres los bloques que corresponden y que el CSV traiga cada subred.",
        fuentes: [
            { nombre: "RFC 4632: CIDR", url: "https://www.rfc-editor.org/rfc/rfc4632" },
            { nombre: "RFC 3021: prefijos /31", url: "https://www.rfc-editor.org/rfc/rfc3021" },
            { nombre: "RFC 6890: Special-Purpose IP Address Registries", url: "https://www.rfc-editor.org/rfc/rfc6890" },
            { nombre: "RFC 5952: IPv6 Address Text Representation", url: "https://www.rfc-editor.org/rfc/rfc5952" },
        ],
    },
    "rut": {
        para: "Comprobar que el dígito verificador de un RUT, o de una lista entera, calza con sus números, y generar RUT de prueba para formularios y planillas.",
        reviso: "La regla de módulo 11 del dígito verificador: pesos de 2 a 7 desde la derecha, 0 cuando el cálculo da 11 y K cuando da 10. No se consulta ninguna base de datos de personas.",
        funciona: "Corre en tu navegador: los RUT no se envían. Acepta puntos, guion, espacios y k minúscula, pero rechaza cualquier otra letra en vez de borrarla en silencio, porque «12.345.678-X» no es un RUT. Si el dígito no calza, dice cuál corresponde.",
        comprueba: "Las pruebas calculan el dígito de 12.345.678 (5) y de 6 (K), aceptan el RUT con o sin puntos, rechazan «12.345.678-X» y revisan que los RUT de prueba que genera la página sean válidos.",
        fuentes: [],
    },
    "uf-utm": {
        para: "Pasar montos en UF, UTM, dólares o euros a pesos chilenos, y al revés, con el valor del día, para arriendos, multas, créditos y cotizaciones.",
        reviso: "El 22-11-2026 se compararon los valores de mindicador.cl con los que publica el SII: la UF de ese día, $41.384,81, y la UTM de noviembre, $72.440. Coincidieron.",
        funciona: "El servidor lee las tablas del SII y mindicador.cl, y de cada valor usa el más reciente. El euro lo trae solo mindicador.cl. Van en el HTML, así se leen sin esperar al JavaScript. Si las dos fallan, se pueden escribir a mano: no se inventa ninguno. La conversión corre en tu navegador.",
        comprueba: "Las pruebas abren la página sin JavaScript y encuentran en el HTML la UF con su fecha y la UTM del mes; luego convierten 2 UF y esperan el doble de la UF mostrada, al peso.",
        fuentes: [
            { nombre: "Valores de la UF 2026 (SII)", url: "https://www.sii.cl/valores_y_fechas/uf/uf2026.htm" },
            { nombre: "Valores de la UTM 2026 (SII)", url: "https://www.sii.cl/valores_y_fechas/utm/utm2026.htm" },
            { nombre: "mindicador.cl", url: "https://mindicador.cl/" },
        ],
    },
    "sueldo-liquido": {
        para: "Saber cuánto llega a la cuenta desde un sueldo bruto, o qué bruto pedir para un líquido, con cada descuento legal por separado.",
        reviso: "El 22-11-2026, en fuentes primarias: las comisiones de las siete AFP y los topes de 90 UF y 135,2 UF (Superintendencia de Pensiones), la tabla del impuesto único (SII y Ley sobre Impuesto a la Renta, art. 43) y el seguro de cesantía (Ley 19.728).",
        funciona: "Corre en tu navegador, con la UF y la UTM que trae el servidor. Descuenta AFP, salud y cesantía al peso y aplica el tramo del impuesto único. Los topes usan la UF del último día del mes, como pide la Superintendencia de Pensiones.",
        comprueba: "Las pruebas calculan $1.500.000 brutos con Habitat, Fonasa y contrato indefinido y esperan $1.207.390 líquidos, el mismo caso hecho a mano con los parámetros del 22-11-2026. También prueban el tope imponible, la Isapre y la vuelta de líquido a bruto.",
        fuentes: [
            { nombre: "Comisiones de las AFP (Superintendencia de Pensiones)", url: "https://www.spensiones.cl/apps/GetFile.php?id=002&namefile=traspasos" },
            { nombre: "Topes imponibles 2026 (Superintendencia de Pensiones)", url: "https://spensiones.cl/portal/institucional/594/w3-article-16921.html" },
            { nombre: "Impuesto de segunda categoría 2026 (SII)", url: "https://www.sii.cl/valores_y_fechas/impuesto_2da_categoria/impuesto2026.htm" },
            { nombre: "Ley 19.728, seguro de desempleo (BCN)", url: "https://www.bcn.cl/leychile/navegar?idLey=19728" },
            { nombre: "Ley sobre Impuesto a la Renta (BCN)", url: "https://www.bcn.cl/leychile/navegar?idNorma=6368" },
        ],
    },
    "boleta-honorarios": {
        para: "Saber cuánto se recibe de una boleta de honorarios, o qué bruto cobrar para recibir un monto exacto, con la retención de cada año.",
        reviso: "El 22-11-2026 se verificó en el SII la retención de 15,25 % para 2026 y, en la Ley 21.133, el 16 % de 2027 y el 17 % desde 2028. Una pregunta frecuente del SII trae el divisor mal escrito (0,08475): es 0,8475.",
        funciona: "Corre en tu navegador. La retención es el bruto por la tasa del año, al peso. Para ir del líquido al bruto se divide por 1 menos la tasa y se ajusta de a un peso hasta que el líquido calce exacto.",
        comprueba: "Las pruebas revisan la tasa de cada año (14,5 %, 15,25 %, 16 % y 17 %), que $100.000 brutos dejan $84.750 y que, en la página, recibir $500.000 en 2026 pide una boleta de $589.971.",
        fuentes: [
            { nombre: "Retención de honorarios en 2026 (SII, 26-12-2025)", url: "https://www.sii.cl/noticias/2025/261225noti01smn.htm" },
            { nombre: "Ley 21.133 (BCN)", url: "https://www.bcn.cl/leychile/navegar?idLey=21133" },
        ],
    },
    finiquito: {
        para: "Saber cuánto corresponde al terminar un contrato, pago por pago, y revisar un finiquito antes de firmarlo.",
        reviso: "El 22-12-2026, el Código del Trabajo en la edición de diciembre de 2026 de la Dirección del Trabajo (artículos 67 a 73 y 159 a 178) y sus dictámenes sobre qué entra en cada base: la colación y la movilización cuentan para los años de servicio, pero no para las vacaciones.",
        funciona: "Corre en tu navegador. Cuenta el tiempo trabajado con las fechas, aplica a cada pago su propia base y convierte las vacaciones en días corridos con los feriados de Chile. El tope de 90 UF usa la UF del último día del mes anterior.",
        comprueba: "Las pruebas repiten el ejemplo oficial de la Dirección del Trabajo (8 meses y 2 días dan 10,08 días hábiles, que son 14,08 corridos) y revisan los seis meses justos, el máximo de once años, el tope de 90 UF y cada causal.",
        fuentes: [
            { nombre: "Código del Trabajo, diciembre de 2026 (Dirección del Trabajo)", url: "https://www.dt.gob.cl/legislacion/1624/articles-95516_recurso_1.pdf" },
            { nombre: "Cómo se calcula el feriado proporcional (Dirección del Trabajo)", url: "https://www.dt.gob.cl/portal/1628/w3-article-60200.html" },
            { nombre: "Remuneración para las vacaciones (Dirección del Trabajo)", url: "https://www.dt.gob.cl/portal/1628/w3-article-60204.html" },
            { nombre: "Tope de 90 UF (Dirección del Trabajo)", url: "https://www.dt.gob.cl/portal/1628/w3-article-60604.html" },
        ],
    },
    "horas-extra": {
        para: "Saber cuánto vale cada hora extra con la jornada de 42 horas y revisar si la liquidación la pagó bien.",
        reviso: "El 23-12-2026, los artículos 22, 30 a 32, 38 y 510 del Código del Trabajo y las consultas de la Dirección del Trabajo. Su página para el sueldo semanal todavía publica el factor de 44 horas (0,0340909): aquí se usa la regla de la ley, que con 42 horas da 0,0357143.",
        funciona: "Corre en tu navegador. Calcula la hora normal con el sueldo dividido en 30, por 28 y por las horas de cuatro semanas, y le suma el recargo. Con el horario, junta los minutos de la semana y separa lo que pasa de la jornada, también si el turno termina al otro día.",
        comprueba: "Las pruebas repiten el ejemplo oficial ($800.000 dan $4.444 la hora normal y $6.667 la extra), los cambios de jornada de 2024, 2026 y 2028, el ingreso mínimo, la jornada parcial, el domingo del comercio y el tope de cinco días de descanso.",
        fuentes: [
            { nombre: "Código del Trabajo, diciembre de 2026 (Dirección del Trabajo)", url: "https://www.dt.gob.cl/legislacion/1624/articles-95516_recurso_1.pdf" },
            { nombre: "Hora extra con sueldo mensual (Dirección del Trabajo)", url: "https://dt.gob.cl/portal/1628/w3-article-95182.html" },
            { nombre: "Calendario de la Ley de 40 horas (Dirección del Trabajo)", url: "https://www.dt.gob.cl/portal/1628/w3-article-125909.html" },
        ],
    },
    notas: {
        para: "Saber qué nota da un puntaje y cuánto falta para pasar un ramo, sin planillas y con la escala chilena.",
        reviso: "El 23-12-2026, la ficha del Ministerio de Educación sobre el Decreto 67: escala de 1,0 a 7,0 con hasta un decimal, 4,0 para aprobar y las condiciones para pasar de curso. No menciona un porcentaje de exigencia, así que se puede cambiar.",
        funciona: "Corre en tu navegador. Une dos rectas en la nota de aprobación, corta a un decimal al final y prueba las notas de a una décima para encontrar la más baja que alcanza la meta. El ramo se guarda en tu equipo.",
        comprueba: "Las pruebas revisan que el mínimo, la exigencia y el máximo den 1,0, 4,0 y 7,0 en cientos de escalas, que la nota nunca baje al subir el puntaje, que la nota pedida alcance justo la meta y que una décima menos no alcance.",
        fuentes: [
            { nombre: "Evaluación y promoción escolar, Decreto 67 (Ayuda Mineduc)", url: "https://ayudamineduc.cl/ficha/normativa-de-evaluacion-y-promocion-educacion-basica" },
            { nombre: "Decreto 67 de 2018 (Biblioteca del Congreso Nacional)", url: "https://www.bcn.cl/leychile/navegar?idNorma=1127255" },
        ],
    },
    "censurar-imagen": {
        para: "Compartir una foto o una captura sin mostrar datos ni caras de más, y sin entregársela a un servicio para taparla.",
        reviso: "Los trabajos que recuperan texto pixelado o borroso, como Unredacter y el estudio de la Universidad de California en San Diego: por eso los datos se tapan con negro y no con pixeles.",
        funciona: "Corre en tu navegador. YuNet, un modelo de 230 KB, busca las caras a dos tamaños; Tesseract lee el texto y las reglas reconocen la forma de un RUT, un teléfono, un correo, una tarjeta, una patente o una dirección. La copia se dibuja de nuevo, sin capas ni metadatos.",
        comprueba: "Las pruebas usan una credencial inventada y una pintura de 1632 con ocho personas: revisan que cada dato y cada cara queden cubiertos, que en la copia descargada los píxeles sean negros y que no lleve metadatos.",
        fuentes: [
            { nombre: "Por qué no pixelar texto (Bishop Fox)", url: "https://bishopfox.com/blog/unredacter-tool-never-pixelation" },
            { nombre: "Qué tan poco ocultan el pixelado y el difuminado (PoPETs 2016)", url: "https://crysp.petsymposium.org/popets/2016/popets-2016-0047.pdf" },
            { nombre: "YuNet, detector de caras (OpenCV Zoo)", url: "https://github.com/opencv/opencv_zoo/tree/main/models/face_detection_yunet" },
        ],
    },
    "dividir-gastos": {
        para: "Que un grupo quede a mano sin planillas, sin registrarse y con la menor cantidad de transferencias.",
        reviso: "El problema de saldar deudas con el mínimo de pagos: equivale a separar al grupo en la mayor cantidad de subgrupos cuyos saldos sumen cero.",
        funciona: "Corre en tu navegador. Reparte cada gasto en pesos enteros, calcula el saldo de cada persona y, hasta 14 personas con saldo, prueba todos los subgrupos posibles; con más, salda de mayor a menor. La cuenta se guarda en tu equipo y viaja en el enlace, después del «#», que el navegador no envía.",
        comprueba: "Las pruebas arman 60 grupos al azar y revisan que todos queden en cero con menos pagos que personas, que los pesos cuadren y que un enlace alterado no se abra.",
        fuentes: [
            { nombre: "Settling Multiple Debts Efficiently (T. Verhoeff, 2004)", url: "https://www.infedu.vu.lt/journal/INFEDU/article/612" },
        ],
    },
    "codigo-barras": {
        para: "Tener códigos de barras que un lector lea a la primera, de a uno o en una hoja de etiquetas.",
        reviso: "Las especificaciones generales de GS1 (medidas, espacio en blanco y dígito verificador) y la tabla de símbolos de Code 128 (ISO/IEC 15417).",
        funciona: "Corre en tu navegador. Convierte cada dígito en su patrón de barras y las dibuja como una sola figura, con el ancho exacto en milímetros. En Code 128 junta los números de a dos para que el código salga más corto. El PDF lleva vectores, no una foto.",
        comprueba: "Las pruebas comparan con códigos publicados y revisan que cada símbolo mida lo que pide la norma. Además, un lector independiente (ZXing) leyó 41 códigos de los cuatro tipos sin fallar ninguno.",
        fuentes: [
            { nombre: "Dígito verificador (GS1)", url: "https://www.gs1.org/services/how-calculate-check-digit-manually" },
            { nombre: "GS1 Chile", url: "https://www.gs1chile.org/" },
            { nombre: "ZXing-C++, el lector usado en las pruebas", url: "https://github.com/zxing-cpp/zxing-cpp" },
        ],
    },
    "dias-habiles": {
        para: "Saber en qué fecha vence un plazo de días hábiles o cuántos hay entre dos fechas.",
        reviso: "El 22-12-2026, las reglas de cada feriado: los que se mueven a lunes o viernes, los puentes de Fiestas Patrias, el solsticio y Semana Santa. El calendario de 2027 se comparó con el publicado en la prensa: los mismos 17 días.",
        funciona: "Corre en tu navegador, sin consultar ningún servicio. Calcula los feriados de 2021 a 2030 desde sus reglas y salta los fines de semana, con el sábado hábil si lo eliges.",
        comprueba: "Las pruebas comparan 2026 y 2027 día por día con el calendario publicado, revisan los años en que los feriados se corren (2023, 2024, 2025 y 2029) y suman plazos que cruzan Navidad y Fiestas Patrias.",
        fuentes: [
            { nombre: "Feriados de 2027 (Meganoticias)", url: "https://www.meganoticias.cl/dato-util/537235-feriados-2027-chile-oficiales-calendario-25-11-2026.html" },
            { nombre: "Ley 19.880, plazos de los trámites con el Estado (BCN)", url: "https://www.bcn.cl/leychile/navegar?idLey=19880" },
        ],
    },
    feriados: {
        para: "Ver los feriados del año y decidir qué días de vacaciones pedir para descansar más.",
        reviso: "El 22-12-2026, los 17 feriados de 2027 contra el calendario publicado en la prensa y los artículos 67 a 70 del Código del Trabajo, que fijan los 15 días hábiles, el sábado inhábil y los diez seguidos.",
        funciona: "Corre en tu navegador. El planificador recorre los días laborables del año y compara todas las formas de repartir los que pides, en las partes y los meses que elijas. Los calendarios se descargan en formato iCalendar.",
        comprueba: "Una prueba cuenta a mano todas las formas de pedir cuatro días en uno y en dos tramos, en 2027 y en 2028, y exige que ninguna supere a la propuesta. Otra revisa que cada día del descanso esté libre o pedido.",
        fuentes: [
            { nombre: "Feriados de 2027 (Meganoticias)", url: "https://www.meganoticias.cl/dato-util/537235-feriados-2027-chile-oficiales-calendario-25-11-2026.html" },
            { nombre: "Código del Trabajo, diciembre de 2026 (Dirección del Trabajo)", url: "https://www.dt.gob.cl/legislacion/1624/articles-95516_recurso_1.pdf" },
            { nombre: "iCalendar, RFC 5545 (IETF)", url: "https://www.rfc-editor.org/rfc/rfc5545" },
        ],
    },
    "reajuste-ipc": {
        para: "Reajustar un arriendo, una pensión u otro monto por la variación del IPC entre dos meses, con un aviso que la otra persona pueda comprobar.",
        reviso: "El 22-12-2026, las tablas del SII con el índice del INE desde enero de 2024. Dividir los índices publicados da una décima distinta de la cifra oficial en 6 de los 80 casos que se pueden comparar: el INE calcula con más decimales de los que publica.",
        funciona: "El servidor lee la tabla del SII y la página hace la cuenta en tu navegador. Si el INE publica la variación entre esos dos meses (mensual, del año o de doce meses), se usa esa; si no, sale de los índices.",
        comprueba: "Las pruebas esperan las variaciones oficiales de 2025 (3,5 %) y de noviembre de 2026 (4,8 % en doce meses), una baja de precios y que una tabla mal formada no cambie los datos.",
        fuentes: [
            { nombre: "UTM, UTA e IPC de 2026 (SII)", url: "https://www.sii.cl/valores_y_fechas/utm/utm2026.htm" },
            { nombre: "Ley 18.101, arriendo de predios urbanos (BCN)", url: "https://www.bcn.cl/leychile/navegar?idLey=18101" },
        ],
    },
    "unir-pdf": {
        para: "Juntar varios PDF y fotos en un solo archivo, para trámites y postulaciones que aceptan un documento.",
        reviso: "El formato PDF (ISO 32000), la documentación de pdf-lib en su versión mantenida por Cantoo y la guía de Google Chrome para reordenar arrastrando.",
        funciona: "Corre en tu navegador. Copia las páginas de cada documento a uno nuevo de una sola vez, para que las letras e imágenes que comparten no se repitan. Una foto que viene girada por el teléfono se endereza antes de entrar.",
        comprueba: "Las pruebas unen dos PDF en otro orden, repiten páginas, suman giros y abren archivos con contraseña correcta, equivocada y vacía. Un archivo cortado da un aviso, no una página en blanco.",
        fuentes: [
            { nombre: "ISO 32000-2: el formato PDF (PDF Association)", url: "https://pdfa.org/resource/iso-32000-2/" },
            { nombre: "pdf-lib, versión mantenida por Cantoo", url: "https://github.com/cantoo-scribe/pdf-lib" },
        ],
    },
    "organizar-pdf": {
        para: "Ver las páginas de un PDF como hojas sobre una mesa para moverlas, girarlas, quitarlas o separarlas.",
        reviso: "El formato PDF (ISO 32000), la documentación de PDF.js para dibujar las páginas y la guía de Google Chrome para reordenar arrastrando, también con teclado.",
        funciona: "Corre en tu navegador. PDF.js dibuja cada página recién cuando se acerca a la pantalla, así un documento de 300 hojas no se dibuja entero. El giro se guarda en la página y no en la imagen.",
        comprueba: "Las pruebas leen rangos como los de una impresora (1-3, 7, 10-), rechazan los que se salen del documento y revisan que el giro se sume al que la página ya traía.",
        fuentes: [
            { nombre: "ISO 32000-2: el formato PDF (PDF Association)", url: "https://pdfa.org/resource/iso-32000-2/" },
            { nombre: "PDF.js (Mozilla)", url: "https://mozilla.github.io/pdf.js/" },
            { nombre: "pdf-lib, versión mantenida por Cantoo", url: "https://github.com/cantoo-scribe/pdf-lib" },
        ],
    },
    "comprimir-pdf": {
        para: "Bajar el peso de un PDF sin convertir sus páginas en fotos: el texto sigue siendo texto.",
        reviso: "Cómo guarda el PDF sus imágenes (ISO 32000: DCTDecode, FlateDecode y sus predictores) y los filtros de la especificación de PNG, que el PDF reutiliza.",
        funciona: "Corre en tu navegador. Recorre las imágenes del archivo, las achica a 2.200, 1.500 o 1.000 píxeles por lado según el nivel y se queda con la versión que pese menos. Las que están en CMYK, con paleta o que hacen de máscara no se tocan, porque cambiarían de color.",
        comprueba: "Una prueba comprime un PDF con dos imágenes a menos de un cuarto de su peso y después lee el texto con PDF.js para confirmar que sigue ahí. Otra deshace a mano los cinco filtros de PNG.",
        fuentes: [
            { nombre: "ISO 32000-2: el formato PDF (PDF Association)", url: "https://pdfa.org/resource/iso-32000-2/" },
            { nombre: "PNG, tercera edición: filtros (W3C)", url: "https://www.w3.org/TR/png-3/#9Filters" },
            { nombre: "pdf-lib, versión mantenida por Cantoo", url: "https://github.com/cantoo-scribe/pdf-lib" },
        ],
    },
    "editar-word": {
        para: "Corregir un Word desde un teléfono o un computador sin Office, sin subirlo a ningún servicio.",
        reviso: "El motor de «Documents», de Puter, publicado con licencia MIT, la norma Office Open XML (ECMA-376) y documentos reales, para ver qué se pierde al abrir y guardar.",
        funciona: "Ese motor dibuja la hoja y entiende el formato de Word; la interfaz es propia. Lo que no sabe cambiar lo abre solo para leer, para no dañarlo.",
        comprueba: "Antes de entregar el archivo lo vuelve a abrir y revisa que diga lo mismo que la pantalla. Las pruebas confirman que nada se pida a otro servidor, ni con una imagen de internet dentro del documento.",
        fuentes: [
            { nombre: "Documents (Puter, licencia MIT)", url: "https://github.com/HeyPuter/everything" },
            { nombre: "Office Open XML, ECMA-376", url: "https://ecma-international.org/publications-and-standards/standards/ecma-376/" },
        ],
    },
    "firmar-pdf": {
        para: "Poner una firma manuscrita sobre un PDF sin imprimirlo ni subirlo a un servicio.",
        reviso: "La ley 19.799 sobre documentos electrónicos y firma electrónica, la especificación Pointer Events del W3C y el formato PDF (ISO 32000) para páginas giradas.",
        funciona: "Corre en tu navegador. El trazo se afina cuando la mano va rápido, como un lápiz de tinta. En una foto, cada punto se compara con la luz de su zona: así una sombra no se confunde con la tinta.",
        comprueba: "Las pruebas calculan dónde cae la firma con la página en sus cuatro giros, revisan que quede derecha y, desde una foto con sombra, que quede la tinta y se vaya el papel.",
        fuentes: [
            { nombre: "Ley 19.799 (Biblioteca del Congreso Nacional)", url: "https://www.bcn.cl/leychile/navegar?idNorma=196640" },
            { nombre: "Pointer Events (W3C)", url: "https://www.w3.org/TR/pointerevents3/" },
            { nombre: "pdf-lib, versión mantenida por Cantoo", url: "https://github.com/cantoo-scribe/pdf-lib" },
        ],
    },
    "imagenes-a-pdf": {
        para: "Pasar fotos y escaneos a un PDF ordenado, en las hojas que se usan en Chile.",
        reviso: "El formato PDF (ISO 32000), la etiqueta de orientación de Exif (CIPA DC-008) y la norma chilena de formatos de papel, que define el oficio de 216 × 330 mm.",
        funciona: "Corre en tu navegador. Un JPG derecho entra sin volver a comprimirse. Los que el teléfono guardó girados pasan por un canvas, porque un PDF ignora ese dato y la foto saldría acostada.",
        comprueba: "Una prueba arma un PDF en oficio con una imagen parada y otra apaisada y mide las hojas; otra revisa que en «como la foto» se mantenga la proporción.",
        fuentes: [
            { nombre: "ISO 32000-2: el formato PDF (PDF Association)", url: "https://pdfa.org/resource/iso-32000-2/" },
            { nombre: "Estándares de CIPA (Exif, DC-008)", url: "https://www.cipa.jp/e/std/std-sec.html" },
            { nombre: "pdf-lib, versión mantenida por Cantoo", url: "https://github.com/cantoo-scribe/pdf-lib" },
        ],
    },
    "pdf-a-imagenes": {
        para: "Sacar las páginas de un PDF como imágenes, con una resolución conocida y no la de una captura de pantalla.",
        reviso: "La documentación de PDF.js, el lector de PDF de Firefox, y los límites de tamaño del canvas en los navegadores.",
        funciona: "Corre en tu navegador. PDF.js dibuja cada página sobre blanco, con sus tablas de caracteres y letras servidas desde este mismo sitio. Un solo canvas se reutiliza para todas las páginas, para no llenar la memoria de un teléfono.",
        comprueba: "Las pruebas convierten un PDF de tres páginas en el navegador, revisan el ZIP y miden las imágenes. No hay prueba con planos de gran formato.",
        fuentes: [
            { nombre: "PDF.js (Mozilla)", url: "https://mozilla.github.io/pdf.js/" },
            { nombre: "HTML: canvas.toBlob (WHATWG)", url: "https://html.spec.whatwg.org/multipage/canvas.html#dom-canvas-toblob" },
            { nombre: "ISO 32000-2: el formato PDF (PDF Association)", url: "https://pdfa.org/resource/iso-32000-2/" },
        ],
    },
    "repasar-apuntes": {
        para: "Estudiar tratando de recordar en vez de releer, con preguntas que salen de los propios apuntes.",
        reviso: "Dos estudios sobre memoria: recordar un texto deja más que releerlo cuando la prueba es días después, y conviene separar más los repasos mientras más lejos esté la prueba. Descarté que un modelo escribiera las preguntas, porque puede inventar un dato y quien estudia no tiene cómo saberlo.",
        funciona: "Con reglas escritas que buscan definiciones, nombres y años en frases que se entienden solas. El calendario es FSRS, de código abierto. Todo corre y se guarda en tu navegador.",
        comprueba: "Con tres exámenes en artículos de Wikipedia que las reglas no habían visto. Sirvieron 64 de 136 preguntas, luego 123 de 213 y, tras cambiar las reglas dos veces, 116 de 152, el 76 %. Las revisó un modelo de IA, uno solo, y dudó en 17. No está probado con apuntes de clases ni con personas estudiando.",
        fuentes: [
            { nombre: "Recordar rinde más que releer (Roediger y Karpicke, 2006)", url: "https://pubmed.ncbi.nlm.nih.gov/16507066/" },
            { nombre: "Cuánto separar los repasos (Cepeda y otros, 2008)", url: "https://pubmed.ncbi.nlm.nih.gov/19076480/" },
            { nombre: "FSRS para JavaScript (Open Spaced Repetition)", url: "https://github.com/open-spaced-repetition/ts-fsrs" },
            { nombre: "Comparación de calendarios de repaso", url: "https://github.com/open-spaced-repetition/srs-benchmark" },
        ],
    },
    "entender-carta": {
        para: "Saber hasta cuándo se puede responder una carta oficial sin tener que descifrarla entera.",
        reviso: "Las reglas para contar plazos en cada ámbito, leídas en LeyChile, y cómo las aplican Contraloría, Impuestos Internos, la Dirección del Trabajo y la Corte Suprema. Donde la ley no es clara se usa la lectura que vence antes.",
        funciona: "Con reglas escritas, no con un modelo: busca plazos, fechas, montos y advertencias en el texto y calcula con el mismo calendario de feriados de la calculadora de días hábiles. Todo corre en tu navegador.",
        comprueba: "Con 40 textos chilenos reales, abiertos solo al final y marcados con ayuda de un modelo de IA. Encontró 38 de los 40 plazos de quien los recibe y mostró 8 de sobra. Tomó como tuyos los 17 de la institución y reconoció 11 de 29 consecuencias: corregí ambas reglas y todavía no las vuelvo a medir.",
        fuentes: [
            { nombre: "Ley 19.880, plazos ante el Estado (BCN)", url: "https://www.bcn.cl/leychile/navegar?idNorma=210676&idParte=8512607" },
            { nombre: "Código de Procedimiento Civil, artículo 66 (BCN)", url: "https://www.bcn.cl/leychile/navegar?idNorma=22740&idParte=8767665" },
            { nombre: "Código Tributario, artículo 11 (BCN)", url: "https://www.bcn.cl/leychile/navegar?idNorma=6374&idParte=8573334" },
            { nombre: "Contraloría, dictamen 51.943 de 2016", url: "https://www.contraloria.cl/pdfbuscador/dictamenes/051943N16/html" },
            { nombre: "Corte Suprema, rol 16.088-2026", url: "https://www.pjud.cl/prensa-y-comunicaciones/getRulingNew/77980" },
        ],
    },
    "imagen-a-texto": {
        para: "Copiar el texto de una foto o de un PDF escaneado sin volver a escribirlo y sin mandarlo a otro servidor.",
        reviso: "La documentación de Tesseract, el reconocedor de texto de código abierto, y la de su versión para navegadores, Tesseract.js.",
        funciona: "Corre en tu navegador, en un proceso aparte para que la página no se pegue. El modelo de español y el lector se sirven desde este mismo sitio. Si una página del PDF ya trae su texto, se copia ese en vez de adivinar las letras.",
        comprueba: "Una prueba dibuja un letrero en español y confirma que lee palabras con eñe y tilde. Otra revisa la limpieza: une las palabras cortadas con guion y respeta los nombres compuestos.",
        fuentes: [
            { nombre: "Tesseract OCR", url: "https://github.com/tesseract-ocr/tesseract" },
            { nombre: "Tesseract.js", url: "https://github.com/naptha/tesseract.js" },
            { nombre: "PDF.js (Mozilla)", url: "https://mozilla.github.io/pdf.js/" },
        ],
    },
    "grabar-pantalla": {
        para: "Grabar la pantalla con voz para explicar algo, sin instalar un programa ni dejar el video en un servicio.",
        reviso: "Las especificaciones Screen Capture y MediaRecorder del W3C y la de Web Audio, para mezclar la voz con el sonido de la pantalla.",
        funciona: "Corre en tu navegador. El permiso para capturar está abierto solo en esta página del sitio. La voz y el sonido del equipo se juntan en una sola pista, porque un video lleva una. Al terminar se apagan la cámara y el micrófono.",
        comprueba: "Una prueba graba una pantalla simulada, la pausa, la termina y revisa que salga un video descargable. La burbuja de la cámara solo se probó a mano.",
        fuentes: [
            { nombre: "Screen Capture (W3C)", url: "https://www.w3.org/TR/screen-capture/" },
            { nombre: "MediaStream Recording (W3C)", url: "https://www.w3.org/TR/mediastream-recording/" },
        ],
    },
    "comparar-cv": {
        para: "Saber si vale la pena postular a un aviso y qué ajustar en el CV antes de mandarlo, sin entregárselo a nadie.",
        reviso: "La Dirección del Trabajo, sobre lo que un aviso no puede exigir, y las recomendaciones de un servicio universitario de empleo sobre qué archivos leen los sistemas de selección.",
        funciona: "Corre en tu navegador y sin IA. Separa el aviso en lo que exige, lo que prefiere y las funciones; busca cada cosa en tu CV y dice de qué trabajo la sacó. Los períodos que se cruzan se cuentan una vez. Lo excluyente pesa el triple.",
        comprueba: "Las pruebas leen CV inventados escritos de cuatro formas, suman sus años, revisan que no dé por cubierto algo que el CV no dice y que un aviso que pide edad o sexo quede marcado.",
        fuentes: [
            { nombre: "Qué condiciones de un aviso son discriminatorias (Dirección del Trabajo)", url: "https://www.dt.gob.cl/portal/1628/w3-article-95023.html" },
            { nombre: "Cómo leen un CV los sistemas de selección (Santa Monica College)", url: "https://www.smc.edu/student-support/career-services/get-the-job/stem/resume-writing/the-secret-to-applicant-tracking-systems.php" },
        ],
    },
    "comparar-textos": {
        para: "Ver qué cambió entre dos versiones de un texto, un contrato o un código sin leer las dos completas.",
        reviso: "El algoritmo de Myers para encontrar la menor cantidad de cambios entre dos textos y la documentación de jsdiff 9, que lo implementa.",
        funciona: "Corre en tu navegador. Compara primero por líneas y después, dentro de cada par que cambió, por palabras. Si dos líneas casi no se parecen, las muestra enteras: marcar palabras sueltas confundiría.",
        comprueba: "Las pruebas revisan los números de línea, las palabras marcadas, los finales de línea de Windows, los textos vacíos y que lo igual que queda lejos de un cambio se junte.",
        fuentes: [
            { nombre: "jsdiff", url: "https://github.com/kpdecker/jsdiff" },
            { nombre: "El algoritmo de Myers explicado (J. Coglan)", url: "https://blog.jcoglan.com/2017/02/12/the-myers-diff-algorithm-part-1/" },
        ],
    },
    "credito-hipotecario": {
        para: "Saber cuánto cuesta de verdad un crédito hipotecario en Chile, más allá del dividendo.",
        reviso: "La información de la CMF sobre prepago de créditos hipotecarios y la serie del Banco Central de tasas para vivienda en UF.",
        funciona: "La cuenta corre en tu navegador; el valor de la UF llega con la página. Usa cuota fija en UF y arma el crédito mes a mes, para poder sumar abonos en cualquier momento. La tasa mensual es la anual dividida en doce, y lo dice.",
        comprueba: "Las pruebas calzan la cuota con la fórmula de una anualidad, revisan que el saldo llegue justo a cero y que pagar de más siempre acorte el plazo. Incluyen tasa cero y pie completo.",
        fuentes: [
            { nombre: "CMF: cuánto cuesta prepagar un crédito hipotecario", url: "https://www.cmfchile.cl/educa/621/w3-article-27382.html" },
            { nombre: "CMF: adelantar el pago del crédito hipotecario", url: "https://www.cmfchile.cl/educa/600/w3-article-27379.html" },
            { nombre: "Banco Central: tasas de interés promedio", url: "https://si3.bcentral.cl/Bdemovil/BDE/Series/MOV_BD_TI15" },
        ],
    },
};
