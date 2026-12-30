/**
 * Contenido editorial de cada herramienta.
 *
 * Vive separado de `tools-content.ts` (que es metadata: title, description,
 * keywords) porque son cosas distintas y cambian a ritmos distintos: la
 * metadata la gobierna el auditor con reglas de longitud, esto es prosa.
 *
 * FAQ con respuesta directa y límites explícitos. La claridad sirve al lector;
 * ninguna estructura o longitud garantiza una cita en motores de respuesta.
 */

export interface ToolCopyStep {
    title: string;
    body: string;
}

export interface ToolCopyFaq {
    question: string;
    answer: string;
}

export interface ToolCopy {
    /** 60-90 palabras. Qué es y para quién, sin rodeos. */
    intro: string;
    /** Guía de uso, 3-4 pasos. */
    steps: ToolCopyStep[];
    /** Casos de uso reales, 3-4. */
    useCases: ToolCopyStep[];
    /** 4-5 preguntas. Alimenta el schema FAQPage. */
    faq: ToolCopyFaq[];
}

export const TOOLS_COPY: Record<string, ToolCopy> = {
    qr: {
        intro:
            "Este generador crea códigos QR para enlaces, texto, WiFi, contactos, eventos y experiencias de realidad aumentada, de a uno o hasta 200 desde una lista. Los datos quedan escritos en el patrón: no hay marca de agua ni una suscripción que los haga caducar. Después de cada cambio el sitio escanea su propio código para confirmar que se lee, y te dice de qué tamaño imprimirlo. También hace lo contrario: abre la imagen de un QR ajeno y muestra a dónde lleva antes de que lo visites.",
        steps: [
            {
                title: "Elige el tipo de contenido",
                body: "URL es lo más común, pero WiFi ahorra dictar contraseñas, incluso de redes ocultas, y vCard entrega nombre, cargo, teléfonos, correo, web y dirección con un escaneo. El tipo cambia qué campos se piden, no la dificultad.",
            },
            {
                title: "Rellena los datos",
                body: "El código se regenera mientras escribes. Cuanto más texto codifiques, más denso queda el patrón y más difícil resulta escanearlo de lejos o impreso en pequeño.",
            },
            {
                title: "Ajusta diseño y logo",
                body: "Elige un estilo listo o define colores, degradado y la forma de los módulos y los ojos. Puedes sumar un logo y una línea de texto debajo, como «Escanea para ver la carta». Cuando cambias algo, la página escanea el resultado y avisa si no se pudo leer.",
            },
            {
                title: "Descarga en PNG o SVG",
                body: "PNG, de 256 a 2048 píxeles, sirve para pantalla y redes. Para imprimir usa SVG: se amplía a cualquier tamaño sin pixelarse. La tabla «De qué tamaño imprimirlo» da el lado mínimo según la distancia desde la que lo van a escanear.",
            },
        ],
        useCases: [
            {
                title: "WiFi para visitas",
                body: "Genera el código con el SSID y la contraseña, imprímelo y déjalo a la vista. Quien llegue se conecta escaneando, sin que nadie tenga que deletrear la clave.",
            },
            {
                title: "Menús y catálogos",
                body: "Un QR sobre la mesa que apunta a la carta actualizada evita reimprimir cada vez que cambia un precio. El código sigue sirviendo aunque el contenido detrás cambie.",
            },
            {
                title: "Tarjetas de presentación",
                body: "Un QR de tipo vCard pasa nombre, cargo, teléfono, correo, empresa, web y dirección a la agenda del otro sin que tenga que teclear nada ni transcribir mal un dígito.",
            },
            {
                title: "Invitaciones a eventos",
                body: "Un QR de evento agrega al calendario el título, el lugar, el inicio, el término y la descripción. La hora se guarda en UTC, así cada teléfono la muestra en su zona horaria.",
            },
        ],
        faq: [
            {
                question: "¿Cómo creo muchos códigos QR de una vez?",
                answer: "Elige «Crear varios» y pega una lista con un código por línea: el nombre, un punto y coma y el contenido. También sirven dos columnas copiadas de una planilla. Todos salen con el mismo diseño, con el nombre escrito debajo si quieres, en un ZIP de PNG o SVG. Caben hasta 200 por tanda.",
            },
            {
                question: "¿Cómo sé a dónde lleva un QR antes de abrirlo?",
                answer: "Elige «Leer uno» y arrastra o pega una captura del código. Verás el sitio de verdad, si va sin cifrar, si es un enlace acortado y si el dominio usa letras que imitan a otras. La página no visita el enlace ni consulta listas de sitios peligrosos: muestra lo que está escrito para que decidas tú.",
            },
            {
                question: "¿De qué tamaño tengo que imprimir un código QR?",
                answer: "La regla de uso común es un décimo de la distancia: para escanearlo a un metro, unos 10 cm de lado. Eso vale para un código simple. Si guarda más texto tiene más cuadritos y debe crecer en la misma proporción. La página hace esa cuenta con tu código y nunca recomienda menos de 2 cm.",
            },
            {
                question: "¿Cómo creo un QR con realidad aumentada?",
                answer: "Elige Realidad aumentada, añade una URL HTTPS pública del modelo GLB o glTF y, para iPhone o iPad, un archivo USDZ. Prueba la vista 3D y descarga el QR. La herramienta enlaza un modelo existente: no convierte una fotografía en un objeto 3D. La disponibilidad de AR depende del móvil y de sus servicios.",
            },
            {
                question: "¿Los códigos QR caducan?",
                answer: "El patrón no tiene una fecha de caducidad. Un QR de texto o WiFi conserva los datos que grabaste; un QR de enlace necesita que su destino siga disponible. Los QR de realidad aumentada dependen además del visor /ar de este sitio y del alojamiento del modelo. Comprueba esos destinos antes de imprimir.",
            },
            {
                question: "¿Cuántos caracteres caben en un código QR?",
                answer: "Depende de la corrección de errores y del tipo de texto. En el tamaño máximo, con corrección L, caben 2.953 bytes, o 4.296 caracteres si usas solo mayúsculas, números y unos pocos signos. Con corrección H, la que se usa con logo y la que viene por defecto, el tope baja a 1.273 bytes. Una letra con tilde ocupa dos bytes. Mucho antes del tope, el patrón se vuelve tan denso que cuesta leerlo impreso en pequeño.",
            },
            {
                question: "¿Puedo cambiar el destino después de imprimir el código?",
                answer: "No directamente: el destino está grabado en el patrón. La solución es codificar una URL propia que tú controles y redirigir desde tu servidor. Así cambias el destino sin reimprimir nada, a costa de depender de que esa URL siga viva.",
            },
            {
                question: "¿Se puede escanear un QR de color?",
                answer: "Sí, siempre que haya contraste fuerte entre el patrón y el fondo. La regla práctica: patrón oscuro sobre fondo claro. Invertirlo funciona en cámaras modernas, pero falla en lectores antiguos y en condiciones de poca luz, así que no conviene arriesgarse.",
            },
        ],
    },

    claves: {
        intro:
            "Una contraseña fuerte no es la que resulta difícil de recordar, sino la que resulta cara de adivinar. Este generador crea claves de caracteres al azar, con la longitud y los grupos que definas, o frases de palabras en español que se teclean mejor. Usa el generador criptográfico del navegador y calcula la entropía de cada clave. Nada viaja por la red: la clave se produce en tu equipo y no se registra en ningún lado.",
        steps: [
            {
                title: "Elige caracteres o frase",
                body: "Los caracteres al azar dan más seguridad por cada carácter. Una frase de palabras se recuerda y se teclea mejor, sobre todo en el celular, a cambio de ser más larga.",
            },
            {
                title: "Define la longitud",
                body: "Entre 8 y 128 caracteres, o entre 3 y 12 palabras. Doce caracteres es el mínimo razonable hoy; dieciséis o más para lo que de verdad importa. En frases, cada palabra suma unos 10,5 bits: seis dan unos 63.",
            },
            {
                title: "Elige los tipos de carácter",
                body: "Minúsculas, mayúsculas, números, símbolos, paréntesis y otros signos. La clave lleva al menos uno de cada grupo elegido. Si un sistema rechaza símbolos, compénsalo alargando la clave.",
            },
            {
                title: "Genera, copia y guárdala",
                body: "Ninguna de las claves descartadas queda guardada. Guarda la elegida en un gestor de contraseñas: una clave fuerte anotada en un papel pegado al monitor deja de ser fuerte.",
            },
        ],
        useCases: [
            {
                title: "Cuentas nuevas",
                body: "Cada servicio con su clave única. Así una filtración en un sitio cualquiera no abre la puerta de todos los demás, que es como se pierde el acceso en cadena.",
            },
            {
                title: "Claves de WiFi",
                body: "La contraseña por defecto del router suele derivarse del modelo o del número de serie. Una clave aleatoria larga elimina esa relación y con ella los ataques de diccionario.",
            },
            {
                title: "Credenciales de servicio",
                body: "Bases de datos, APIs y cuentas de despliegue no las teclea nadie, así que no hay razón para que sean cortas ni memorizables. Genera cadenas largas y guárdalas cifradas.",
            },
            {
                title: "Contraseña maestra del gestor",
                body: "Es la única que tienes que recordar y teclear tú. Una frase de seis o más palabras al azar se memoriza sin anotarla.",
            },
        ],
        faq: [
            {
                question: "¿Es seguro generar una contraseña en una página web?",
                answer: "Depende de dónde se genere. Esta usa la API criptográfica del navegador, así que la clave se crea en tu equipo y nunca se envía. Puedes comprobarlo desconectando la red antes de generarla: sigue funcionando. Desconfía de cualquier generador que necesite conexión para producir la clave.",
            },
            {
                question: "¿Cómo saber si mi contraseña fue filtrada?",
                answer: "Escríbela en «¿La contraseña que ya usas se filtró?» y aprieta «Revisar». Se compara con las contraseñas de filtraciones conocidas que reúne Have I Been Pwned, sin mandarla: tu navegador calcula su huella SHA-1 y pide todas las que empiezan con los mismos 5 caracteres. Si aparece, cámbiala en cada sitio donde la uses.",
            },
            {
                question: "¿Qué longitud debería tener mi contraseña?",
                answer: "Doce caracteres aleatorios es el mínimo sensato en 2026, y dieciséis para cuentas críticas como el correo o el gestor de contraseñas. La longitud aporta más resistencia que la complejidad: una clave larga de solo letras aguanta más que una corta llena de símbolos.",
            },
            {
                question: "¿Sirve de algo cambiar la contraseña cada tres meses?",
                answer: "Poco, y suele ser contraproducente. Forzar cambios frecuentes empuja a la gente a variaciones predecibles del tipo Clave1, Clave2. Las guías actuales del NIST recomiendan claves largas y únicas, cambiadas solo ante sospecha real de filtración.",
            },
            {
                question: "¿Una frase de palabras es tan segura como una clave de caracteres?",
                answer: "Si las palabras salen al azar, sí, a igual entropía. Aquí cada palabra sale de una lista de 1.451 palabras en español, sin tildes ni ñ, y suma unos 10,5 bits: seis palabras dan unos 63 bits, y el número opcional del 0 al 99 suma algunos más. La cuenta supone que el atacante conoce la lista; la fuerza sale solo del azar.",
            },
            {
                question: "¿Puedo reutilizar una contraseña fuerte en varios sitios?",
                answer: "No. La fortaleza no protege contra la reutilización: si el sitio más débil que la usa filtra su base de datos, esa clave queda expuesta para todos los demás. Una contraseña única por servicio es lo que contiene el daño de una filtración ajena.",
            },
        ],
    },

    base64: {
        intro:
            "Base64 convierte datos binarios en texto imprimible usando 64 caracteres seguros. No es cifrado ni compresión: es una forma de meter una imagen o un archivo por un canal que solo acepta texto, como un correo, un JSON o una hoja de CSS. Aquí puedes codificar y decodificar texto, y convertir una imagen en una data URI, íntegramente en el navegador.",
        steps: [
            {
                title: "Elige el sentido",
                body: "Codificar convierte tu contenido en una cadena Base64. Decodificar hace lo contrario y recupera el original. Texto e imagen van en pestañas separadas; al decodificar acepta Base64 URL (JWT), URL de datos y cabeceras «Basic», y avisa si lo que trae no es texto.",
            },
            {
                title: "Pega el contenido o suelta el archivo",
                body: "Para texto, escribe o pega directamente. Para imágenes, arrastra el archivo: obtendrás la data URI completa, con su prefijo, lista para usar en CSS o HTML. La cadena sola es lo que va después de la coma.",
            },
            {
                title: "Copia el resultado",
                body: "El data URI incluye el prefijo con el tipo MIME, que es lo que el navegador necesita para saber qué está recibiendo. Sin ese prefijo la cadena no se renderiza.",
            },
        ],
        useCases: [
            {
                title: "Iconos pequeños en CSS",
                body: "Incrustar un icono como data URI ahorra una petición HTTP. Compensa solo en archivos de pocos kilobytes: por encima de eso, el peso extra supera lo ahorrado.",
            },
            {
                title: "Depurar APIs",
                body: "Muchas APIs devuelven adjuntos y firmas en Base64. Decodificarlos aquí permite ver qué llegó de verdad sin escribir un script para inspeccionar la respuesta.",
            },
            {
                title: "Cabeceras de autenticación",
                body: "La autenticación básica de HTTP codifica usuario y contraseña en Base64. Decodificar la cabecera muestra exactamente qué credenciales viajan, que casi nunca es lo que uno cree.",
            },
        ],
        faq: [
            {
                question: "¿Base64 cifra la información?",
                answer: "No, y confundirlo con cifrado es un error de seguridad frecuente. Base64 es una codificación reversible sin clave: cualquiera puede decodificarla al instante. Nunca lo uses para proteger contraseñas, tokens ni datos personales; para eso hace falta cifrado real.",
            },
            {
                question: "¿Por qué la cadena Base64 pesa más que el archivo original?",
                answer: "Porque representa cada 3 bytes con 4 caracteres, lo que añade aproximadamente un 33% de tamaño. Es el precio de convertir binario en texto imprimible. Por eso incrustar imágenes grandes como data URI perjudica el rendimiento en vez de ayudarlo.",
            },
            {
                question: "¿Qué es un data URI y en qué se diferencia?",
                answer: "Un data URI es la cadena Base64 con un prefijo que declara el tipo de contenido, por ejemplo data:image/png;base64. Ese prefijo es lo que permite al navegador interpretarla como imagen. La cadena suelta, sin prefijo, no se renderiza en ningún lado.",
            },
            {
                question: "¿Se suben mis archivos a algún servidor?",
                answer: "No. La imagen se lee con la API FileReader y el texto se convierte con TextEncoder, todo en tu navegador: el archivo nunca sale de tu equipo. Puedes comprobarlo desconectando la red: la herramienta sigue codificando y decodificando con normalidad.",
            },
        ],
    },

    json: {
        intro:
            "JSON mal formateado es ilegible, y el error casi siempre es una coma de más, una comilla simple o una llave sin cerrar. Este formateador indenta la estructura, la colorea por tipo de dato y ubica el error por línea y columna, con una explicación en español. También muestra el JSON como árbol plegable y avisa de lo que JSON.parse cambia sin decir nada: claves repetidas y enteros demasiado grandes para JavaScript. Todo se procesa en tu navegador.",
        steps: [
            {
                title: "Pega el JSON o abre un archivo",
                body: "Da igual si viene en una sola línea o mal indentado. Puedes abrir un archivo de hasta 5 MB; los textos grandes se analizan en segundo plano para que la página no se congele.",
            },
            {
                title: "Lee el resultado",
                body: "Si es válido, verás la estructura indentada y coloreada. Si no, verás la línea, la columna y qué falla: comillas simples, una coma final, un comentario o una llave sin cerrar.",
            },
            {
                title: "Recorre el árbol",
                body: "La vista Árbol muestra cada objeto y arreglo plegable, con sus claves. Sirve para ubicarse en una respuesta larga sin leer cientos de llaves.",
            },
            {
                title: "Copia, minifica o descarga",
                body: "Elige 2 o 4 espacios de indentación. El formato compacto, sin espacios, es el que conviene enviar por la red; el resultado también se descarga como .json.",
            },
        ],
        useCases: [
            {
                title: "Depurar respuestas de API",
                body: "Una respuesta anidada en una sola línea es imposible de leer. Formatearla muestra la jerarquía real y hace evidente qué campo falta o llega nulo.",
            },
            {
                title: "Validar antes de desplegar",
                body: "Un archivo de configuración con una coma de más rompe el arranque en producción. Validarlo antes cuesta segundos; descubrirlo en el despliegue cuesta bastante más.",
            },
            {
                title: "Revisar payloads de webhooks",
                body: "Los webhooks llegan compactados. Formatearlos permite comparar lo que el proveedor documenta con lo que de verdad envía, que no siempre coincide.",
            },
            {
                title: "Revisar identificadores numéricos largos",
                body: "Algunas APIs y bases de datos usan IDs de 64 bits, más grandes de lo que JavaScript guarda exacto. La herramienta avisa qué número cambiaría y en qué línea está.",
            },
        ],
        faq: [
            {
                question: "¿Por qué mi JSON es inválido si se ve bien?",
                answer: "Las causas más frecuentes son invisibles a simple vista: una coma final después del último elemento, comillas simples en lugar de dobles, o comentarios. JSON no admite ninguna de las tres, aunque JavaScript sí las tolere en su propia sintaxis de objetos.",
            },
            {
                question: "¿JSON admite comentarios?",
                answer: "No. La especificación no los contempla, y cualquier parser estándar falla al encontrarlos. Algunas herramientas aceptan variantes como JSONC o JSON5 que sí los permiten, pero no son JSON válido y no se pueden enviar a una API que espere el formato estándar.",
            },
            {
                question: "¿Se envía mi JSON a algún servidor?",
                answer: "No. El análisis ocurre íntegramente en tu navegador, así que puedes pegar payloads con datos reales sin que salgan de tu equipo. El límite es de 5 MB por texto o archivo.",
            },
            {
                question: "¿Cuál es la diferencia entre formatear y minificar?",
                answer: "Formatear añade saltos de línea e indentación para que un humano pueda leerlo. Minificar quita todo espacio innecesario para que pese menos al viajar por la red. El contenido es el mismo; solo cambia la presentación, salvo en los casos que la herramienta avisa.",
            },
            {
                question: "¿Por qué cambió un número o desapareció una clave al formatear?",
                answer: "JavaScript guarda exactos los enteros hasta 9.007.199.254.740.991; uno mayor se redondea al leerlo y queda distinto al formatear. Y si un objeto repite una clave, solo queda el último valor. La herramienta avisa de ambos casos con un ejemplo y su línea. Si son identificadores, conviene enviarlos como texto.",
            },
        ],
    },

    jwt: {
        intro:
            "Un JWT son tres bloques separados por puntos: cabecera, payload y firma. Los dos primeros son base64url y cualquiera puede leerlos: no están cifrados, solo codificados. Este decodificador los muestra formateados, traduce iat, exp y nbf a fechas legibles y verifica la firma con tu secreto o tu clave pública, usando WebCrypto. El token y la clave no salen de tu navegador.",
        steps: [
            {
                title: "Pega el token",
                body: "Puedes pegarlo tal como viene en la cabecera Authorization: el prefijo Bearer (con o sin «Authorization:»), las comillas, los espacios y los saltos de línea se quitan solos. Si tiene cinco partes es un JWE, que va cifrado y no se puede leer sin su clave.",
            },
            {
                title: "Revisa la cabecera y el payload",
                body: "La cabecera indica el algoritmo; el payload, quién es el usuario, qué permisos tiene y hasta cuándo vale el token. Las fechas se muestran convertidas, con aviso si expiró o si aún no es válido.",
            },
            {
                title: "Verifica la firma",
                body: "Con HS256, HS384 o HS512 escribe el secreto, en texto o en base64. Con RS, PS o ES pega la clave pública en PEM, como JWK o como JWKS; si el token trae kid, se usa la clave que coincide.",
            },
            {
                title: "Atiende los avisos",
                body: "alg: none significa que el token no está firmado y cualquiera pudo fabricarlo. Si la cabecera trae jku, x5u o jwk, la herramienta no usa esa clave: quien fabrica el token puede poner ahí la suya.",
            },
        ],
        useCases: [
            {
                title: "Depurar autenticación",
                body: "Cuando una API responde 401, el payload suele explicar por qué: el token expiró, el emisor no coincide o falta el permiso que el endpoint exige.",
            },
            {
                title: "Verificar expiración",
                body: "El campo exp indica cuándo deja de valer el token. Comparar esa fecha con la actual descarta o confirma la causa más común de fallo intermitente en sesiones.",
            },
            {
                title: "Auditar qué datos viajan",
                body: "Un payload es legible por cualquiera que intercepte el token. Revisarlo muestra si estás metiendo ahí datos personales que no deberían viajar en claro.",
            },
            {
                title: "Comprobar qué clave firmó un token",
                body: "Antes de culpar al código del servidor por un 401, confirmar si el token de pruebas lo firmó la clave que crees o la de otro entorno.",
            },
        ],
        faq: [
            {
                question: "¿Un JWT está cifrado?",
                answer: "No. La cabecera y el payload son Base64, que cualquiera decodifica al instante. La firma garantiza que el contenido no fue alterado, no que sea secreto. Nunca pongas contraseñas ni datos sensibles en el payload de un token.",
            },
            {
                question: "¿Se puede modificar un JWT?",
                answer: "Puedes cambiar el payload, pero entonces la firma deja de cuadrar y el servidor debería rechazarlo. El riesgo real aparece cuando el servidor no verifica la firma o acepta el algoritmo none, que es una vulnerabilidad clásica en implementaciones apresuradas.",
            },
            {
                question: "¿Se envía mi token o mi clave a algún servidor?",
                answer: "No. La decodificación y la verificación ocurren en tu navegador; la firma se comprueba con WebCrypto en la misma pestaña. Esto importa: un token válido o un secreto pegado en un servicio remoto es una credencial entregada a un tercero. Con secretos de producción, lo prudente sigue siendo verificar en tu servidor.",
            },
            {
                question: "¿Qué significa el campo exp?",
                answer: "Es la fecha de expiración en tiempo Unix, es decir segundos transcurridos desde el 1 de enero de 1970. Pasada esa marca el token deja de ser válido y el servidor debe rechazarlo. La herramienta ya la muestra convertida a fecha legible.",
            },
            {
                question: "¿Puedo verificar la firma aquí?",
                answer: "Sí, con HS256/384/512, RS256/384/512, PS256/384/512 y ES256/384/512. Los HS piden el secreto compartido; los demás, la clave pública en PEM (BEGIN PUBLIC KEY), JWK o JWKS. No verifica EdDSA, no descarga claves desde jku ni x5u, y una firma válida no dice si el token expiró: eso se lee en exp.",
            },
        ],
    },
    regex: {
        intro:
            "Una expresión regular es un patrón para buscar dentro de texto. Escribirlas a ciegas es lento y propenso a errores silenciosos: el patrón compila y aun así captura lo que no debía. Este probador usa el motor de JavaScript: resalta cada coincidencia sobre tu texto, lista los grupos capturados, explica qué hace cada parte del patrón y muestra el resultado de un reemplazo. Corre aparte de la página y se corta si tarda más de medio segundo.",
        steps: [
            {
                title: "Escribe el patrón",
                body: "Sin las barras delimitadoras: el campo ya asume que lo que escribes es la expresión. Las banderas g, i, m, s y u se activan aparte.",
            },
            {
                title: "Pega el texto de prueba",
                body: "Hasta 50.000 caracteres. Usa datos reales, no ejemplos inventados: los casos que rompen un patrón casi siempre son los raros, como acentos, espacios dobles o líneas vacías.",
            },
            {
                title: "Revisa grupos y explicación",
                body: "Cada coincidencia aparece con su posición y sus grupos, numerados o con nombre. La explicación desglosa el patrón parte por parte: si extraes el fragmento equivocado, ahí suele verse el paréntesis mal puesto.",
            },
            {
                title: "Prueba el reemplazo",
                body: "Abre el panel de reemplazo y arma el texto nuevo con $1, $<nombre> o $& para la coincidencia completa. Sin la bandera g solo cambia la primera coincidencia.",
            },
        ],
        useCases: [
            {
                title: "Validar formatos de entrada",
                body: "Correos, RUT, teléfonos o códigos postales. Probar el patrón contra casos límite antes de ponerlo en un formulario evita rechazar entradas válidas de usuarios reales.",
            },
            {
                title: "Buscar y reemplazar en el editor",
                body: "Refactorizaciones que un buscar-reemplazar simple no alcanza, como renombrar solo las llamadas a una función y no las menciones en comentarios.",
            },
            {
                title: "Filtrar logs",
                body: "Extraer las líneas con cierto código de error, o quedarse solo con las peticiones de un rango de IP, sin escribir un script para cada consulta puntual.",
            },
        ],
        faq: [
            {
                question: "¿Por qué mi expresión regular es tan lenta?",
                answer: "Casi siempre por retroceso catastrófico: cuantificadores anidados como (a+)+ hacen que el motor pruebe una cantidad explosiva de combinaciones antes de rendirse. Aquí la ejecución se corta a los 500 ms y te avisa. La solución es evitar anidar cuantificadores y ser lo más específico posible en cada parte del patrón.",
            },
            {
                question: "¿Cuál es la diferencia entre codicioso y perezoso?",
                answer: "Un cuantificador codicioso como .* captura todo lo que puede y luego retrocede; uno perezoso como .*? captura lo mínimo y va creciendo. Es la causa habitual de que un patrón para extraer una etiqueta HTML se trague el documento entero.",
            },
            {
                question: "¿Sirve una expresión regular para validar correos?",
                answer: "Para un filtro básico sí, pero la especificación real de direcciones de correo es tan permisiva que ninguna expresión razonable la cubre entera. En producción conviene validar que haya una arroba y un punto, y confirmar de verdad enviando un correo.",
            },
            {
                question: "¿Las expresiones regulares funcionan igual en todos los lenguajes?",
                answer: "No. La sintaxis básica se comparte, pero el comportamiento de lookbehind, grupos con nombre y clases Unicode varía entre JavaScript, Python, PCRE y Go. Un patrón probado aquí funciona en JavaScript; conviene verificarlo en el motor de destino.",
            },
            {
                question: "¿Se envía mi texto a algún servidor?",
                answer: "No. El patrón y el texto de prueba se evalúan en tu navegador. Solo las funciones con IA salen de él: Generar con IA envía la descripción que escribes y Generar ejemplos envía el patrón, nunca el texto de prueba. Ambas tienen un límite de usos.",
            },
        ],
    },

    rut: {
        intro:
            "El RUT chileno termina en un dígito verificador que se calcula con el resto de los números: si uno está mal escrito, el dígito no calza. Esta herramienta revisa un RUT o una lista entera, te dice cuál debería ser el dígito cuando no calza, lo entrega con o sin puntos y genera RUT de prueba para probar formularios. Todo ocurre en tu navegador: los RUT que pegas no se envían a ningún servidor.",
        steps: [
            { title: "Escribe o pega el RUT", body: "Con o sin puntos, con guion o sin él, con la K en mayúscula o minúscula: se lee igual. El resultado aparece mientras escribes." },
            { title: "Revisa una lista si tienes varios", body: "En «Revisar una lista», pega un RUT por línea (hasta 2.000). Verás cuáles son válidos y, en los que no, el dígito que les correspondería." },
            { title: "Copia en el formato que necesitas", body: "Con puntos y guion para mostrarlo, o sin nada para guardarlo en una base de datos. Los válidos de una lista se copian de una vez." },
        ],
        useCases: [
            { title: "Limpiar una planilla", body: "Antes de cargar clientes o trabajadores a un sistema, encontrar los RUT mal digitados de una lista sin revisarlos uno por uno." },
            { title: "Probar un formulario", body: "Generar RUT que pasan la validación para probar un registro o un pago sin usar datos de personas que conoces." },
            { title: "Completar un dígito perdido", body: "Recuperar el dígito verificador cuando solo tienes los números, por ejemplo en un documento antiguo o una lista mal exportada." },
        ],
        faq: [
            { question: "¿Cómo se calcula el dígito verificador del RUT?", answer: "Con el módulo 11: se multiplican los dígitos de derecha a izquierda por 2, 3, 4, 5, 6 y 7 (y se vuelve a empezar), se suman, y al 11 se le resta el resto de dividir esa suma por 11. Si da 11 el dígito es 0, y si da 10 es K." },
            { question: "¿Que el RUT sea válido significa que existe?", answer: "No. Válido quiere decir que el dígito verificador calza con los números, que es lo que se puede revisar sin consultar ninguna base de datos. Para saber a quién pertenece un RUT hay que consultar al SII o al Registro Civil." },
            { question: "¿Los RUT de prueba son de personas reales?", answer: "Son números al azar que cumplen el cálculo del dígito, entre 1.000.000 y 29.999.999. Pueden coincidir con el RUT de alguien, así que úsalos solo para probar sistemas, nunca para identificar a una persona." },
            { question: "¿Se envían los RUT que pego?", answer: "No. La validación es un cálculo que hace tu navegador; la página no guarda ni envía lo que escribes." },
        ],
    },

    "uf-utm": {
        intro:
            "La UF cambia todos los días y la UTM una vez al mes, así que convertir un arriendo, una multa o una cotización a pesos exige el valor del día. Esta herramienta muestra la UF, la UTM, el dólar observado y el euro de hoy, y convierte cualquier monto en los dos sentidos: de UF a pesos, de pesos a UTM o de dólares a UF. Los valores vienen del SII y de mindicador.cl, que publican los del Banco Central de Chile.",
        steps: [
            { title: "Mira los valores de hoy", body: "Arriba están la UF del día, la UTM del mes, el dólar observado y el euro, cada uno con su fecha." },
            { title: "Escribe el monto y su unidad", body: "Por ejemplo, 12,5 en UF o 1.250.000 en pesos chilenos. Se aceptan puntos de miles y coma decimal." },
            { title: "Copia el equivalente", body: "Verás el monto en las otras unidades; cada una tiene su botón para copiar. Los pesos van sin decimales, como se pagan." },
        ],
        useCases: [
            { title: "Arriendos y créditos en UF", body: "Saber cuánto se paga este mes por un arriendo, un dividendo o un plan de salud pactado en UF." },
            { title: "Multas y trámites en UTM", body: "Pasar a pesos una multa o un arancel fijado en UTM, con el valor del mes en curso." },
            { title: "Cotizar en dólares", body: "Convertir una cotización o una compra en dólares a pesos con el dólar observado del día." },
        ],
        faq: [
            { question: "¿De dónde salen los valores?", answer: "Del SII, que publica la UF, la UTM y el dólar observado, y de mindicador.cl, un servicio público y gratuito que además trae el euro. De cada valor se usa el más reciente. El sitio los guarda por 30 minutos y los vuelve a pedir con la visita siguiente; si las dos fuentes fallan, muestra los últimos que recibió, hasta por tres días." },
            { question: "¿Por qué la UF de hoy es distinta a la de ayer?", answer: "Porque la UF se reajusta cada día según la inflación (IPC) del mes anterior. Entre el día 10 de un mes y el 9 del siguiente sube o baja de a poco, hasta completar esa variación." },
            { question: "¿El dólar observado es el que me cobra el banco?", answer: "No exactamente. El dólar observado es un promedio que publica el Banco Central con las operaciones del día hábil anterior; bancos y casas de cambio cobran su propio precio, normalmente algo mayor." },
            { question: "¿Qué pasa si la fuente no responde?", answer: "La herramienta lo dice y te deja escribir los valores a mano, así el conversor funciona igual. Nunca muestra un valor inventado." },
        ],
    },

    "sueldo-liquido": {
        intro:
            "El sueldo líquido es lo que llega a tu cuenta después de los descuentos legales: AFP, salud, seguro de cesantía e impuesto único. Esta calculadora hace la liquidación de un mes normal con la UF y la UTM de hoy y los parámetros vigentes (comisión de cada AFP, topes imponibles y tabla del impuesto), y también va al revés: te dice qué bruto pedir para recibir un líquido. Cada descuento aparece por separado, con su porcentaje.",
        steps: [
            { title: "Escribe el bruto o el líquido", body: "«El sueldo bruto» calcula lo que recibes; «El líquido que quiero» calcula el bruto que hay que pactar. Usa el sueldo imponible, sin colación ni movilización." },
            { title: "Elige AFP, salud y contrato", body: "Cada AFP cobra una comisión distinta. En Isapre escribe el precio de tu plan en UF: se descuenta el plan si es mayor que el 7 %. A plazo fijo o por obra, el seguro de cesantía lo paga solo el empleador." },
            { title: "Suma lo no imponible", body: "La colación y la movilización no pagan AFP, salud ni impuesto: se suman tal cual al líquido." },
        ],
        useCases: [
            { title: "Negociar una oferta", body: "Saber cuánto bruto pedir para llegar al líquido que necesitas, antes de aceptar un trabajo." },
            { title: "Revisar tu liquidación", body: "Comparar cada descuento de tu liquidación con el cálculo legal y encontrar diferencias." },
            { title: "Comparar AFP o Isapre", body: "Ver cuánto cambia tu líquido si te cambias a una AFP con menor comisión o a otro plan de salud." },
        ],
        faq: [
            { question: "¿Qué se le descuenta al sueldo bruto?", answer: "El 10 % para tu cuenta de la AFP más la comisión de tu AFP; el 7 % de salud (o el plan de tu Isapre si cuesta más); el 0,6 % del seguro de cesantía si tu contrato es indefinido, y el impuesto único si tu sueldo pasa de 13,5 UTM después de esos descuentos." },
            { question: "¿Qué es el tope imponible?", answer: "Es el máximo sobre el que se calculan la AFP y la salud: 90 UF al mes desde febrero de 2026 (135,2 UF para el seguro de cesantía). Lo que ganes por sobre ese monto no paga cotizaciones, pero sí impuesto." },
            { question: "¿Cómo se calcula el impuesto único?", answer: "Al bruto se le restan la AFP, la salud (hasta 6,3 UF) y el seguro de cesantía. Esa base se ubica en la tabla del SII, que va de exento hasta 13,5 UTM a un 40 % sobre 310 UTM; se multiplica por el factor del tramo y se resta la cantidad a rebajar." },
            { question: "¿El SIS o la reforma de pensiones bajan mi líquido?", answer: "No. El seguro de invalidez y sobrevivencia y el aporte de la reforma de pensiones (Ley 21.735) los paga el empleador, además de tu sueldo." },
            { question: "¿Por qué mi liquidación no calza exacto?", answer: "Porque puede incluir gratificación, horas extra, bonos, APV, préstamos o un anticipo, que esta calculadora no considera. También cambia si tu empleador usa otra UF para el plan de la Isapre." },
        ],
    },

    "boleta-honorarios": {
        intro:
            "Al emitir una boleta de honorarios, una parte del bruto queda retenida para el SII: en 2026 es el 15,25 %, y sube a 16 % en 2027 y a 17 % en 2028 (Ley 21.133). Esta calculadora te dice cuánto recibes de una boleta y, al revés, qué bruto poner para recibir un monto exacto, al peso. Sirve para cotizar un trabajo sin perder la retención y para revisar lo que te pagaron.",
        steps: [
            { title: "Elige qué monto tienes", body: "«Tengo el bruto» si ya sabes el total de la boleta; «Quiero recibir» si sabes cuánto quieres que te llegue." },
            { title: "Escribe el monto", body: "En pesos, con o sin puntos de miles. El resultado aparece al instante." },
            { title: "Revisa el año", body: "Viene con la retención del año en curso. Cámbialo para revisar una boleta antigua o para cotizar un trabajo del próximo año." },
        ],
        useCases: [
            { title: "Cotizar un trabajo", body: "Pedir el bruto que, después de la retención, deja el monto que de verdad quieres cobrar." },
            { title: "Revisar un pago", body: "Comprobar que lo que llegó a tu cuenta corresponde al bruto de la boleta menos la retención." },
            { title: "Planificar el año", body: "Ver cuánto de lo facturado queda retenido para la Operación Renta, donde se pagan tus cotizaciones." },
        ],
        faq: [
            { question: "¿Cuál es la retención de las boletas de honorarios en 2027?", answer: "El 16 % del bruto, desde el 1 de enero de 2027. En 2026 fue de 15,25 % y desde 2028 será de 17 %, según la Ley 21.133." },
            { question: "¿Cómo calculo el bruto para recibir un monto?", answer: "Se divide el líquido por 1 menos la retención: 0,84 en 2027. Por ejemplo, para recibir $500.000 la boleta debe ser de $595.238 (en 2026 eran $589.971). La calculadora lo ajusta al peso para que el líquido calce exacto." },
            { question: "¿Quién paga la retención?", answer: "Si la boleta es para una empresa, ella retiene el monto y lo paga al SII. Si es para una persona, que no retiene, la pagas tú como pago provisional al mes siguiente." },
            { question: "¿Para qué se usa lo retenido?", answer: "En la Operación Renta de abril, la retención paga primero tus cotizaciones de salud, pensión y seguros sociales; lo que sobre se descuenta de tu impuesto o se devuelve." },
        ],
    },

    finiquito: {
        intro:
            "El finiquito junta varios pagos que se calculan distinto: la indemnización por años de servicio y el mes de aviso usan la remuneración completa, con tope de 90 UF, y las vacaciones usan otra base y se pagan en días corridos. Esta calculadora separa cada uno, muestra de dónde sale y cambia según la causal, para que puedas revisar el documento antes de firmarlo.",
        steps: [
            { title: "Elige por qué termina el contrato", body: "La causal sale en la carta de aviso o en la renuncia, y decide si hay indemnización por años de servicio y mes de aviso." },
            { title: "Escribe las fechas y los montos", body: "El primer y el último día, y lo que dice tu liquidación: sueldo base, gratificación mensual, colación y movilización, y el promedio de comisiones si tienes." },
            { title: "Completa lo pendiente", body: "Las vacaciones de años anteriores que no tomaste, si te avisaron con treinta días y el aporte del empleador al seguro de cesantía, que sale en la cartola de la AFC." },
            { title: "Compara con el que te entregaron", body: "Copia el detalle y revisa pago por pago. Si algo no calza, pregunta antes de firmar o escribe una reserva de derechos en el mismo documento." },
        ],
        useCases: [
            { title: "Revisar un finiquito antes de firmar", body: "Ver si están todos los pagos y si la base incluye la gratificación mensual, la colación y la movilización." },
            { title: "Decidir si renunciar", body: "Comparar lo que te pagarían al renunciar con lo que corresponde si la empresa pone término al contrato." },
            { title: "Hacer el finiquito como empleador", body: "Tener el desglose para una persona contratada, con los días de vacaciones ya convertidos en días corridos." },
        ],
        faq: [
            { question: "¿Cuánto corresponde por años de servicio?", answer: "Un mes de remuneración por cada año trabajado y por la fracción superior a seis meses, hasta once. Corresponde si te despiden por necesidades de la empresa o desahucio (artículo 161) y el contrato duró un año o más. La remuneración mensual se cuenta hasta 90 UF." },
            { question: "¿Qué me pagan si renuncio?", answer: "Las vacaciones que no tomaste, las proporcionales del último año y los días trabajados del mes. No hay indemnización por años de servicio ni mes de aviso, salvo que tu contrato la pacte." },
            { question: "¿Cuánto plazo tiene la empresa para pagar el finiquito?", answer: "Diez días hábiles desde que termina la relación laboral, para otorgarlo y poner el pago a tu disposición (artículo 177 del Código del Trabajo)." },
            { question: "¿Cómo se calculan las vacaciones proporcionales?", answer: "Son 1,25 días hábiles por cada mes trabajado desde el último aniversario. Esos días se cuentan desde el día siguiente al término y se pagan también los sábados, domingos y feriados que caen entre medio." },
            { question: "¿El finiquito paga impuestos?", answer: "Las indemnizaciones que fija la ley no pagan impuesto (artículo 178). Los días trabajados del mes sí llevan los descuentos de siempre, como AFP y salud." },
            { question: "¿Y si el despido fue injustificado?", answer: "Puedes demandar dentro de 60 días hábiles. Si un juez te da la razón, ordena pagar el aviso y los años de servicio con un recargo: 30 % si usaron necesidades de la empresa, 50 % si fue por vencimiento del plazo o sin causal, y 80 % si alegaron una falta tuya. Puede llegar a 100 % en los casos más graves." },
        ],
    },

    "horas-extra": {
        intro:
            "Desde el 26 de abril de 2026 la jornada máxima en Chile es de 42 horas a la semana, y con eso cambió lo que vale cada hora extra. Esta calculadora usa la fórmula de la Dirección del Trabajo con tu sueldo base y tu contrato. Si no llevas la cuenta, anota a qué hora entraste y saliste cada día y ella separa las horas normales de las extra, semana por semana.",
        steps: [
            { title: "Escribe tu sueldo base y tu jornada", body: "El sueldo base sale en la liquidación, sin bonos, gratificación, colación ni movilización. La jornada son las horas semanales de tu contrato." },
            { title: "Anota tus horas", body: "Pon cuántas hiciste en el mes o cambia a «Contarlas con mi horario» y marca la entrada y la salida de cada día. Puedes guardar varias semanas." },
            { title: "Revisa el recargo", body: "El mínimo legal es 50 %. Si tu contrato o tu convenio pactó más, cámbialo. En el comercio, el domingo lleva además un 30 %." },
            { title: "Compara con tu liquidación", body: "Copia el detalle y busca la línea de horas extraordinarias. El monto es bruto: después se descuentan AFP, salud e impuesto." },
        ],
        useCases: [
            { title: "Revisar una liquidación", body: "Saber si la empresa usó el divisor de 42 horas y no el de 44 o 45, que paga menos por la misma hora." },
            { title: "Decidir entre pago y descanso", body: "Ver a cuántos días libres equivalen tus horas si acuerdas cambiarlas por feriado." },
            { title: "Calcular sueldos en una pyme", body: "Sacar el valor de la hora extra de cada persona, también en jornadas parciales." },
        ],
        faq: [
            { question: "¿Cómo se calcula el valor de la hora extra?", answer: "Divide el sueldo mensual en 30, multiplica por 28 y divide por las horas de cuatro semanas, que con 42 horas son 168. Esa es la hora normal; la extra vale 50 % más. Es lo mismo que multiplicar el sueldo por 0,0083333. Con $800.000, cada hora extra son $6.667." },
            { question: "¿Cuántas horas extra puedo hacer?", answer: "Hasta dos por día, y se pactan por escrito para necesidades temporales de la empresa, por un máximo de tres meses que se puede renovar (artículos 31 y 32 del Código del Trabajo)." },
            { question: "¿Me las deben pagar si no firmé un pacto?", answer: "Sí, si trabajaste más que tu jornada y tu empleador lo sabía. La ley las considera extraordinarias aunque falte el papel." },
            { question: "¿Me pueden dar días libres en vez de pagarlas?", answer: "Solo si lo acuerdan por escrito. Cada hora extra vale una hora y media de descanso, con un tope de cinco días hábiles al año, y hay que usarlos dentro de seis meses." },
            { question: "¿Hasta cuándo puedo cobrarlas?", answer: "Tienes seis meses desde la fecha en que debieron pagarlas (artículo 510 del Código del Trabajo). Es un plazo más corto que el de otras deudas laborales." },
            { question: "¿Los bonos entran en el cálculo?", answer: "La base es el sueldo convenido para la jornada ordinaria, por eso aquí se pide solo el sueldo base. Si es menor que el ingreso mínimo que corresponde a tu jornada, se usa el ingreso mínimo." },
        ],
    },

    notas: {
        intro:
            "En Chile una prueba con 60 % de exigencia da un 4,0 al 60 % del puntaje, y de ahí la nota sube hasta el 7,0. Esta calculadora pasa tu puntaje a nota con la exigencia que uses y muestra la escala completa para copiarla. También junta las notas de un ramo con sus ponderaciones y dice cuánto necesitas sacar en lo que falta.",
        steps: [
            { title: "Escribe el puntaje de la prueba", body: "El máximo y el que sacaste. También puedes mover la barra y ver cómo cambia la nota." },
            { title: "Elige la exigencia", body: "60 % es lo más usado. Si tu profesora usa 50, 70 u otra, escríbela. En «Cambiar la escala» puedes poner otra nota mínima, máxima o de aprobación." },
            { title: "Usa la escala completa", body: "Cópiala o bájala para Excel: sirve para corregir un curso entero sin sacar la cuenta de cada prueba." },
            { title: "Calcula tu ramo", body: "En «Promedio del ramo» anota cada evaluación con lo que vale y deja sin nota lo que falta. Sale la nota que necesitas para el 4,0 y para otras metas." },
        ],
        useCases: [
            { title: "Antes del examen", body: "Saber si te sirve un 3,5 o necesitas un 5,8, y si ya tienes asegurado el ramo." },
            { title: "Corregir pruebas", body: "Una tabla con la nota de cada puntaje, con medios puntos si los usas, lista para imprimir o pegar en una planilla." },
            { title: "Revisar una nota", body: "Comprobar que el puntaje y la exigencia de la pauta dan la nota que te pusieron." },
        ],
        faq: [
            { question: "¿Cuál es la fórmula de la escala de notas?", answer: "Hasta el puntaje de exigencia: 1 + 3 × puntaje ÷ (exigencia × puntaje máximo). Desde ahí: 4 + 3 × (puntaje − exigencia × máximo) ÷ (máximo − exigencia × máximo). Con 30 puntos y 60 %, el 4,0 está en 18 puntos y 21 puntos dan un 4,8." },
            { question: "¿Qué nota es un 70 % con 60 % de exigencia?", answer: "Un 4,8, sin importar cuántos puntos tenga la prueba. Con 50 % de exigencia sería un 5,2 y con 70 %, un 4,0." },
            { question: "¿El 60 % de exigencia es obligatorio?", answer: "La ficha del Ministerio de Educación sobre el Decreto 67 fija la escala de 1,0 a 7,0, con hasta un decimal, y el 4,0 para aprobar, pero no menciona un porcentaje. Mira el reglamento de evaluación de tu colegio, instituto o universidad." },
            { question: "¿Un 3,95 es un 4,0?", answer: "Depende del reglamento. Lo habitual es aproximar, y un 3,95 queda en 4,0. Si tu institución corta el segundo decimal, cámbialo abajo y la calculadora lo aplica en todo." },
            { question: "¿Cómo calculo mi promedio con ponderaciones?", answer: "Multiplica cada nota por lo que vale, suma y divide por 100. Un 5,2 que vale 40 % y un 3,8 que vale 60 % dan 4,36: un 4,4." },
            { question: "¿Con qué promedio se pasa de curso en el colegio?", answer: "Según el Decreto 67, con todo aprobado; con una asignatura reprobada y promedio final de 4,5 o más, o con dos y promedio de 5,0 o más, contando las reprobadas. También se pide 85 % de asistencia, aunque la dirección puede autorizar menos." },
        ],
    },

    "censurar-imagen": {
        intro:
            "Antes de mandar una captura de una transferencia, publicar una foto con gente o vender un auto por internet, conviene tapar lo que no quieres mostrar. Esta herramienta busca caras, RUT, teléfonos, correos, direcciones, tarjetas y patentes, los cubre y te deja revisar. La foto no sale de tu equipo y la copia se guarda sin ubicación ni datos de la cámara.",
        steps: [
            { title: "Elige la foto o pega la captura", body: "JPG, PNG, WebP o HEIC de iPhone. También puedes probar con la credencial de ejemplo." },
            { title: "Busca caras y datos", body: "Las caras quedan pixeladas y los datos en negro. La primera vez se bajan los lectores, unos 20 MB, que quedan guardados." },
            { title: "Revisa y completa", body: "Arrastra para tapar algo más, toca una palabra o escribe un nombre para taparlo donde aparezca. Los nombres y la letra a mano no se reconocen solos." },
            { title: "Descarga la copia", body: "Sale en el mismo formato y tamaño. Tu foto original no cambia." },
        ],
        useCases: [
            { title: "Compartir un comprobante", body: "Mostrar que pagaste sin mostrar el RUT, la cuenta ni el correo de nadie." },
            { title: "Publicar fotos con niños", body: "Pixelar las caras de quienes no dieron permiso antes de subir la foto del curso o del club." },
            { title: "Vender un auto o arrendar", body: "Tapar la patente, la dirección o un documento que quedó a la vista." },
        ],
        faq: [
            { question: "¿Se puede recuperar lo que tapé?", answer: "Lo cubierto con negro no: esos píxeles se reemplazan en la copia y no hay capas debajo. Lo pixelado o difuminado deja una pista de los colores, por eso para texto conviene usar siempre negro." },
            { question: "¿Es seguro pixelar un texto?", answer: "No. Hay programas públicos que prueban letras hasta calzar con los cuadros, y así han recuperado textos que parecían ilegibles. Aquí los bloques son grandes y llevan un cambio al azar, pero el negro es lo único que no deja nada." },
            { question: "¿La foto se sube a algún servidor?", answer: "No. Los lectores de caras y de texto bajan a tu navegador y trabajan ahí. Puedes comprobarlo en la pestaña Red de las herramientas de tu navegador: no sale ninguna imagen." },
            { question: "¿Encuentra todo?", answer: "No siempre. Las caras de perfil, muy chicas o tapadas se le pueden pasar, y no sabe qué palabras son nombres. Úsalo para avanzar rápido y revisa la foto antes de mandarla." },
            { question: "¿Reconoce de quién es una cara?", answer: "No. Solo encuentra dónde hay una cara para taparla. No la compara con nadie ni guarda nada." },
            { question: "¿La copia lleva mi ubicación?", answer: "No. Se arma de nuevo desde los píxeles, así que no trae la ubicación, la fecha ni el modelo del teléfono." },
        ],
    },

    "dividir-gastos": {
        intro:
            "Después de un viaje o un asado, cada persona pagó algo distinto y nadie sabe cuánto debe. Aquí anotas quién puso qué y entre quiénes se divide, y sale una lista corta de transferencias para que todos queden a mano. No pide registro ni que el grupo instale una app: la cuenta viaja dentro de un enlace que cualquiera abre y corrige.",
        steps: [
            { title: "Escribe quiénes son", body: "Una persona por línea. Si alguien paga por su pareja o su familia, elige por cuántas cuenta." },
            { title: "Anota los gastos", body: "Qué fue, cuánto costó y quién lo pagó. Si algo no era para todos, abre «Se divide entre todos» y deja solo a quienes participaron." },
            { title: "Mira quién le paga a quién", body: "Son las menos transferencias posibles. Debajo ves cuánto puso cada persona y cuánto le tocaba." },
            { title: "Mándalo al grupo", body: "Copia el resumen para el chat o comparte el enlace con la cuenta completa." },
        ],
        useCases: [
            { title: "Un viaje entre amigos", body: "Cabaña, bencina, supermercado y entradas pagados por personas distintas, en días distintos." },
            { title: "La cuenta del restaurante", body: "Cada plato con quien lo pidió, y el 10 % de propina con un botón." },
            { title: "Los gastos de la casa", body: "Arriendo, luz e internet entre quienes viven juntos. La cuenta queda guardada en tu equipo." },
        ],
        faq: [
            { question: "¿Cómo sé quién le paga a quién?", answer: "Se resta lo que le tocaba a cada persona de lo que puso. Quien puso de menos le paga a quien puso de más, y se busca la combinación con menos transferencias." },
            { question: "¿Mis amigos tienen que registrarse?", answer: "No. Les mandas un enlace, lo abren en el teléfono y ven la misma cuenta." },
            { question: "¿Dónde queda guardada la cuenta?", answer: "En tu navegador y en el enlace que compartes. No llega a ningún servidor, y si borras los datos del navegador desaparece de tu equipo." },
            { question: "¿Qué pasa cuando no divide exacto?", answer: "Se reparte en pesos enteros y los que sobran van de a uno, partiendo por una persona distinta en cada gasto. Así la suma siempre cuadra." },
            { question: "¿Sirve si una pareja paga junta?", answer: "Sí. Agrégala como una sola persona y elige «Cuenta por 2»: le toca el doble y hace una sola transferencia." },
        ],
    },

    "repasar-apuntes": {
        intro:
            "Releer la materia da confianza, pero se olvida: en un experimento clásico, quienes trataron de recordar un texto retuvieron más a la semana que quienes lo releyeron, aunque ellos creían saberlo mejor. Esta herramienta tapa lo importante en tus propias frases y te las vuelve a mostrar cada vez más espaciadas.",
        steps: [
            { title: "Pon tus apuntes", body: "Pega el texto, abre el PDF o sácales una foto. Aparecen las definiciones, los nombres y los años con su hueco." },
            { title: "Elige qué te pregunta", body: "Quita las que no sirvan, tapa otra palabra o marca en tus apuntes lo que quieras que te pregunte." },
            { title: "Responde antes de mirar", body: "Di la respuesta en voz baja, compárala y cuenta cómo te fue. Cada botón dice cuándo vuelve esa tarjeta." },
            { title: "Vuelve cuando toque", body: "Unos minutos al día. Si pusiste el día de la prueba, nada queda para después de ella." },
        ],
        useCases: [
            { title: "Una prueba con mucha materia", body: "Definiciones de biología, artículos de derecho, fechas de historia: lo que hay que saber de memoria." },
            { title: "Un ramo largo", body: "Un mazo por unidad durante el semestre, en vez de todo la noche anterior." },
            { title: "Pasarte a Anki", body: "Lleva el mazo en un archivo que Anki abre con los huecos ya hechos." },
        ],
        faq: [
            { question: "¿Las preguntas las inventa una IA?", answer: "No. Son frases tuyas, tal como están en los apuntes, con una parte tapada. Así no puede aparecer un dato que no estaba." },
            { question: "¿Cómo sabe cuándo volver a preguntarme?", answer: "Usa FSRS, un calendario abierto que se ajusta con millones de repasos de personas que estudian con Anki. Si te acordaste, la tarjeta vuelve más tarde; si no, vuelve en minutos." },
            { question: "¿Todas las preguntas que propone sirven?", answer: "No. En 30 artículos que no conocía propuso 152 preguntas y sirvieron 116, tres de cada cuatro. Las demás tenían más de una respuesta posible o tapaban algo sin importancia. Por eso las ves todas antes de guardar: quita las malas y agrega las tuyas marcando el texto." },
            { question: "¿Dónde quedan mis mazos?", answer: "Solo en este navegador. No hay cuenta ni se sube nada, así que si borras los datos del sitio se pierden. Guarda una copia en un archivo de vez en cuando, y con ella los abres en otro equipo." },
            { question: "¿Sirve si la prueba es pasado mañana?", answer: "Ayuda a encontrar lo que no sabes, pero lo que más rinde es repartir el repaso en varios días." },
            { question: "¿Cuánto estudio por día?", answer: "Cada mazo suma hasta 20 tarjetas nuevas al día, más las que toca repasar. Con más que eso, los repasos se acumulan." },
        ],
    },
    "entender-carta": {
        intro:
            "Una carta oficial esconde lo importante entre párrafos largos: hasta qué día puedes responder, cuánto te cobran y qué pasa si no haces nada. Esta herramienta lo busca, calcula la fecha con los feriados de Chile y te muestra la frase de la carta donde lo dice.",
        steps: [
            { title: "Pon la carta", body: "Sácale una foto, abre el PDF o pega el texto. Si viene de una foto, revisa los números antes de seguir." },
            { title: "Di cómo y cuándo te llegó", body: "Una carta certificada no corre desde que la abres: la ley fija el día, y depende de quién la manda." },
            { title: "Revisa la frase marcada", body: "Cada fecha y cada monto trae al lado la frase de donde salió. Si no calza, manda la carta." },
        ],
        useCases: [
            { title: "Una multa o un cobro", body: "De la municipalidad, Tesorería o Impuestos Internos: hasta cuándo puedes pagar, reclamar o pedir un convenio." },
            { title: "Una resolución que te rechazó algo", body: "Un beneficio, una licencia o un permiso: cuántos días tienes para pedir que lo revisen." },
            { title: "Ayudar a otra persona", body: "Copia el resumen y mándaselo a quien recibió la carta y no la entiende." },
        ],
        faq: [
            { question: "¿Desde cuándo corre el plazo de una carta certificada?", answer: "Si la manda un servicio del Estado o una municipalidad, se da por avisada el tercer día hábil desde que llegó a tu oficina de correos (Ley 19.880, artículo 46). Impuestos Internos cuenta tres días desde que la envió; la Inspección del Trabajo, seis días hábiles, y un juzgado de policía local, cinco días." },
            { question: "¿El sábado cuenta como día hábil?", answer: "Depende de ante quién sea el plazo. Para responderle a un servicio del Estado, no. Para ir a un tribunal, sí: ahí solo se saltan los domingos y feriados." },
            { question: "¿Qué significa «bajo apercibimiento»?", answer: "Es una advertencia: si no haces lo que se pide dentro del plazo, pasa lo que la carta dice a continuación." },
            { question: "¿Qué hago si la carta no dice si los días son hábiles o corridos?", answer: "Guíate por la fecha que vence antes. La herramienta muestra las dos y deja arriba la más próxima." },
            { question: "¿Mi carta se sube a alguna parte?", answer: "No. La foto se lee y el texto se revisa en tu propio equipo, con reglas escritas y sin inteligencia artificial de por medio." },
            { question: "¿Se puede equivocar?", answer: "Sí. En 40 cartas, avisos y guías reales que no conocía encontró 38 de los 40 plazos de quien los recibe. Por eso muestra siempre la frase original. No reemplaza a un abogado: si hay una demanda o mucho dinero en juego, pide ayuda. Si no puedes pagar uno, pregunta en ChileAtiende por la asistencia legal gratuita." },
        ],
    },

    "dias-habiles": {
        intro:
            "Un plazo de «diez días hábiles» no son dos semanas si hay un feriado entre medio, y en Chile varios se mueven de fecha según el año. Esta calculadora suma o cuenta los días con los feriados nacionales ya descontados y con el sábado hábil o no, que es donde más se equivocan los plazos.",
        steps: [
            { title: "Elige qué quieres saber", body: "«Qué fecha es» suma días hábiles a una fecha; «Cuántos días hay» cuenta los que existen entre dos." },
            { title: "Pon la fecha de partida", body: "Ese día no cuenta: el primero es el día hábil siguiente, como en los plazos legales." },
            { title: "Revisa si el sábado cuenta", body: "Viene de lunes a viernes, como los trámites con el Estado y las vacaciones. Cámbialo si tu plazo es de un tribunal civil o si tu contrato lo dice." },
        ],
        useCases: [
            { title: "Saber cuándo vence un plazo", body: "La respuesta de un trámite, una apelación, el pago de un finiquito o la entrega de un documento." },
            { title: "Contar hacia atrás", body: "Saber hasta qué día puedes avisar si algo se pide con cierta cantidad de días hábiles de anticipación." },
            { title: "Revisar tus vacaciones", body: "Comprobar cuántos días hábiles te descontaron entre dos fechas." },
        ],
        faq: [
            { question: "¿El sábado es día hábil?", answer: "Depende del plazo. En los trámites con el Estado (Ley 19.880) y en las vacaciones (artículo 69 del Código del Trabajo) no lo es. En los plazos de los tribunales civiles sí: ahí solo se saltan los domingos y feriados." },
            { question: "¿Desde qué día se cuenta un plazo en días hábiles?", answer: "Desde el día hábil siguiente al aviso o notificación: el día en que te enteras no cuenta. Si te notifican un viernes y tienes cinco días hábiles, el primero es el lunes y el plazo vence el viernes siguiente, si no hay feriados." },
            { question: "¿Cuántos días hábiles tiene 2027 en Chile?", answer: "251 de lunes a viernes: 20 en enero, 20 en febrero, 22 en marzo, 22 en abril, 20 en mayo, 20 en junio, 21 en julio, 22 en agosto, 21 en septiembre, 20 en octubre, 21 en noviembre y 22 en diciembre." },
            { question: "¿Cuánto son 10 días hábiles?", answer: "Dos semanas exactas si no hay feriados de lunes a viernes entre medio. Cada feriado que caiga en día de semana corre el vencimiento un día hábil más." },
        ],
    },

    feriados: {
        intro:
            "Chile tiene 17 feriados en 2027 y nueve hacen fin de semana largo. Aquí están todos, con cuánto falta para el próximo, y un planificador que prueba todas las combinaciones del año para decirte qué días pedir y descansar más seguidos: con cuatro días bien elegidos en junio salen diez.",
        steps: [
            { title: "Elige el año y cuántos días pides", body: "Puedes usar los 15 días hábiles de la ley o solo los que te queden." },
            { title: "Repártelos", body: "En una, dos, tres o cuatro partes, y en los meses que te sirvan. Si vives en Arica o en Chillán, agrega el feriado de tu región." },
            { title: "Mira las fechas que más rinden", body: "Cada parte dice desde cuándo descansas, hasta cuándo y qué días tienes que pedir. En el calendario se ven junto a los feriados." },
            { title: "Pídelas", body: "Copia la solicitud para tu jefatura y agrega las vacaciones y los feriados a Google Calendar, Apple o Outlook." },
        ],
        useCases: [
            { title: "Pedir vacaciones", body: "Encontrar las fechas en que los feriados trabajan a tu favor, antes de que las pida otra persona del equipo." },
            { title: "Organizar el año", body: "Ver de una mirada los fines de semana largos para un viaje, un turno o una entrega." },
            { title: "Saber si el comercio cierra", body: "Los feriados irrenunciables están marcados en la tabla." },
        ],
        faq: [
            { question: "¿Cuáles son los feriados de 2027 en Chile?", answer: "Son 17: 1 de enero (Año Nuevo), 26 y 27 de marzo (Viernes y Sábado Santo), 1 de mayo (Día del Trabajo), 21 de mayo (Glorias Navales), 21 de junio (Pueblos Indígenas), 28 de junio (San Pedro y San Pablo), 16 de julio (Virgen del Carmen), 15 de agosto (Asunción de la Virgen), 17, 18 y 19 de septiembre (Fiestas Patrias), 11 de octubre (Encuentro de Dos Mundos), 31 de octubre (Iglesias Evangélicas), 1 de noviembre (Todos los Santos), 8 de diciembre (Inmaculada Concepción) y 25 de diciembre (Navidad)." },
            { question: "¿Cuáles son los fines de semana largos de 2027?", answer: "Son nueve, todos de tres días: 1 al 3 de enero, 26 al 28 de marzo, 21 al 23 de mayo, 19 al 21 de junio, 26 al 28 de junio, 16 al 18 de julio, 17 al 19 de septiembre, 9 al 11 de octubre y 30 de octubre al 1 de noviembre." },
            { question: "¿Qué días conviene pedir de vacaciones en 2027?", answer: "Los que más rinden son cuatro: del 22 al 25 de junio, que quedan entre dos feriados y dan diez días seguidos, del 19 al 28. Para Fiestas Patrias, del 13 al 16 de septiembre dan nueve. Y con solo dos, el 9 y el 10 de diciembre, son cinco." },
            { question: "¿Se pueden dividir las vacaciones?", answer: "En parte. La ley pide que diez días hábiles sean seguidos; los que pasen de diez se pueden repartir si lo acuerdas con la empresa (artículo 70 del Código del Trabajo). El sábado nunca se descuenta." },
            { question: "¿Cuáles son los feriados irrenunciables?", answer: "1 de enero, 1 de mayo, 18 y 19 de septiembre y 25 de diciembre. Esos días el comercio cierra, con excepciones como farmacias de turno, restaurantes y bencineras." },
            { question: "¿Qué feriados cambian de fecha?", answer: "San Pedro y San Pablo y el Encuentro de Dos Mundos pasan a lunes si caen entre martes y viernes, y el Día de las Iglesias Evangélicas pasa a viernes si cae martes o miércoles. Semana Santa cambia todos los años y el Día de los Pueblos Indígenas sigue al solsticio de invierno." },
        ],
    },

    "reajuste-ipc": {
        intro:
            "Muchos contratos de arriendo y pensiones se reajustan «según el IPC», pero sumar las variaciones de cada mes no da el resultado correcto. Esta calculadora usa el índice oficial del INE entre los dos meses que elijas, entrega el monto nuevo al peso y arma el aviso para mandarlo.",
        steps: [
            { title: "Escribe el monto actual", body: "El arriendo, la pensión o cualquier monto en pesos que se reajuste por IPC." },
            { title: "Elige los dos meses", body: "Desde el IPC que se usó en el último reajuste, hasta el último publicado. Los botones de 6 y 12 meses cubren lo más común." },
            { title: "Copia el aviso", body: "Trae los meses, el porcentaje y los dos valores, para que la otra persona pueda comprobarlo." },
        ],
        useCases: [
            { title: "Reajustar un arriendo", body: "Aplicar el reajuste semestral o anual del contrato, o revisar el que te cobraron." },
            { title: "Actualizar una pensión de alimentos", body: "Cuando la resolución o el acuerdo la fija en pesos con reajuste por IPC." },
            { title: "Traer un valor a pesos de hoy", body: "Saber cuánto equivale hoy un presupuesto o un sueldo de hace un año." },
        ],
        faq: [
            { question: "¿Cada cuánto se puede reajustar un arriendo?", answer: "Lo que diga el contrato: la ley de arriendos (Ley 18.101) no fija ni el plazo ni la fórmula. Lo común es cada 6 o 12 meses, según el IPC. Si el contrato no menciona un reajuste, quien arrienda no puede aplicarlo por su cuenta." },
            { question: "¿Cómo se calcula el reajuste por IPC?", answer: "Se divide el índice del mes de llegada por el del mes de partida y se resta 1. Por ejemplo, entre diciembre de 2024 y diciembre de 2025 la variación oficial fue de 3,5 %: un arriendo de $450.000 pasa a $465.750." },
            { question: "¿Por qué no sirve sumar el IPC de cada mes?", answer: "Porque cada mes sube sobre el anterior. En un año la diferencia es de décimas, pero alcanza para que las cuentas no calcen. El índice ya trae ese efecto incluido." },
            { question: "¿Cuándo sale el IPC de cada mes?", answer: "El INE lo publica cerca del día 8 del mes siguiente. Por eso en diciembre el último disponible es el de noviembre." },
            { question: "¿Y si mi arriendo está en UF?", answer: "No necesitas esta calculadora: la UF ya sube con el IPC todos los días. Usa el conversor de UF para saber cuánto pagas en pesos." },
        ],
    },

    impuestos: {
        intro:
            "Calcular IVA a mano se equivoca en la dirección: sumar el 19% a un precio y luego restarle el 19% al resultado no devuelve el precio original. Esta calculadora resuelve los dos sentidos por separado — añadir impuesto a un valor neto y extraerlo de un valor bruto — con la tasa que configures, para que la cifra que entregues al cliente cuadre con la que declares.",
        steps: [
            {
                title: "Elige el sentido",
                body: "Agregar IVA parte de un valor neto y calcula el total. Quitar IVA parte del total que ya cobraste y separa cuánto de eso es impuesto.",
            },
            {
                title: "Ajusta la tasa",
                body: "Viene con 19%, la tasa general en Chile. Cámbiala si trabajas con otro país o con un régimen especial: el cálculo es el mismo, solo cambia el porcentaje.",
            },
            {
                title: "Copia el desglose",
                body: "Verás neto, impuesto y total por separado. Ese desglose es el que va en la factura, no solo la cifra final. En pesos se redondea al peso, como en la boleta: neto + IVA da siempre el total.",
            },
        ],
        useCases: [
            {
                title: "Cotizar servicios",
                body: "Definir el neto que quieres ganar y ver el total que cobrarás, para que el precio anunciado no cambie de golpe al momento de facturar.",
            },
            {
                title: "Revisar boletas recibidas",
                body: "Separar cuánto del total pagado fue impuesto, que es lo que necesitas para declarar y lo que casi nunca viene desglosado en un recibo de compra.",
            },
            {
                title: "Fijar precios de venta",
                body: "Trabajar hacia atrás desde un precio de venta redondo hasta el neto real, para saber cuál es tu margen efectivo después del impuesto.",
            },
        ],
        faq: [
            {
                question: "¿Cómo se quita el IVA de un precio con impuesto incluido?",
                answer: "Se divide entre 1,19 cuando la tasa es del 19%, no se resta el 19%. Restarlo da un resultado menor al correcto, porque el porcentaje se calculó sobre el neto y no sobre el total. Es el error de cálculo más común con impuestos.",
            },
            {
                question: "¿Cuál es la tasa de IVA en Chile?",
                answer: "El 19% general, vigente desde 2003 y aplicable a la mayoría de bienes y servicios. Existen exenciones específicas, por ejemplo ciertos servicios educacionales y de salud. La calculadora permite cambiar la tasa para trabajar con otros países o regímenes.",
            },
            {
                question: "¿Por qué al sumar y luego restar el porcentaje no vuelvo al precio inicial?",
                answer: "Porque los dos porcentajes se calculan sobre bases distintas. El 19% que sumas se calcula sobre el neto; el 19% que restas se calcularía sobre el total, que es mayor. Por eso la operación inversa es una división, no una resta.",
            },
            {
                question: "¿Los cálculos se envían a algún servidor?",
                answer: "No. Toda la aritmética ocurre en tu navegador y ninguna cifra sale de tu equipo. Puedes usarla con montos reales de tu negocio sin que queden registrados en ningún lado, ni siquiera de forma temporal.",
            },
        ],
    },

    subredes: {
        intro:
            "Dividir una red en subredes es aritmética binaria disfrazada de decimal, y ahí es donde se cometen los errores. Esta calculadora toma una dirección IPv4 con su prefijo y devuelve máscara, wildcard, red, broadcast, rango utilizable y cuántos hosts caben, con la vista binaria que muestra por qué el corte cae donde cae. En IPv6 da el rango del prefijo. Para IPv4 también planifica VLSM: indicas cuántos hosts necesita cada subred y reparte el bloque.",
        steps: [
            {
                title: "Introduce la dirección con prefijo",
                body: "En notación CIDR, por ejemplo 192.168.1.0/24, o con su máscara (192.168.1.0 255.255.255.0); si pegas una dirección con dos puntos, cambia sola a IPv6. El número tras la barra indica cuántos bits pertenecen a la red y cuántos quedan para los hosts.",
            },
            {
                title: "Lee el rango utilizable",
                body: "No es el rango completo: la primera dirección identifica la red y la última es el broadcast. Ninguna de las dos se puede asignar a un equipo en IPv4. Un /31 se trata como enlace punto a punto (RFC 3021), sin broadcast.",
            },
            {
                title: "Revisa la vista binaria",
                body: "Es donde se ve el corte real. Un /26 parece arbitrario en decimal, pero en binario queda claro que parte el último octeto en cuatro bloques de 64.",
            },
            {
                title: "Divídela o repártela",
                body: "«Dividirla» la corta en partes iguales y las lista. «Repartir por equipos» usa VLSM: escribe la red base y una fila por subred con los hosts que necesita. Verás cada red, su rango y el espacio que queda libre. Copia la tabla o descárgala en CSV.",
            },
        ],
        useCases: [
            {
                title: "Segmentar una red de oficina",
                body: "Separar servidores, equipos de trabajo e invitados en subredes del tamaño justo con VLSM, para que un dispositivo comprometido en la red de visitas no vea la red interna.",
            },
            {
                title: "Planificar direccionamiento en la nube",
                body: "Las VPC exigen definir el bloque CIDR por adelantado, y ampliarlo después suele ser imposible. Calcular bien el tamaño evita quedarse sin direcciones a mitad de proyecto.",
            },
            {
                title: "Estudiar para certificaciones",
                body: "La vista binaria convierte el subneteo de una regla memorizada en algo que se entiende, que es la diferencia entre aprobar y aprobar sabiendo por qué.",
            },
        ],
        faq: [
            {
                question: "¿Cuántos hosts caben en una red /24?",
                answer: "254 hosts utilizables. Un /24 deja 8 bits para hosts, lo que da 256 direcciones, pero la primera identifica la red y la última es el broadcast, así que ninguna de esas dos se asigna a un equipo.",
            },
            {
                question: "¿Qué significa el número después de la barra en CIDR?",
                answer: "Cuántos bits, desde la izquierda, pertenecen a la porción de red. En un /24 los primeros 24 bits identifican la red y los 8 restantes los hosts. Cuanto mayor el número, más pequeña la subred y menos direcciones disponibles.",
            },
            {
                question: "¿Por qué IPv6 no tiene dirección de broadcast?",
                answer: "IPv6 eliminó el broadcast y lo reemplazó por multicast, que envía solo a los equipos suscritos en lugar de a todos. Por eso en IPv6 sí se puede usar la última dirección del rango, a diferencia de IPv4.",
            },
            {
                question: "¿Qué rangos de IP son privados?",
                answer: "En IPv4: 10.0.0.0/8, 172.16.0.0/12 y 192.168.0.0/16. No se enrutan por internet, así que se pueden reutilizar dentro de cualquier red local. En IPv6 el rango equivalente para direcciones únicas locales es fc00::/7.",
            },
            {
                question: "¿Qué es VLSM y cómo lo calcula esta herramienta?",
                answer: "VLSM es usar máscaras de distinto largo dentro de una misma red, para que cada subred tenga el tamaño que necesita. Aquí se asignan de la más grande a la más chica, cada una alineada a su tamaño, reservando red y broadcast: un enlace de 2 hosts queda en /30. Solo funciona con IPv4 y hasta 100 subredes por plan.",
            },
        ],
    },

    binario: {
        intro:
            "Todo texto es, por debajo, una secuencia de números, y cada número una secuencia de bits. Este traductor convierte texto a código binario y de vuelta, byte a byte en UTF-8. Sirve para entender qué está pasando bajo la superficie, para resolver ejercicios y para descifrar esas cadenas de ceros y unos que aparecen en juegos y acertijos.",
        steps: [
            {
                title: "Elige la dirección",
                body: "De texto a binario, o de binario a texto. La herramienta acepta los bloques separados por espacios, que es como se suelen escribir.",
            },
            {
                title: "Escribe o pega",
                body: "La conversión es inmediata. Cada byte se escribe con 8 bits: una letra sin tilde ocupa un byte; una ñ, dos; un emoji, cuatro.",
            },
            {
                title: "Copia el resultado",
                body: "Si conviertes de binario a texto, la herramienta avisa si sobran bits al final o si un grupo pasa de 8.",
            },
        ],
        useCases: [
            {
                title: "Aprender cómo funciona la codificación",
                body: "Ver que la letra A es 01000001 hace concreto algo que en abstracto cuesta: que los caracteres son números y los números son bits.",
            },
            {
                title: "Resolver acertijos y CTF",
                body: "Las cadenas binarias aparecen constantemente en retos de seguridad y juegos de ingenio. Traducirlas rápido ahorra el paso manual de convertir a mano.",
            },
            {
                title: "Verificar ejercicios de clase",
                body: "Comprobar una conversión hecha a mano antes de entregarla, que es más útil que descubrir el error cuando ya está corregido.",
            },
        ],
        faq: [
            {
                question: "¿Por qué cada carácter ocupa 8 bits?",
                answer: "Porque un byte son 8 bits, que dan 256 combinaciones. ASCII define 128 caracteres (7 bits), así que una letra sin tilde cabe en un byte; en UTF-8, los caracteres con acento y los emoji necesitan de dos a cuatro bytes, y su binario es más largo.",
            },
            {
                question: "¿Cómo se convierte una letra a binario?",
                answer: "Se busca su código numérico y se pasa ese número a base 2. La letra A tiene código 65, que en binario es 01000001. La herramienta hace ambos pasos, pero conocerlos ayuda a detectar cuándo un resultado no cuadra.",
            },
            {
                question: "¿Es lo mismo binario que código máquina?",
                answer: "No exactamente. Todo el código máquina es binario, pero no todo binario es código máquina: aquí se representan caracteres de texto, no instrucciones de procesador. Un mismo patrón de bits significa cosas distintas según cómo se interprete.",
            },
            {
                question: "¿Qué pasa con los acentos y las eñes?",
                answer: "Ocupan más de 8 bits porque UTF-8 los codifica con dos bytes. Al convertirlos verás bloques adicionales. Si esperabas un bloque por carácter y aparecen dos, es exactamente eso y no un error de la conversión.",
            },
        ],
    },

    unidades: {
        intro:
            "Un conversor de unidades sirve de poco si solo entrega un número. Este convierte entre 95 unidades de 12 magnitudes, de la longitud y la masa a la presión, la energía y el consumo de combustible. Junto al resultado muestra de dónde sale la equivalencia: el factor en ambos sentidos, o la fórmula cuando la escala no es proporcional. Además arma una tabla con el valor en todas las unidades de esa magnitud, lista para copiar.",
        steps: [
            {
                title: "Elige la magnitud",
                body: "Longitud, masa, temperatura, área, volumen, velocidad, tiempo, datos, presión, energía, potencia o consumo. Cada una agrupa solo unidades compatibles, para que no puedas convertir kilos a kilómetros.",
            },
            {
                title: "Escribe el valor",
                body: "Acepta 1.234,5 o 1234.5, negativos y notación científica como 1,5e6. El resultado se actualiza mientras escribes.",
            },
            {
                title: "Lee cómo se calcula",
                body: "Debajo del resultado aparece el factor en ambos sentidos, o la fórmula si no basta con multiplicar, como en temperatura o en L/100 km. Muchas unidades traen además una nota con su definición.",
            },
            {
                title: "Copia la tabla o comparte el enlace",
                body: "La tabla muestra el valor en todas las unidades de la magnitud, con hasta 12 cifras significativas. La dirección de la página guarda la conversión, así que puedes compartirla tal cual.",
            },
        ],
        useCases: [
            {
                title: "Trabajar con documentación en otras unidades",
                body: "Especificaciones en pulgadas, presiones en psi, potencias en HP o CV, consumos en millas por galón. Convertir sin salir a buscar la tabla cada vez.",
            },
            {
                title: "Cocinar con recetas extranjeras",
                body: "Tazas y cucharadas a mililitros, onzas a gramos y Fahrenheit a Celsius. Para pasar una taza de harina a gramos hace falta la densidad del ingrediente: eso no lo resuelve un conversor de volumen.",
            },
            {
                title: "Estudiar física o astronomía",
                body: "Unidades astronómicas, años luz y pársecs, o electronvoltios y joules, con la definición de cada unidad junto al resultado.",
            },
        ],
        faq: [
            {
                question: "¿Cuántos metros tiene una milla náutica?",
                answer: "Exactamente 1.852 metros. No es una cifra arbitraria: equivale a cerca de un minuto de arco de latitud sobre la superficie terrestre, que es precisamente por qué se adoptó para navegación marítima y aérea.",
            },
            {
                question: "¿Qué distancia recorre la luz en un año?",
                answer: "Unos 9,46 billones de kilómetros, es decir 9,46 seguido de doce ceros. Un año luz mide distancia, no tiempo, aunque el nombre confunda: es lo que recorre la luz en un año a 299.792 kilómetros por segundo.",
            },
            {
                question: "¿Por qué una pulgada mide 2,54 centímetros exactos?",
                answer: "Porque en 1959 un acuerdo internacional fijó esa equivalencia por definición, no por medición. Antes cada país usaba pulgadas ligeramente distintas, lo que causaba problemas reales en manufactura e ingeniería entre fabricantes.",
            },
            {
                question: "¿La conversión ocurre en mi navegador?",
                answer: "Sí. Los factores de conversión están en el propio código de la página y el cálculo no consulta ningún servicio externo. La herramienta sigue funcionando sin conexión una vez que la página cargó.",
            },
            {
                question: "¿Cuál es la diferencia entre GB y GiB?",
                answer: "Un GB son 1.000.000.000 bytes; un GiB, 1.073.741.824, que es 1.024³. Los discos y las conexiones cuentan en GB; Windows cuenta en GiB pero los llama «GB». Por eso un disco de 1 TB aparece como unos 931 GB.",
            },
        ],
    },

    "amigo-secreto": {
        intro:
            "El amigo secreto de siempre, sin papelitos y sin que alguien tenga que hacer de notario. Escribes los nombres, el servidor sortea y cada persona recibe un enlace propio para mandar por WhatsApp. Al abrirlo ve a quién le regala y deja una lista de deseos para quien le tocó. También puede chatear con esa persona sin decirle quién es. Quien organiza reparte los enlaces, pero no ve el sorteo. Sirve para familias, cursos y oficinas de 3 a 40 personas, y todo se borra solo un mes después del intercambio.",
        steps: [
            {
                title: "Arma el grupo",
                body: "Ponle nombre, elige la fecha del intercambio y, si quieres, un monto sugerido. Escribe a las personas, una por línea. Si hay parejas que no deben tocarse, agrégalas en «Personas que no se pueden tocar».",
            },
            {
                title: "Sortea",
                body: "El sorteo corre en el servidor: nadie se regala a sí mismo y se respetan las parejas que marcaste. Si con esas parejas no hay sorteo posible, te dice qué nombre quedó sin destino.",
            },
            {
                title: "Reparte los enlaces",
                body: "Sale un enlace por persona, con un botón para mandarlo por WhatsApp y otro para copiarlo. Guarda también tu enlace de organizador: con él vuelves a esta lista y ves quién ya abrió el suyo.",
            },
            {
                title: "Cada quien abre el suyo",
                body: "Al entrar, cada persona ve a quién le regala y lo que esa persona pidió, y escribe sus propios deseos. No hay cuentas ni contraseñas: el enlace es la entrada.",
            },
            {
                title: "Pregunta sin que te descubran",
                body: "Debajo de los deseos hay un chat con dos conversaciones: una con quien le regalas y otra con quien te regala a ti. Sirve para salir de dudas, como la talla o el color. A la persona que recibe le aparece un animalito en vez del nombre de quien escribe.",
            },
        ],
        useCases: [
            {
                title: "Navidad en familia",
                body: "Con primos en otras ciudades no hay cómo sacar papelitos de una bolsa. Cada uno recibe su enlace en el grupo de la familia o por interno, y nadie tiene que saber el sorteo para organizarlo.",
            },
            {
                title: "La oficina o el curso",
                body: "Un monto sugerido para que nadie se pase ni se quede corto, y la lista de deseos para no terminar regalando otra taza.",
            },
            {
                title: "Parejas y hermanos",
                body: "Si en el grupo hay parejas que igual se hacen regalo, márcalas como personas que no se pueden tocar y el sorteo las separa.",
            },
        ],
        faq: [
            {
                question: "¿Quien organiza puede ver a quién le tocó cada uno?",
                answer: "No tiene una pantalla que lo muestre: su enlace sirve para ver la lista de personas, quién ya abrió su enlace, reenviar los enlaces y borrar el grupo. Eso sí, quien organiza tiene los enlaces de todos, y abrir uno muestra lo que ve esa persona. Por eso cada participante ve un aviso si su enlace se abrió también desde otro navegador, con el día y la hora, aunque lo haya abierto primero.",
            },
            {
                question: "¿Qué pasa si alguien pierde su enlace?",
                answer: "Quien organiza entra con su enlace de organizador y se lo manda de nuevo: es el mismo enlace de antes. Si se pierde el enlace de organizador, los participantes siguen entrando con el suyo, pero ya no se puede volver a ver la lista completa ni borrar el grupo antes de tiempo.",
            },
            {
                question: "¿Con el chat se puede saber quién me regala?",
                answer: "La página no lo dice: ni el nombre ni la cara que esa persona usa en la lista del grupo llegan a tu navegador. Lo que sí puede delatar a alguien es cómo escribe o lo que cuenta. Si no quieres seguir conversando, puedes silenciar esa conversación; tú decides cuándo reactivarla.",
            },
            {
                question: "¿Hay que crear una cuenta?",
                answer: "No. El enlace personal es la entrada. Se puede abrir en más de un equipo, y el navegador recuerda la sesión para no tener que buscar el enlace cada vez.",
            },
            {
                question: "¿Qué datos se guardan y por cuánto tiempo?",
                answer: "El nombre del grupo, la fecha, el monto, los nombres que escribiste, los deseos, los mensajes del chat y a quién le regala cada persona. No se piden correos ni teléfonos. De la clave de cada enlace se guarda solo una huella. Todo se borra solo 30 días después de la fecha del intercambio, y quien organiza puede borrarlo antes.",
            },
            {
                question: "¿El sorteo es justo?",
                answer: "Usa el generador criptográfico del servidor y mezcla a todos con la misma probabilidad; descarta las mezclas donde alguien se regala a sí mismo o a una persona excluida. Las pruebas del sitio hacen miles de sorteos de un grupo chico y revisan que cada resultado posible salga parejo.",
            },
        ],
    },

    aleatorio: {
        intro:
            "Elegir al azar delante de otras personas exige que el método sea visible, no solo justo. Esta herramienta sortea con una ruleta animada, saca uno o varios ganadores sin repetir y en orden, reparte una lista en grupos y saca números de un rango. El resultado sale del generador criptográfico del navegador, sin sesgo y no de un pseudoaleatorio predecible. La animación existe para que quien mira acepte el resultado.",
        steps: [
            {
                title: "Carga los participantes",
                body: "Un nombre por línea, o separados por comas o punto y coma. Puedes pegar una columna completa desde una planilla. Si un nombre se repite cuenta como dos entradas; una opción lo cuenta una sola vez.",
            },
            {
                title: "Elige el modo",
                body: "Ruleta para sacar ganadores: defines cuántos y salen en orden, sin que nadie salga dos veces. Grupos para repartir a todos, por cantidad de grupos o por personas en cada uno. Números para una rifa: sin lista, solo desde y hasta qué número.",
            },
            {
                title: "Gira y copia",
                body: "Con varios ganadores, la ruleta gira una vez por cada uno y el que sale queda apagado para el giro siguiente. «Terminar ya» muestra al resto sin esperar. Copia el resultado o descarga el acta, con la fecha, quienes participaban y quién salió. Si no quieres esperar, sortea sin animación; en pantalla completa se ve desde el fondo de una sala.",
            },
        ],
        useCases: [
            {
                title: "Sorteos en redes sociales",
                body: "Pegar la lista de participantes y girar en vivo. La animación hace la elección presenciable, que es lo que evita las acusaciones de arreglo.",
            },
            {
                title: "Formar equipos en clase",
                body: "Repartir un curso en grupos sin que se junten siempre los mismos, y sin que nadie pueda decir que el profesor eligió.",
            },
            {
                title: "Decidir turnos",
                body: "Quién presenta primero, segundo y tercero: con varios ganadores en orden, la ruleta gira una vez por turno, a la vista de todos.",
            },
        ],
        faq: [
            {
                question: "¿El sorteo es realmente aleatorio?",
                answer: "Usa la API criptográfica del navegador, que es la misma fuente de aleatoriedad empleada para generar claves, y elige sin sesgo: cada entrada tiene la misma probabilidad. No es un pseudoaleatorio sembrado con la hora, así que el resultado no se puede predecir ni reproducir conociendo el momento del sorteo.",
            },
            {
                question: "¿Se guardan los participantes o los resultados?",
                answer: "No. La lista y el historial de los últimos sorteos viven en la memoria de la pestaña y desaparecen al cerrarla. Los nombres no se envían a ningún servidor; solo se cuenta el uso de la herramienta, sin los nombres.",
            },
            {
                question: "¿Puedo repetir el sorteo si no me gusta el resultado?",
                answer: "Técnicamente sí, pero repetir hasta obtener el resultado deseado anula la aleatoriedad. Si el sorteo es público, conviene anunciar de antemano que vale el primer giro: es lo que hace que el resultado sea aceptado.",
            },
            {
                question: "¿Cuántos participantes admite?",
                answer: "Hasta 1.000 entradas de hasta 100 caracteres cada una. Con muchas, las porciones de la ruleta se vuelven finas y en ella los nombres se acortan, pero el sorteo sigue siendo correcto: el nombre completo aparece en la lista de ganadores.",
            },
            {
                question: "¿Cómo se arman los grupos?",
                answer: "Defines cuántos grupos quieres o cuántas personas va a tener cada uno. La lista se baraja y se reparte por turnos, así que los grupos quedan parejos: a lo más difieren en una persona. Necesitas al menos tantos participantes como grupos.",
            },
            {
                question: "¿Cómo demuestro que el sorteo fue justo?",
                answer: "Muestra la lista antes de girar, anuncia que vale el primer giro y descarga el acta al terminar: un archivo de texto con la fecha y la hora, la lista completa y los ganadores en orden, para publicarlo junto al resultado. El acta deja constancia; no reemplaza a un notario ni prueba por sí sola que no hubo otro giro antes.",
            },
        ],
    },

    "codigo-barras": {
        intro:
            "Un código de barras mal hecho se ve igual que uno bueno hasta que la caja no lo lee. Este generador calcula el dígito verificador, avisa si un número está cambiado y deja el espacio en blanco que el lector necesita. Crea uno para tu producto o pega una lista con nombre y precio, y sale una hoja carta de etiquetas en PDF lista para imprimir y recortar.",
        steps: [
            { title: "Elige el tipo", body: "EAN-13 para productos que se venden en tiendas, Code 128 para inventario, bodega o activos con letras y números." },
            { title: "Escribe el código", body: "En EAN y UPC basta con los primeros dígitos: el último se calcula. Si lo escribes y no calza, te dice cuál debería ser." },
            { title: "Descarga o arma la hoja", body: "PNG para documentos, SVG para una etiqueta o un envase, o una hoja de etiquetas en PDF." },
            { title: "Imprime al 100 %", body: "No uses «ajustar a la página»: cambia el ancho de las barras. Prueba uno con el teléfono antes de imprimir todos." },
        ],
        useCases: [
            { title: "Etiquetar los productos de una tienda", body: "Pega las columnas de tu planilla con código, nombre y precio y descarga la hoja." },
            { title: "Ordenar una bodega", body: "Códigos propios como BOD-01 para estantes, cajas y herramientas, que cualquier lector entiende." },
            { title: "Poner el código en un envase", body: "Un SVG con su medida real en milímetros, que no pierde nitidez en la imprenta." },
        ],
        faq: [
            { question: "¿Puedo inventar un código EAN-13 para vender en supermercados?", answer: "No. Los números para el comercio los asigna GS1, y en Chile se piden en GS1 Chile. Con uno inventado puedes chocar con el producto de otra empresa. Para uso interno sí puedes crear los tuyos." },
            { question: "¿Qué diferencia hay entre EAN-13 y Code 128?", answer: "EAN-13 lleva 13 números y es el de los productos de tienda. Code 128 acepta letras, números y signos de cualquier largo, y se usa en bodegas, envíos y activos." },
            { question: "¿Cómo se calcula el dígito verificador?", answer: "De derecha a izquierda, se multiplican los dígitos por 3 y por 1, alternando, y se suman. El verificador es lo que falta para llegar a la decena siguiente." },
            { question: "¿Por qué no lo lee mi teléfono?", answer: "Casi siempre es por falta de espacio en blanco a los lados, barras muy chicas o poco contraste. Usa barras oscuras sobre fondo claro y no recortes el borde." },
            { question: "¿Mis códigos quedan guardados?", answer: "No. Se dibujan en tu navegador y no salen de tu equipo." },
        ],
    },

    enlaces: {
        intro:
            "Un enlace de WhatsApp bien formado abre una conversación con un número que el destinatario no necesita tener guardado, y puede incluso llevar el mensaje ya escrito. Este generador construye ese enlace y también los de correo con asunto y texto, los de evento de calendario y los de cómo llegar a un lugar. Todos son enlaces estándar: no pasan por ningún intermediario ni acortador.",
        steps: [
            {
                title: "Elige el tipo",
                body: "WhatsApp, correo, evento de calendario o cómo llegar. Cada uno pide lo suyo, y el enlace se arma mientras escribes.",
            },
            {
                title: "Completa los campos",
                body: "Escribe el número con código de país; los espacios, guiones, el + y el 00 se limpian solos, y un celular chileno de 9 dígitos recibe el 56. Si lo dejas vacío, quien abre el enlace elige a quién mandar el mensaje. Sin hora de inicio, el evento queda de día completo.",
            },
            {
                title: "Copia y prueba",
                body: "Ábrelo tú primero antes de publicarlo. Un enlace mal formado falla en silencio: no da error, simplemente no ocurre nada al pulsarlo. También sale como código QR para imprimir y como botón listo para pegar en tu página.",
            },
        ],
        useCases: [
            {
                title: "Botón de contacto en una web",
                body: "Un enlace que abre WhatsApp con un mensaje inicial ya escrito baja la fricción de escribir el primer mensaje, que es donde se pierden las consultas.",
            },
            {
                title: "Campañas con mensaje predefinido",
                body: "Que todos los interesados lleguen escribiendo el mismo texto permite identificar de qué campaña vinieron sin pedirle nada al usuario.",
            },
            {
                title: "Invitaciones a eventos",
                body: "Un enlace que agrega el evento al calendario con fecha, hora y descripción ya rellenadas, en lugar de esperar que cada asistente lo copie a mano.",
            },
        ],
        faq: [
            {
                question: "¿Cómo se escribe el número para un enlace de WhatsApp?",
                answer: "Con código de país y sin signo más, sin espacios, sin guiones ni paréntesis. Para Chile, un número móvil queda como 56912345678. Cualquier símbolo intermedio hace que el enlace no abra la conversación, sin mostrar error alguno.",
            },
            {
                question: "¿Hace falta tener el contacto guardado?",
                answer: "No, y esa es la utilidad principal. El enlace abre la conversación directamente con ese número aunque no esté en la agenda de ninguna de las dos partes, que es lo que permite usarlo como botón de contacto público.",
            },
            {
                question: "¿El enlace pasa por algún servidor intermedio?",
                answer: "No. Se genera en tu navegador y apunta directo al dominio oficial de WhatsApp. No hay acortador ni redirección propia, así que no hay nada que pueda caerse, cobrar o dejar de funcionar más adelante.",
            },
            {
                question: "¿Se puede predefinir el mensaje?",
                answer: "Sí, y viaja en el propio enlace. El destinatario lo verá escrito en el campo de texto, listo para enviar, pero puede modificarlo antes: es una sugerencia, no un mensaje enviado automáticamente en su nombre.",
            },
        ],
    },
    dns: {
        intro:
            "Cuando cambias un registro DNS, el cambio no llega a todos al mismo tiempo: cada resolvedor guarda la respuesta anterior hasta que vence su TTL. Este verificador consulta el dominio en seis resolvedores públicos (Google, Cloudflare, Quad9, OpenDNS, AdGuard y CleanBrowsing) desde el servidor de este sitio y compara lo que responde cada uno. También revisa el SPF y el DMARC del dominio. No mide cada país: muestra si los resolvedores más usados ya tienen el valor nuevo.",
        steps: [
            {
                title: "Escribe el dominio o una IP",
                body: "Basta el nombre; si pegas una URL completa o un correo, se queda solo con el dominio. Sirven también subdominios concretos. Si escribes una IP pública, se hace la consulta inversa (PTR).",
            },
            {
                title: "Elige qué ver",
                body: "«Todo el dominio» lee los registros principales y dice quién administra el DNS y quién recibe el correo. «Propagación» compara uno (A, AAAA, CNAME, MX, TXT, NS, SOA, CAA, SRV o PTR) en los seis resolvedores.",
            },
            {
                title: "Compara las respuestas",
                body: "Si los seis coinciden, el cambio ya llegó a esos resolvedores. Si difieren, alguno sirve todavía el valor antiguo desde su caché. Escribe el valor nuevo que esperas y verás cuántos ya lo tienen; puede volver a revisar solo cada minuto.",
            },
            {
                title: "Revisa el SPF y el DMARC",
                body: "La vista «Correo» lee ambos registros, explica cada término y cuenta en forma aproximada las consultas DNS del SPF, que no pueden pasar de 10. DKIM no se revisa porque hace falta su selector.",
            },
        ],
        useCases: [
            {
                title: "Confirmar una migración de servidor",
                body: "Tras apuntar el dominio a una IP nueva, ver si los resolvedores públicos más usados ya entregan la nueva o si alguno sigue con la vieja.",
            },
            {
                title: "Depurar entrega de correo",
                body: "Un MX mal propagado, un SPF con demasiadas consultas o un DMARC mal escrito hacen que el correo rebote o caiga en spam. La revisión de correo señala qué conviene corregir.",
            },
            {
                title: "Validar verificaciones de dominio",
                body: "Muchos servicios piden un registro TXT para probar que el dominio es tuyo. Comprobar que ya es visible evita reintentar la verificación a ciegas.",
            },
        ],
        faq: [
            {
                question: "¿Cuánto tarda en propagarse un cambio de DNS?",
                answer: "Depende del TTL que tenía el registro anterior, no del nuevo. Si el TTL era de 24 horas, algunos resolvedores servirán el valor viejo hasta un día completo. Bajar el TTL antes de un cambio planificado acorta mucho la espera.",
            },
            {
                question: "¿Qué es el TTL de un registro DNS?",
                answer: "El tiempo en segundos que un resolvedor puede guardar la respuesta antes de volver a preguntar. Un TTL alto reduce consultas y mejora rendimiento; uno bajo hace que los cambios se propaguen rápido. Se suele bajar días antes de una migración.",
            },
            {
                question: "¿Por qué mi dominio funciona en un lugar y en otro no?",
                answer: "Porque cada resolvedor tiene su propia caché con su propio vencimiento. Unos ya pidieron el valor nuevo y otros aún sirven el guardado. No es un error: es cómo funciona el DNS, y se resuelve esperando a que expiren los TTL.",
            },
            {
                question: "¿Puedo forzar la propagación?",
                answer: "No globalmente. Puedes limpiar tu caché local y la de tu resolvedor, pero no la del resto del mundo. Lo único que acelera de verdad una migración es haber bajado el TTL con antelación, antes de hacer el cambio.",
            },
            {
                question: "¿Esto muestra la propagación en todo el mundo?",
                answer: "No. Consulta seis resolvedores públicos desde un solo servidor. Como son anycast, cada uno responde desde su nodo más cercano a ese servidor, no desde cada país. Sirve para saber si los resolvedores más usados ya tienen el valor nuevo; el de tu proveedor de internet puede ir a otro ritmo.",
            },
        ],
    },

    nginx: {
        intro:
            "La mayoría de los fallos de configuración de Nginx no son errores de sintaxis, sino directivas puestas en el bloque equivocado o un orden de location que hace que la regla correcta nunca se evalúe. Este generador arma configuraciones para los casos habituales (HTTPS con redirección desde HTTP, cabeceras de seguridad, proxy inverso, caché y compresión) con la estructura ya correcta, y también genera el equivalente en .htaccess.",
        steps: [
            {
                title: "Elige qué necesitas",
                body: "SSL con redirección de HTTP a HTTPS (301), proxy a un backend con WebSocket, compresión, caché de estáticos, cabeceras de seguridad, límite de peticiones o bloqueo de bots. Lo que actives se suma al mismo bloque server.",
            },
            {
                title: "Rellena dominio y destino",
                body: "Los valores se insertan en la plantilla. Revisa las rutas de certificados: dependen de cómo los emitiste y son la causa habitual de que no arranque.",
            },
            {
                title: "Prueba antes de recargar",
                body: "Ejecuta nginx -t en el servidor. Valida la sintaxis sin aplicar nada, y evita dejar el servicio caído por una llave sin cerrar.",
            },
        ],
        useCases: [
            {
                title: "Pasar un sitio a HTTPS",
                body: "Con SSL y «Forzar HTTPS (301)», un bloque en el puerto 80 manda todo a HTTPS con una redirección permanente, y HSTS le pide al navegador no volver a usar HTTP.",
            },
            {
                title: "Poner una aplicación tras un proxy inverso",
                body: "Servir una app de Node por el puerto 443 con TLS terminado en Nginx, que es la disposición estándar y evita exponer el puerto de la app.",
            },
            {
                title: "Endurecer cabeceras",
                body: "HSTS, X-Content-Type-Options y una política de referrer sensata son tres líneas que cierran varias clases de ataque de una sola vez.",
            },
        ],
        faq: [
            {
                question: "¿Cuál es la diferencia entre redirección 301 y 302?",
                answer: "La 301 es permanente y traspasa la autoridad de enlaces al destino; la 302 es temporal y no la traspasa. Para migraciones de dominio o cambios de URL definitivos siempre 301: usar 302 hace perder posicionamiento acumulado.",
            },
            {
                question: "¿Por qué mi bloque location no se aplica?",
                answer: "Casi siempre por el orden de evaluación. Nginx prioriza las coincidencias exactas y los prefijos con el modificador ^~ antes que las expresiones regulares, y entre regex gana la primera que coincide. Una regla general puesta arriba puede capturar todo.",
            },
            {
                question: "¿Cómo compruebo la configuración antes de aplicarla?",
                answer: "Con nginx -t, que valida la sintaxis y las rutas de archivos sin recargar el servicio. Si pasa, nginx -s reload aplica los cambios sin cortar conexiones activas. Recargar sin probar es cómo se dejan servidores caídos.",
            },
            {
                question: "¿La configuración generada sirve para producción?",
                answer: "Es un punto de partida correcto, no una configuración auditada para tu caso. Revisa siempre las rutas de certificados, los límites de tamaño de petición y las cabeceras según lo que sirva tu aplicación antes de ponerla en producción.",
            },
        ],
    },

    "ubicar-foto": {
        intro:
            "Hay tres maneras de saber dónde se tomó una foto, y esta página prueba las tres. Primero lee si el archivo guarda las coordenadas. Después pregunta si es una imagen de Wikimedia Commons y, si lo es, da la página, el autor y los artículos donde aparece. Por último la compara con 100.000 lugares del mundo y dibuja la zona donde pudo ser. El modelo corre en tu navegador: la foto no se sube.",
        steps: [
            {
                title: "Suelta la foto",
                body: "JPG, PNG, WebP o HEIC. Mejor el archivo original: una captura de pantalla o una foto reenviada por WhatsApp pierde sus datos.",
            },
            {
                title: "Mira lo que ya se sabe",
                body: "Si el archivo guarda el lugar o la imagen está en Wikimedia Commons, sale de inmediato y con su enlace.",
            },
            {
                title: "Pide la zona",
                body: "La primera vez baja 239 MB, que quedan guardados en el navegador. Después tarda unos segundos por foto.",
            },
        ],
        useCases: [
            {
                title: "Revisar una foto que circula",
                body: "Si dicen que es de un incendio en Chile y la zona cae en otro continente, conviene buscar más antes de compartirla.",
            },
            {
                title: "Ordenar fotos viejas",
                body: "Una foto familiar escaneada no trae coordenadas. La zona ayuda a recordar de qué viaje es.",
            },
            {
                title: "Dar crédito a una imagen",
                body: "Si salió de Wikimedia Commons, la página muestra quién la hizo y con qué licencia se puede usar.",
            },
        ],
        faq: [
            {
                question: "¿Por qué da un círculo y no una dirección?",
                answer: "Porque el modelo reconoce el tipo de lugar, no la calle. Un círculo grande quiere decir que la foto se parece a muchos lugares. Para llegar a la calle hay que mirar letreros, patentes y sombras, y comparar con un mapa.",
            },
            {
                question: "¿Qué recibe Wikimedia?",
                answer: "Solo la huella del archivo: 40 letras y números que lo identifican y que no permiten rehacer la foto. Por eso encuentra el archivo original, y no una copia recortada o vuelta a guardar.",
            },
            {
                question: "¿Sirve para encontrar a una persona?",
                answer: "No. No reconoce caras ni dice dónde vive alguien. Si una foto tuya guarda tu ubicación, en «Datos ocultos de un archivo» puedes quitársela antes de publicarla.",
            },
        ],
    },

    "pistas-grabacion": {
        intro:
            "El motor de un avión suena más agudo cuando se acerca y más grave cuando se aleja. De cuánto baja el tono sale su velocidad, y de qué tan rápido baja, a qué distancia pasó. Esta página busca ese cambio en tu audio o tu video y dibuja lo que encontró para que lo compruebes. También lee la fecha y el lugar que guarda el archivo. El sonido se analiza en tu navegador y no se sube.",
        steps: [
            {
                title: "Suelta la grabación",
                body: "Un audio o un video de 12 segundos a 3 minutos, con el avión acercándose y alejándose.",
            },
            {
                title: "Espera la medición",
                body: "Toma algunos segundos por minuto de grabación. Mientras tanto puedes escucharla.",
            },
            {
                title: "Mira si calza",
                body: "La línea punteada es la que dejaría un avión con esa velocidad y a esa distancia. Tiene que ir encima del tono del motor.",
            },
        ],
        useCases: [
            {
                title: "Comprobar un video",
                body: "Si dicen que se grabó junto a una pista y el avión pasó a dos kilómetros, algo no calza.",
            },
            {
                title: "Buscar qué vuelo era",
                body: "Con la hora, la velocidad y la distancia se puede comparar con los vuelos que guardan sitios como ADS-B Exchange.",
            },
            {
                title: "Enseñar el efecto Doppler",
                body: "Sirve para una clase de física: el dibujo muestra cómo baja el tono en una grabación de verdad.",
            },
        ],
        faq: [
            {
                question: "¿Qué tan bien mide?",
                answer: "Se probó con 20 pasos de aviones de hélice con velocidad conocida, que no se usaron para prepararla. Contestó en 14. El error típico fue de 6 % en la velocidad y 11 % en la distancia, pero en tres se equivocó por 29 % o más. En 50 grabaciones sin avión, y en las 20 puestas al revés, no vio ninguno.",
            },
            {
                question: "¿Por qué no mide un avión de pasajeros?",
                answer: "Los reactores suenan como un soplido, casi sin un tono que seguir. Los aviones de hélice sí lo tienen.",
            },
            {
                question: "¿Dice dónde se grabó?",
                answer: "Solo si el archivo lo guarda. El sonido de un avión dice a qué distancia pasó, no en qué parte del mundo.",
            },
        ],
    },

    "quien-me-contacta": {
        intro:
            "Antes de contestar o de hacer clic se puede saber bastante. En Chile, el comienzo de un número dice para qué se reservó: las llamadas masivas que no pediste tienen que salir de un 809, y las de una empresa con la que tienes contrato, de un 600. De un correo o un sitio se puede ver si copia el nombre de un banco o de un servicio y desde cuándo existe. Esta página junta esas pistas y dice también lo que no prueban.",
        steps: [
            {
                title: "Pega lo que te llegó",
                body: "Un número con su código, un correo, un enlace o la dirección de una billetera. No abras el enlace: cópialo.",
            },
            {
                title: "Lee qué es",
                body: "Si el dominio lleva el nombre de otro, o se escribe casi igual, sale primero.",
            },
            {
                title: "Confirma por tu lado",
                body: "Busca tú el teléfono o el sitio oficial. Ninguna revisión reemplaza eso.",
            },
        ],
        useCases: [
            {
                title: "Un mensaje de tu banco",
                body: "El enlace dice bancoestado, pero el dominio es otro. Aquí se ve cuál es de verdad.",
            },
            {
                title: "Una llamada que se corta",
                body: "Si viene de un país donde no conoces a nadie, devolverla puede salir caro.",
            },
            {
                title: "Un vendedor que pide criptomonedas",
                body: "La billetera se compara con la lista de sanciones de Estados Unidos, que incluye las de grupos de secuestro de datos.",
            },
        ],
        faq: [
            {
                question: "¿Qué diferencia hay entre el 600, el 809 y el 702?",
                answer: "El 600 es para llamadas y mensajes masivos ligados a algo que pediste o contrataste. El 809 es para los que no pediste. El 702 es para los servicios públicos y empieza a regir el 2 de marzo de 2027. Los tres los fija la Resolución 1.319 de la Subsecretaría de Telecomunicaciones.",
            },
            {
                question: "Me llamaron de un celular para cobrarme, ¿no tenía que ser un 600?",
                answer: "No. La cobranza quedó fuera de la norma en 2026, después de un fallo de la Corte Suprema. Tampoco están obligadas las encuestas de interés general, las emergencias ni los códigos de verificación que tú pediste.",
            },
            {
                question: "¿Puede decirme de quién es un número?",
                answer: "No. No busca personas ni guarda lo que escribes.",
            },
            {
                question: "Si no encuentra nada raro, ¿puedo confiar?",
                answer: "No basta. Un número y el remitente de un correo se pueden falsificar, y una página recién hecha puede tener un nombre que no se parezca a ninguno.",
            },
        ],
    },

    "mi-cara-en-internet": {
        intro:
            "Hay buscadores que reciben la foto de una cara y muestran otras páginas donde aparece. Sirven para saber si alguien usa tus fotos en un perfil falso, y también para que te busque quien no debería. Aquí hay tres, con lo que cada uno dice que hace con tu foto, lo que cobra y el formulario para pedir que te saquen.",
        steps: [
            {
                title: "Busca con una foto tuya",
                body: "Mejor de frente y con buena luz. Se la subes al buscador, no a esta página.",
            },
            {
                title: "Anota dónde sales",
                body: "Guarda la dirección de cada página antes de pedir algo: después puede no estar.",
            },
            {
                title: "Pide que te saquen",
                body: "Primero al sitio que publicó la foto y después a cada buscador. Si te piden un documento, tapa todo menos la foto.",
            },
        ],
        useCases: [
            {
                title: "Un perfil falso con tus fotos",
                body: "Las páginas donde aparece sirven para denunciarlo en la red social.",
            },
            {
                title: "Una foto que no autorizaste",
                body: "Saber en qué sitio está es el primer paso para pedir que la borren.",
            },
        ],
        faq: [
            {
                question: "¿Puedo buscar a otra persona?",
                answer: "Solo si te dio permiso. Buscar la cara de alguien sin que lo sepa puede servir para acosarlo, y uno de los tres lo prohíbe en sus condiciones.",
            },
            {
                question: "Si me saco de los tres, ¿desaparezco?",
                answer: "No. La foto sigue en el sitio que la publicó y puede aparecer en otros buscadores.",
            },
        ],
    },

    "segundos-temblor": {
        intro:
            "Un terremoto manda dos ondas. La primera viaja más rápido y se siente como un golpe seco; la segunda trae el movimiento fuerte. Mientras más lejos estés de donde partió, más segundos pasan entre una y otra, y alcanzan para protegerse. Esta página los calcula para ocho terremotos de Chile y cualquier comuna, y los muestra avanzando en el mapa a su velocidad real.",
        steps: [
            {
                title: "Elige el terremoto",
                body: "Desde el de Valdivia en 1960 hasta el de San Pedro de Atacama en 2024.",
            },
            {
                title: "Elige tu comuna",
                body: "Sirve para la casa, el trabajo o el colegio.",
            },
            {
                title: "Míralo en tiempo real",
                body: "Practica: cuando cambie a «Primer golpe», ubícate donde te protegerías.",
            },
        ],
        useCases: [
            {
                title: "Practicar en familia o en el colegio",
                body: "Ver cuánto dura la espera ayuda a decidir hasta dónde alcanzas a llegar.",
            },
            {
                title: "Entender una alerta",
                body: "Un aviso en el teléfono sirve si llega antes que la segunda onda. Cerca del epicentro no alcanza.",
            },
        ],
        faq: [
            {
                question: "¿Esto avisa si viene un terremoto?",
                answer: "No. Son terremotos que ya ocurrieron. Nadie sabe decir la fecha de uno antes de que empiece.",
            },
            {
                question: "¿Qué tan bien calza?",
                answer: "Se comparó con la llegada que midieron las estaciones en 42 sismos de Chile y sus alrededores. El error típico es de 0,9 segundos para la primera onda, 1 para la segunda y 0,8 para la diferencia.",
            },
            {
                question: "¿Por qué en mi comuna son tan pocos segundos?",
                answer: "Porque queda cerca de donde partió. Ahí las dos ondas llegan casi juntas, y lo único que sirve es protegerse al primer golpe.",
            },
        ],
    },

    "nombre-de-negocio": {
        intro:
            "Antes de pagar un logo conviene saber si el nombre se puede usar. Aquí lo escribes una vez y ves si el .com y el .cl están tomados, y quedan a un toque la búsqueda de marcas de INAPI, el Registro de Empresas y la dirección que tendrías en cada red.",
        steps: [
            {
                title: "Escribe el nombre",
                body: "Con tildes y espacios, como lo dirías.",
            },
            {
                title: "Elige cómo se escribe",
                body: "Junto, con «chile» o con «cl» al final, por si el primero está tomado.",
            },
            {
                title: "Abre cada búsqueda",
                body: "La marca y la empresa se buscan en el sitio oficial, donde escribes el nombre.",
            },
        ],
        useCases: [
            {
                title: "Partir un emprendimiento",
                body: "Descartar nombres tomados antes de imprimir algo.",
            },
            {
                title: "Abrir la página de un negocio que ya existe",
                body: "Encontrar el dominio más parecido a cómo lo conocen.",
            },
        ],
        faq: [
            {
                question: "¿Si el dominio está libre puedo usar la marca?",
                answer: "No necesariamente. Son registros distintos: el dominio se inscribe en NIC Chile y la marca en INAPI. Alguien puede tener una sin la otra.",
            },
            {
                question: "¿Por qué dice «parece libre» en los .cl?",
                answer: "Porque se mira si el dominio está funcionando. Uno inscrito sin usar no aparece ahí. El enlace abre la consulta de NIC Chile, que es la que manda.",
            },
            {
                question: "¿Revisa las redes por mí?",
                answer: "No. Te deja el enlace a la dirección que tendrías en cada una. Si no existe, puede estar libre.",
            },
        ],
    },

    metadatos: {
        intro:
            "Un archivo suele llevar más de lo que muestra. Una foto o un video guardan el lugar y el equipo; un Word o un Excel, tu nombre, tu empresa y la carpeta de tu computador; un PDF, su versión anterior o el texto que alguien tapó con un rectángulo negro. Esta herramienta lo dice en palabras y, si es una foto, un Word, un PowerPoint o un audio, entrega una copia sin esos datos. Todo ocurre en tu navegador: el archivo no se sube.",
        steps: [
            {
                title: "Suelta uno o varios archivos",
                body: "Hasta 20 a la vez: fotos JPG, PNG, WebP y HEIC; Word, Excel, PowerPoint y OpenDocument; PDF; videos MP4, MOV, WebM, MKV y AVI; audios MP3, M4A, WAV, FLAC, OGG y AIFF.",
            },
            {
                title: "Lee lo que cuentan",
                body: "Lo más delicado va primero: dónde, a nombre de quién, cuándo y con qué equipo. Aparte sale lo que la limpieza no toca porque es contenido, como comentarios, hojas ocultas o texto tapado.",
            },
            {
                title: "Descarga la copia limpia",
                body: "Para fotos, Word, PowerPoint, audio y video MP4, MOV, MKV y WebM. Lo que se ve y se oye queda igual. Antes de entregar la copia, la herramienta la vuelve a leer: si algo quedó, no la entrega.",
            },
        ],
        useCases: [
            {
                title: "Mandar un presupuesto o un informe",
                body: "Un Word hecho a partir de otro puede llevar el nombre del cliente anterior, la plantilla y los minutos que tomó. La copia limpia no.",
            },
            {
                title: "Publicar una foto o un video de tu casa",
                body: "Lo que vendes por internet se fotografía en casa, y el archivo puede llevar las coordenadas exactas.",
            },
            {
                title: "Revisar un PDF tachado",
                body: "Un rectángulo encima de un RUT lo tapa a la vista, pero el texto sigue en el archivo y se puede copiar. La herramienta lo encuentra y te muestra qué quedó a la vista de todos.",
            },
        ],
        faq: [
            {
                question: "¿Por qué no limpia un PDF, un Excel ni un video?",
                answer: "Porque todavía se le escapan cosas. Antes de publicar cada tipo se prueba con archivos que nadie de la herramienta vio: tienen que salir todos limpios. Fotos, Word, PowerPoint, audio y video lo lograron; PDF, Excel y OpenDocument, no. De esos muestra lo que encuentra, y puede haber más.",
            },
            {
                question: "¿Qué cambia en la copia?",
                answer: "Se van autor, empresa, fechas, equipo, ubicación, miniaturas, carpetas y versiones anteriores, también los de las fotos que un documento lleva dentro. El texto, las imágenes y el sonido quedan como estaban. En comentarios y cambios, el nombre se reemplaza por «Autor».",
            },
            {
                question: "¿Por qué no borra los comentarios ni las hojas ocultas?",
                answer: "Porque son parte del documento y puede que los quieras. La herramienta te avisa que están para que decidas. El texto tapado de un PDF se quita en su origen: sácalo en el programa donde lo escribiste y exporta el PDF de nuevo.",
            },
            {
                question: "¿Sirve para un documento con firma electrónica?",
                answer: "No conviene. Cualquier cambio anula la firma, y la herramienta lo avisa. Si necesitas que la firma valga, manda el original.",
            },
            {
                question: "¿Puedo saber si una foto fue hecha con IA?",
                answer: "Solo si el programa lo dejó anotado, con la marca del estándar IPTC, las credenciales C2PA o la petición escrita en el PNG. Si aparece, es una buena pista. Si no aparece, no prueba nada: esas marcas se pierden al recomprimir la imagen.",
            },
            {
                question: "¿Las redes sociales quitan estos datos?",
                answer: "Las grandes suelen quitarlos de las fotos y los videos, pero no todas ni siempre. El correo, Drive y los documentos de WhatsApp entregan el archivo tal cual.",
            },
        ],
    },
    "convertir-imagen": {
        intro:
            "El formato de una imagen decide cuánto pesa y dónde se puede usar. WebP suele pesar menos que JPG con calidad parecida, PNG conserva la transparencia y JPG sigue siendo el que acepta cualquier sistema antiguo. Este conversor abre las fotos HEIC de iPhone y también PNG, JPG, WebP, AVIF, GIF y BMP, y exporta a WebP, PNG o JPG. Puedes convertir una imagen o hasta 20 a la vez y bajarlas en un ZIP. Todo pasa en tu navegador, sin subir archivos.",
        steps: [
            {
                title: "Suelta una o varias imágenes",
                body: "Arrástralas, selecciónalas o pégalas con Ctrl o ⌘ V en cualquier parte de la página. Con varias, hasta 20 por vez, se aplican los mismos ajustes a todas. Cada archivo puede pesar hasta 50 MB.",
            },
            {
                title: "Elige el formato de salida",
                body: "WebP para web, PNG si necesitas transparencia, JPG si el destino es un sistema que no acepta nada más moderno. En JPG eliges el color que rellena las zonas transparentes.",
            },
            {
                title: "Ajusta la calidad y compara",
                body: "En WebP y JPG la calidad va de 10 a 100. Mantén pulsado «Comparar» para ver el original y compara el peso antes y después.",
            },
            {
                title: "Descarga el resultado",
                body: "Un lote se baja imagen por imagen o todo en un ZIP. Si el ahorro es marginal, probablemente la imagen ya estaba optimizada y no vale la pena cambiar de formato.",
            },
        ],
        useCases: [
            {
                title: "Aligerar imágenes de una web",
                body: "En las pruebas de Google, WebP pesó entre un 25% y un 34% menos que JPG con calidad equivalente. Se nota en el tiempo de carga y en Core Web Vitals.",
            },
            {
                title: "Preparar imágenes para impresión",
                body: "Pasar a PNG cuando el archivo va a una imprenta y el JPG original tiene artefactos de compresión visibles en zonas planas o degradados.",
            },
            {
                title: "Compatibilidad con sistemas antiguos",
                body: "Algunos gestores y software de escritorio aún rechazan WebP. Convertir a JPG resuelve el rechazo sin tener que rehacer la imagen.",
            },
        ],
        faq: [
            {
                question: "¿Cómo paso una foto HEIC a JPG?",
                answer: "Suéltala aquí, elige JPG y descárgala. HEIC es el formato con que guardan las fotos los iPhone y algunos Samsung, y Windows y muchos sitios no lo abren. La conversión ocurre en tu navegador: la primera vez baja el lector, que pesa menos de 1 MB.",
            },
            {
                question: "¿WebP es mejor que JPG?",
                answer: "Para web, casi siempre: suele pesar menos con calidad visual equivalente y admite transparencia, que JPG no. La excepción son los sistemas antiguos que no lo soportan, cada vez menos frecuentes pero todavía presentes en software de escritorio.",
            },
            {
                question: "¿Convertir de JPG a PNG mejora la calidad?",
                answer: "No. La pérdida de calidad del JPG ya ocurrió y es irreversible; pasarlo a PNG conserva los artefactos existentes y además aumenta el peso. PNG conviene cuando el original ya es PNG o cuando necesitas transparencia, no como intento de recuperación.",
            },
            {
                question: "¿Se sube mi imagen a algún servidor?",
                answer: "No. La conversión usa la API Canvas del navegador, así que el archivo se procesa en tu equipo y nunca se transmite. Puedes comprobarlo desconectando la red antes de convertir: la herramienta sigue funcionando igual.",
            },
            {
                question: "¿Se pierde calidad al convertir entre formatos?",
                answer: "Al pasar a JPG o WebP sí, porque ambos comprimen con pérdida. A PNG no, porque es sin pérdida. Convertir repetidamente entre formatos con pérdida degrada la imagen en cada paso, así que conviene partir siempre del original.",
            },
            {
                question: "¿Puedo convertir a BMP, GIF o AVIF?",
                answer: "No. Esos formatos se pueden abrir, pero la salida es WebP, PNG o JPG, que son los que el navegador sabe crear. Si tu navegador no sabe crear WebP, la herramienta te avisa y entrega el archivo en otro formato. De un GIF animado se usa solo el primer cuadro.",
            },
        ],
    },

    "comprimir-imagen": {
        intro:
            "Las imágenes son casi siempre lo que más pesa en una página, y casi siempre lo que menos se optimiza. Este compresor baja la calidad hasta donde la diferencia deja de notarse y te muestra el antes y el después para que decidas tú. Si un formulario pide un máximo, escribe el peso objetivo en KB y busca la mayor calidad que cabe. Comprime una imagen o hasta 20 a la vez, en tu navegador.",
        steps: [
            {
                title: "Carga una o varias imágenes",
                body: "Verás el peso original de referencia. Puedes soltar, elegir o pegar hasta 20 imágenes; a todas se les aplican los mismos ajustes. Un JPEG sale en JPEG y un WebP en WebP; un PNG pasa a WebP, salvo que elijas otro formato.",
            },
            {
                title: "Ajusta la calidad o fija un peso",
                body: "El punto útil suele estar entre 70 y 85: por debajo aparecen artefactos en degradados y bordes. Con un peso objetivo, la herramienta prueba calidades entre 40 y 92; si ni con 40 alcanza, achica la imagen.",
            },
            {
                title: "Limita el lado mayor (opcional)",
                body: "Escribe un lado máximo en píxeles para achicar fotos grandes sin deformarlas; nunca amplía. Bajar las medidas suele ahorrar más peso que bajar la calidad.",
            },
            {
                title: "Compara y descarga",
                body: "Mantén pulsado «Comparar» para ver el original. Si el resultado pesa más que el original, la herramienta te lo dice y conviene quedarse con el original. Un lote se baja en ZIP.",
            },
        ],
        useCases: [
            {
                title: "Acelerar una web",
                body: "El Largest Contentful Paint casi siempre lo marca una imagen. Comprimir la del hero es la intervención de mayor impacto sobre esa métrica.",
            },
            {
                title: "Adjuntos de correo",
                body: "Muchos servidores rechazan adjuntos sobre cierto tamaño. Comprimir evita tener que subir el archivo a la nube y mandar un enlace.",
            },
            {
                title: "Subir a plataformas con límite",
                body: "Formularios, marketplaces y portales de trámites suelen imponer un máximo por archivo. Escribe ese máximo como peso objetivo y la herramienta busca la mejor calidad que cabe.",
            },
        ],
        faq: [
            {
                question: "¿Cuánto se puede comprimir sin que se note?",
                answer: "Depende de la imagen. En fotografías, una calidad cercana a 80 suele bajar bastante el peso sin diferencia perceptible. En imágenes con texto, líneas finas o zonas planas de color, los artefactos aparecen antes: ahí conviene no bajar de 90.",
            },
            {
                question: "¿La compresión es reversible?",
                answer: "No. JPG y WebP comprimen con pérdida: la información descartada no se recupera subiendo la calidad después. Conserva siempre el original en algún lado antes de comprimir, porque el archivo comprimido no se puede deshacer.",
            },
            {
                question: "¿Comprimir cambia las dimensiones de la imagen?",
                answer: "Solo en dos casos. Si escribes un lado máximo, la imagen se achica sin deformarse. Y si fijas un peso objetivo que no se alcanza ni con calidad 40, la herramienta reduce las medidas y te muestra las nuevas. Si no tocas ninguna de las dos opciones, el alto y el ancho se mantienen.",
            },
            {
                question: "¿Se sube mi imagen a algún servidor?",
                answer: "No. La compresión ocurre en tu navegador y el archivo no se transmite en ningún momento. Es lo que permite comprimir fotos personales o material de clientes sin entregárselos a un tercero.",
            },
            {
                question: "¿Por qué no puedo comprimir un PNG?",
                answer: "Porque PNG guarda sin pérdida y no tiene calidad que ajustar: solo baja de peso si reduces sus medidas. Para comprimirlo o apuntar a un peso, pásalo a WebP, que también conserva la transparencia, o a JPG si no la necesitas.",
            },
        ],
    },

    redimensionar: {
        intro:
            "Servir una imagen de 4000 píxeles de ancho en un espacio de 400 desperdicia ancho de banda y tiempo de carga sin ganar nada: el navegador la reduce igual, después de haberla descargado entera. Esta herramienta cambia las dimensiones reales del archivo, con presets para Instagram, YouTube, Facebook y LinkedIn. Eliges cómo entra la imagen en la medida nueva: ajustar, cubrir o estirar, y solo estirar la deforma. Funciona con una imagen o con hasta 20 a la vez.",
        steps: [
            {
                title: "Carga una o varias imágenes",
                body: "Verás sus dimensiones actuales, que determinan cuánto margen de reducción tienes antes de que se note. En un lote, las medidas de partida son las de la primera imagen.",
            },
            {
                title: "Elige preset o medida propia",
                body: "Los presets cubren formatos de Instagram, YouTube, Facebook y LinkedIn, además de Full HD y 4K. Con «Mantener proporción» activado, al cambiar el ancho el alto se ajusta solo.",
            },
            {
                title: "Elige cómo encaja",
                body: "Ajustar mete la imagen entera y deja márgenes, que puedes rellenar con un color. Cubrir llena la medida y recorta lo que sobra. Estirar llena la medida deformando la imagen.",
            },
            {
                title: "Descarga",
                body: "Sale en el formato de la original, salvo que elijas otro. Reducir siempre da buen resultado. Ampliar por encima del tamaño original nunca lo da: no hay información que inventar y el resultado sale borroso.",
            },
        ],
        useCases: [
            {
                title: "Preparar imágenes para web",
                body: "Ajustar cada imagen al tamaño máximo en que se va a mostrar. Es la optimización que más peso ahorra, por encima de cualquier ajuste de calidad.",
            },
            {
                title: "Miniaturas de vídeo",
                body: "YouTube pide 1280x720. Salirse de esa medida hace que la plataforma recorte por su cuenta, casi nunca por donde uno querría.",
            },
            {
                title: "Fotos de perfil",
                body: "Ajustar al cuadrado exacto que pide cada red evita que el recorte automático corte cabezas o deje la cara descentrada.",
            },
        ],
        faq: [
            {
                question: "¿Redimensionar pierde calidad?",
                answer: "Al reducir, prácticamente no: se descarta información sobrante y el resultado se ve nítido. Al ampliar, sí y de forma notoria, porque los píxeles nuevos se interpolan a partir de los existentes. Ampliar más allá del original siempre degrada.",
            },
            {
                question: "¿Qué diferencia hay entre redimensionar y comprimir?",
                answer: "Redimensionar cambia el alto y ancho en píxeles; comprimir mantiene las dimensiones y reduce la calidad de los datos. Para aligerar una imagen web, redimensionar al tamaño real de uso suele ahorrar mucho más peso que ajustar la compresión.",
            },
            {
                question: "¿Por qué se deforma mi imagen al cambiar el tamaño?",
                answer: "Porque elegiste Estirar con una medida de otra proporción. Ajustar y Cubrir nunca deforman: el primero deja márgenes y el segundo recorta los bordes. Con «Mantener proporción» activado, al cambiar una dimensión la otra se ajusta sola y la proporción se mantiene.",
            },
            {
                question: "¿Cuál es el tamaño ideal para una imagen de web?",
                answer: "El mismo en que se va a mostrar, multiplicado por dos si quieres que se vea nítida en pantallas de alta densidad. Servir una imagen de 3000 píxeles en un contenedor de 600 desperdicia descarga sin ninguna mejora visual.",
            },
            {
                question: "¿Puedo redimensionar varias imágenes a la vez?",
                answer: "Sí, hasta 20 por vez. Con el candado, cada una cabe en la medida que pongas y conserva su proporción; sin el candado, todas salen con el ancho y el alto exactos. Se bajan una por una o en un ZIP. El límite es de 16.000 píxeles por lado y 40 megapíxeles por imagen.",
            },
        ],
    },

    "recortar-imagen": {
        intro:
            "Recortar no es solo quitar bordes: es decidir qué mira quien ve la imagen. Este editor recorta con vista previa en vivo, zoom, giro y las proporciones que piden las redes, para que la plataforma no recorte por su cuenta y corte lo importante. También encaja el recorte al sujeto: un modelo de segmentación encuentra sus bordes y ajusta el encuadre. Todo pasa en tu navegador; el modelo se descarga la primera vez que usas esa función.",
        steps: [
            {
                title: "Carga la imagen",
                body: "Aparece con el marco de recorte encima. Arrastra la imagen para encuadrarla, usa el zoom para acercarte y las flechas del teclado para ajustes finos.",
            },
            {
                title: "Elige la proporción",
                body: "Original, 1:1, 16:9, 9:16, 4:3, 3:2 o 4:5. Fijar la proporción evita entregar una medida que la plataforma vaya a recortar de nuevo.",
            },
            {
                title: "Encaja al sujeto (opcional)",
                body: "Pulsa Encajar al sujeto y el encuadre se ajusta a lo que detecta el modelo, con el margen que elijas y respetando la proporción. Si hay varios objetos, cambia a Marcar sujeto y pinta encima del que quieres conservar.",
            },
            {
                title: "Gira y descarga",
                body: "Gira de a 90° o en grados sueltos y descarga en PNG, JPG o WebP; en JPG y WebP eliges la calidad. Deja aire alrededor del sujeto: muchas plataformas recortan un poco más al generar sus miniaturas.",
            },
        ],
        useCases: [
            {
                title: "Fotos de perfil",
                body: "Centrar la cara en el cuadrado exacto que pide la red, en lugar de dejar que el recorte automático decida y descentre.",
            },
            {
                title: "Portadas y banners",
                body: "Las cabeceras tienen proporciones muy anchas. Recortar a medida evita que la plataforma estire la imagen o corte los extremos.",
            },
            {
                title: "Quitar información del fondo",
                body: "Recortar una captura de pantalla para eliminar barras de herramientas, nombres de archivo o datos que no deberían salir publicados.",
            },
        ],
        faq: [
            {
                question: "¿Recortar reduce el peso del archivo?",
                answer: "Sí, porque quedan menos píxeles que almacenar. La reducción es proporcional al área eliminada: recortar a la mitad del área suele dejar el archivo en torno a la mitad, aunque la cifra exacta depende del contenido y del formato.",
            },
            {
                question: "¿Qué proporción usan las redes sociales?",
                answer: "Cuadrado 1:1 para fotos de perfil, 16:9 para portadas y miniaturas de vídeo, y 9:16 vertical para historias y reels. Entregar la proporción correcta evita que la plataforma recorte por su cuenta, que es cuando se pierden partes importantes.",
            },
            {
                question: "¿Se puede deshacer un recorte?",
                answer: "No sobre el archivo ya descargado: los píxeles eliminados no están en él. Conserva el original antes de recortar. Dentro del editor sí puedes reajustar el marco todas las veces que quieras antes de descargar.",
            },
            {
                question: "¿Se sube mi imagen a algún servidor?",
                answer: "No. El recorte ocurre en tu navegador mediante la API Canvas y el archivo nunca se transmite. Encajar al sujeto descarga una vez el modelo de segmentación, pero tu imagen se analiza en tu equipo. Así puedes recortar documentos, capturas con datos o fotos personales sin entregarlos a un servicio externo.",
            },
            {
                question: "¿Cómo funciona el recorte automático al sujeto?",
                answer: "Al pulsar Encajar al sujeto, un modelo de segmentación corre en tu navegador, encuentra el sujeto y encuadra el rectángulo más pequeño de la proporción elegida que lo contiene, con el margen que definas. La primera vez descarga el modelo y tarda más. Si hay varios objetos, marca con el pincel el que quieres.",
            },
        ],
    },
    "quitar-fondo": {
        intro:
            "Recortar un fondo a mano con una herramienta de selección lleva minutos y el pelo siempre queda mal. Este removedor usa un modelo de segmentación que corre dentro de tu navegador para separar el sujeto del fondo y devolver un PNG con transparencia. La primera vez descarga el modelo, que pesa; a partir de ahí funciona sin conexión y sin subir tus imágenes a ningún servidor.",
        steps: [
            {
                title: "Carga la imagen",
                body: "Funciona mejor con un sujeto claramente separado del fondo. Contra un fondo del mismo color y textura que el sujeto, cualquier modelo falla.",
            },
            {
                title: "Espera el procesado",
                body: "La primera ejecución descarga el modelo y tarda más. Las siguientes son rápidas porque el modelo queda en caché del navegador.",
            },
            {
                title: "Descarga el PNG",
                body: "Sale con transparencia real, no con fondo blanco. Si necesitas fondo, elige blanco, marfil, oscuro, degradado o un color propio antes de descargar.",
            },
        ],
        useCases: [
            {
                title: "Fotos de producto",
                body: "Catálogos y marketplaces piden fondo blanco o transparente uniforme. Recortar el fondo homogeneiza fotos tomadas en sitios distintos.",
            },
            {
                title: "Firmas escaneadas",
                body: "Una firma sobre papel escaneada queda con fondo gris. Quitarlo permite superponerla sobre un documento sin el recuadro delator.",
            },
            {
                title: "Composiciones y montajes",
                body: "Aislar un sujeto para colocarlo sobre otro fondo, que es el paso que consume la mayor parte del tiempo en cualquier montaje.",
            },
        ],
        faq: [
            {
                question: "¿Se suben mis imágenes a algún servidor?",
                answer: "No. El modelo de segmentación se descarga a tu navegador y la imagen se procesa localmente. Es más lento que un servicio en la nube, pero significa que fotos de clientes o material confidencial nunca salen de tu equipo.",
            },
            {
                question: "¿Por qué la primera vez tarda tanto?",
                answer: "Porque descarga el modelo de segmentación, que pesa varios megabytes. Queda en caché del navegador, así que las imágenes siguientes se procesan en segundos y la herramienta funciona incluso sin conexión.",
            },
            {
                question: "¿Funciona bien con pelo y bordes finos?",
                answer: "Razonablemente, aunque es donde todo modelo de segmentación sufre. Con buen contraste entre el pelo y el fondo el resultado suele ser usable directamente; con fondos oscuros y pelo oscuro conviene retocar los bordes después en un editor.",
            },
            {
                question: "¿El resultado tiene transparencia real?",
                answer: "Sí, se exporta como PNG con canal alfa. No es un fondo blanco simulado: puedes superponerlo sobre cualquier color o imagen y no aparecerá un recuadro. Por eso el formato de salida es PNG y no JPG, que no admite transparencia.",
            },
        ],
    },

    "marca-agua": {
        intro:
            "Una marca de agua no impide que copien tu imagen, pero deja constancia de su origen cuando circula sin crédito. Esta herramienta pone texto o un logo en una esquina, al centro o repetido en mosaico, con tamaño, opacidad y giro ajustables. Los tamaños van en proporción al ancho, así que la marca se ve igual en una foto chica que en una grande. La imagen se descarga a tamaño completo y se procesa en tu navegador.",
        steps: [
            {
                title: "Carga la imagen base",
                body: "Es la que recibirá la marca: PNG, JPG, WebP, GIF o BMP. Se procesa localmente, así que puedes marcar material que aún no has publicado.",
            },
            {
                title: "Elige texto o logo",
                body: "El texto sirve para firmas y avisos de copyright, con el color que elijas. Un logo en PNG con transparencia queda mejor integrado que uno con fondo sólido.",
            },
            {
                title: "Ajusta posición y opacidad",
                body: "Elige una de las cuatro esquinas, el centro o mosaico, y gira la marca hasta 45° a cada lado. Entre 30% y 50% de opacidad suele ser el rango útil: visible pero sin tapar.",
            },
            {
                title: "Descarga",
                body: "Sale a tamaño completo y en el formato del original: PNG, JPG o WebP. GIF y BMP salen en PNG. En JPG y WebP puedes elegir la calidad.",
            },
        ],
        useCases: [
            {
                title: "Proteger fotografía propia",
                body: "Firmar las imágenes antes de publicarlas en redes o portafolios, para que el crédito viaje con la foto aunque la compartan sin mencionarte.",
            },
            {
                title: "Documentos con aviso",
                body: "Marcar un PDF exportado como imagen con BORRADOR o CONFIDENCIAL, para que nadie lo confunda con la versión final.",
            },
            {
                title: "Muestras para clientes",
                body: "Enviar previsualizaciones marcadas antes del pago, y entregar la versión limpia una vez cerrado el trabajo.",
            },
        ],
        faq: [
            {
                question: "¿Dónde conviene poner la marca de agua?",
                answer: "Depende de qué priorices. En una esquina es discreta pero se recorta en segundos. Sobre el centro del sujeto es muy difícil de quitar pero estropea la imagen. Un patrón repetido a baja opacidad es el término medio más usado en material profesional.",
            },
            {
                question: "¿Se puede quitar una marca de agua?",
                answer: "Con esfuerzo, sí: existen herramientas de relleno generativo que la eliminan con resultados aceptables. Una marca de agua disuade el uso casual y deja rastro del origen, pero no es una protección real contra alguien decidido.",
            },
            {
                question: "¿Qué opacidad conviene usar?",
                answer: "Entre 30% y 50% en la mayoría de los casos. Por debajo del 20% deja de leerse tras una compresión fuerte de la red social; por encima del 60% compite con la imagen y arruina la composición que estás intentando mostrar.",
            },
            {
                question: "¿Se sube mi imagen a algún servidor?",
                answer: "No. La marca se aplica en tu navegador mediante la API Canvas y ni la imagen base ni el logo salen de tu equipo. Es lo que permite marcar material inédito o de clientes sin entregarlo a un tercero primero.",
            },
            {
                question: "¿La marca cambia de tamaño según la foto?",
                answer: "Se mantiene en proporción: el tamaño del texto, la escala del logo y el espaciado del mosaico van en porcentaje del ancho de la imagen. La vista previa es reducida, pero la descarga usa la imagen original completa con la misma composición.",
            },
        ],
    },

    "paleta-colores": {
        intro:
            "Sacar los colores de una imagen a ojo produce valores aproximados que nunca terminan de encajar. Este extractor analiza la imagen y devuelve los colores dominantes en HEX, RGB y HSL, listos para copiar a CSS o a una herramienta de diseño. Sirve para construir una paleta a partir de una fotografía, o para recuperar los colores de una marca a partir de su logo (cada uno es el promedio de tonos muy parecidos, así que puede diferir en unas pocas unidades).",
        steps: [
            {
                title: "Carga la imagen",
                body: "Funciona con fotografías, logos y capturas. Cuantos más colores distintos tenga, más interesante resulta la paleta extraída.",
            },
            {
                title: "Revisa los colores dominantes",
                body: "Se ordenan por presencia en la imagen. El primero no siempre es el que uno percibe como principal: los fondos ocupan mucha superficie.",
            },
            {
                title: "Copia en el formato que necesites",
                body: "HEX para CSS, RGB si vas a manipular transparencia, HSL si quieres generar variantes más claras o más oscuras de forma controlada.",
            },
        ],
        useCases: [
            {
                title: "Paleta a partir de una foto",
                body: "Construir el esquema de color de una web o una presentación desde una imagen de referencia, en vez de elegir colores sueltos que luego no combinan.",
            },
            {
                title: "Recuperar colores de marca",
                body: "Cuando existe el logo pero no el manual de marca, extraer sus valores evita elegir a ojo un azul parecido que se nota distinto al lado del original.",
            },
            {
                title: "Ajustar interfaces a una imagen",
                body: "Hacer que botones y acentos de una interfaz combinen con la fotografía de fondo, usando colores que ya están presentes en ella.",
            },
        ],
        faq: [
            {
                question: "¿Qué formato de color conviene usar en CSS?",
                answer: "HEX es el más compacto y el más común. HSL resulta más útil cuando necesitas variantes: subir o bajar la luminosidad de un color es cambiar un número, mientras que en HEX exige recalcular los tres canales a mano.",
            },
            {
                question: "¿Por qué el color dominante no es el que yo veo como principal?",
                answer: "Porque la extracción mide superficie ocupada, no protagonismo visual. Un fondo neutro que cubre el 60% de la imagen sale primero aunque el ojo se fije en el sujeto. Los colores siguientes de la lista suelen ser los que buscas.",
            },
            {
                question: "¿Cuántos colores debería tener una paleta?",
                answer: "Entre tres y cinco para una interfaz: un color principal, uno de acento y dos o tres neutros. Más de eso complica mantener la coherencia, y las paletas amplias tienden a usarse mal cuando el proyecto crece.",
            },
            {
                question: "¿Se sube mi imagen a algún servidor?",
                answer: "No. El análisis lee los píxeles con la API Canvas del navegador y la imagen no se transmite. Puedes extraer colores de material confidencial o de un logo aún no publicado sin exponerlo.",
            },
        ],
    },

    favicon: {
        intro:
            "El favicon dejó de ser un solo archivo hace años: un navegador, un celular y una app instalada piden tamaños distintos, y si falta uno el icono sale borroso o en blanco. Este generador produce ocho PNG, de 16 a 512 píxeles, un favicon.ico con 16, 32 y 48 píxeles dentro y un site.webmanifest, y lo entrega todo en un ZIP junto con las etiquetas HTML que hay que pegar. La imagen se procesa en tu navegador.",
        steps: [
            {
                title: "Sube la imagen de origen",
                body: "Cuadrada y de al menos 512 píxeles. Si no es cuadrada, se encaja sin deformarse. Los tamaños pequeños se generan reduciendo, así que partir de algo grande evita bordes sucios.",
            },
            {
                title: "Ajusta margen y fondo",
                body: "Mira sobre todo el tamaño de 16 píxeles: un logo con detalle fino se vuelve ahí una mancha. El margen interior va de 0 a 30%, y el fondo puede ser transparente o de un color.",
            },
            {
                title: "Completa el manifest",
                body: "El nombre de la app, el nombre corto y el color del tema van al site.webmanifest y a la etiqueta theme-color. El nombre corto es el que aparece bajo el icono en el celular.",
            },
            {
                title: "Descarga el ZIP",
                body: "Trae los ocho PNG, favicon.ico, site.webmanifest y las etiquetas HTML. Los archivos van en la raíz del sitio y las etiquetas dentro del head. Cada tamaño también se baja por separado.",
            },
        ],
        useCases: [
            {
                title: "Lanzar un sitio nuevo",
                body: "Resolver de una vez todos los tamaños en vez de descubrir meses después que el icono sale en blanco al guardar la web en un iPhone.",
            },
            {
                title: "Apps instalables",
                body: "Una PWA necesita iconos de 192 y 512 píxeles declarados en el manifiesto, o el sistema operativo usa una captura genérica de la página.",
            },
            {
                title: "Actualizar tras un rediseño",
                body: "Regenerar el juego completo cuando cambia el logo, para que no queden tamaños antiguos mezclados con los nuevos.",
            },
        ],
        faq: [
            {
                question: "¿Qué tamaños de favicon hacen falta?",
                answer: "Los imprescindibles son 16 y 32 píxeles para la pestaña, 180 para el icono de iOS, y 192 y 512 para instalación como aplicación. Un solo archivo de 32 funciona a medias: en móvil y en accesos directos el sistema acaba usando una imagen borrosa.",
            },
            {
                question: "¿Sigue haciendo falta el archivo .ico?",
                answer: "Cada vez menos, pero conviene incluirlo, y el ZIP lo trae con 16, 32 y 48 píxeles dentro. Los navegadores modernos prefieren PNG declarados en el HTML, aunque algunos aún buscan favicon.ico en la raíz por defecto, y ciertos lectores de feeds y herramientas antiguas solo entienden ese formato.",
            },
            {
                question: "¿Por qué mi favicon se ve borroso?",
                answer: "Casi siempre porque el navegador está escalando un tamaño que no coincide con el que necesita. Servir cada tamaño exacto en lugar de dejar que el navegador reduzca uno grande resuelve el problema de inmediato.",
            },
            {
                question: "¿Por qué no cambia mi favicon tras actualizarlo?",
                answer: "Porque los navegadores lo cachean de forma muy agresiva, a veces durante días. Forzar una recarga completa suele bastar; si no, cambiar el nombre del archivo o añadirle un parámetro de versión en la etiqueta obliga a volver a pedirlo.",
            },
            {
                question: "¿Por qué el icono de Apple sale con fondo?",
                answer: "Porque iPhone y iPad no respetan la transparencia del apple-touch-icon: la pintan de negro. Por eso ese icono de 180 píxeles sale siempre opaco, con el color que elijas, aunque el resto de los tamaños quede transparente.",
            },
        ],
    },

    "convertir-ico": {
        intro:
            "El formato ICO es un contenedor: un solo archivo que guarda varias resoluciones del mismo icono, para que Windows y los navegadores elijan la que necesitan. Este conversor toma un PNG, JPG o WebP y lo empaqueta como .ico con los tamaños habituales, en el navegador y sin subir nada. Es la pieza que falta cuando un sistema pide específicamente ese formato.",
        steps: [
            {
                title: "Sube la imagen",
                body: "Cuadrada da mejor resultado. Una imagen rectangular se encaja sin deformarse y quedan márgenes transparentes a los lados.",
            },
            {
                title: "Convierte",
                body: "El archivo resultante contiene varias resoluciones. Ese es justamente el punto del formato: un archivo que sirve para todos los contextos.",
            },
            {
                title: "Colócalo en la raíz",
                body: "Como favicon.ico en el directorio raíz del sitio. Muchos navegadores lo buscan ahí por defecto aunque no lo declares en el HTML.",
            },
        ],
        useCases: [
            {
                title: "Favicon clásico",
                body: "Cubrir el archivo que los navegadores piden por defecto, además de los PNG modernos declarados en las etiquetas del head.",
            },
            {
                title: "Iconos de aplicaciones Windows",
                body: "Los ejecutables y accesos directos de Windows usan ICO. Convertir un logo existente evita tener que rehacerlo en un editor de iconos.",
            },
            {
                title: "Compatibilidad con software antiguo",
                body: "Lectores de feeds, gestores de marcadores y herramientas de escritorio que solo reconocen ICO y ignoran los PNG declarados.",
            },
        ],
        faq: [
            {
                question: "¿Qué diferencia hay entre ICO y PNG para un favicon?",
                answer: "ICO es un contenedor con varias resoluciones dentro de un solo archivo; PNG es una sola imagen de un tamaño. Los navegadores modernos prefieren PNG declarados explícitamente, pero ICO sigue siendo el que buscan por defecto en la raíz del sitio.",
            },
            {
                question: "¿El ICO admite transparencia?",
                answer: "Sí, cuando se genera a partir de un PNG con canal alfa. Si conviertes desde un JPG no habrá transparencia, porque ese formato no la soporta y el fondo llega ya aplanado a un color sólido.",
            },
            {
                question: "¿Qué tamaño debe tener la imagen de origen?",
                answer: "Al menos 256 píxeles de lado, y cuadrada. Los tamaños menores se generan reduciendo, así que partir de algo grande da bordes limpios. Ampliar una imagen pequeña antes de convertir no mejora nada: los detalles no existen.",
            },
            {
                question: "¿Se sube mi imagen a algún servidor?",
                answer: "No. La conversión se hace en el navegador y el archivo no se transmite en ningún momento. Puedes convertir el logo de un proyecto que aún no se ha anunciado sin que pase por infraestructura de terceros.",
            },
        ],
    },
    ascii: {
        intro:
            "El arte ASCII convierte una imagen en texto: cada zona de la foto se reemplaza por el carácter cuya densidad visual se parece a ese nivel de brillo. Esta herramienta lo hace con una foto o con tu cámara en vivo, usando letras, bloques, puntos braille o los caracteres que tú elijas, en un color o en los de la foto. Se exporta como PNG, texto, HTML o con códigos de color para la terminal. Sirve para un README, una firma en texto plano y por el gusto de verse hecho de letras.",
        steps: [
            {
                title: "Carga una imagen o enciende la cámara",
                body: "JPG, PNG, GIF, WebP o BMP de hasta 10 MB. Con la cámara el dibujo se mueve contigo y «Congelar» deja quieto el cuadro que te guste. Las imágenes con un sujeto claro funcionan mejor que las planas.",
            },
            {
                title: "Elige las columnas y el estilo",
                body: "Las columnas, de 20 a 200, son la resolución: más columnas, más detalle y más texto. El estilo cambia el aspecto: estándar, detallado, bloques, simple, binario o tus propias letras. Braille es el más fino, con ocho puntos en cada carácter.",
            },
            {
                title: "Elige color y fondo",
                body: "Un solo color, los de la foto, o el verde y el ámbar de las pantallas antiguas. Si lo vas a pegar sobre blanco, elige fondo claro y el dibujo se da vuelta solo. Brillo, contraste y nitidez están en «Ajustar la imagen».",
            },
            {
                title: "Exporta",
                body: "Copia el texto o bájalo en TXT para un README. El PNG y el HTML salen tal como se ven, con su color y su fondo. El archivo para terminal lleva los colores de la foto: se muestra con el comando cat.",
            },
        ],
        useCases: [
            {
                title: "Banners de proyecto",
                body: "Un logo en ASCII en el README o en la pantalla de inicio de una herramienta de consola, que es donde una imagen normal no se puede mostrar.",
            },
            {
                title: "Firmas y arte de terminal",
                body: "Decorar el mensaje del día de un servidor o una firma de correo en texto plano, donde solo caben caracteres.",
            },
            {
                title: "Compartir imágenes como texto",
                body: "Pasar una imagen por un canal que solo acepta texto, como algunos chats de terminal o sistemas antiguos, convirtiéndola en caracteres.",
            },
        ],
        faq: [
            {
                question: "¿Qué imágenes quedan bien en ASCII?",
                answer: "Las de contraste alto y un sujeto bien definido: un logo, un rostro, una silueta clara. Las fotografías planas, con muchos tonos medios y sin un foco evidente, se convierten en una masa uniforme de caracteres donde no se distingue nada.",
            },
            {
                question: "¿Por qué se ve descuadrado al pegarlo?",
                answer: "Porque el arte ASCII solo se alinea en una fuente monoespaciada, donde todos los caracteres ocupan el mismo ancho. En una fuente normal cada letra mide distinto y la imagen se deforma. Para publicarlo fuera de una terminal, expórtalo como PNG o HTML.",
            },
            {
                question: "¿Qué significa el ancho en caracteres?",
                answer: "Es cuántas columnas de texto tendrá el resultado, y equivale a su resolución. Más ancho da más detalle pero produce bloques enormes de texto. Para una terminal estándar, entre 80 y 120 columnas es el rango que se ve completo sin cortarse.",
            },
            {
                question: "¿Por qué el braille se ve con más detalle?",
                answer: "Porque cada carácter braille tiene una cuadrícula de 2 por 4 puntos, y cada punto se prende o se apaga por separado. Donde una letra muestra un solo tono, el braille dibuja ocho puntos. Los medios tonos se logran repartiendo el error de cada punto entre sus vecinos, igual que en un diario impreso.",
            },
            {
                question: "¿Se sube mi imagen o lo que ve la cámara?",
                answer: "No. La conversión lee los píxeles en tu navegador y nada se transmite, tampoco el video. La cámara se enciende solo cuando la pides, no se graba y se suelta al apagarla o al salir de la página.",
            },
            {
                question: "¿Puedo conservar los colores de la foto?",
                answer: "Sí. En Color elige «Los de la foto» y cada carácter toma el color de su zona. Se ve en la vista previa, en el PNG, en el HTML y en el archivo para terminal; el TXT y el texto copiado son solo caracteres, porque el texto plano no guarda color.",
            },
        ],
    },

    "banner-ascii": {
        intro:
            "Un banner ASCII es texto grande dibujado con caracteres, del tipo que aparece al conectarse a un servidor o al arrancar una herramienta de consola. Este generador convierte una palabra en ese texto ampliado usando distintas tipografías de caracteres, y lo exporta listo para un mensaje del día, un banner SSH o la cabecera de un script. A diferencia del arte ASCII, parte de texto, no de una imagen.",
        steps: [
            {
                title: "Escribe el texto",
                body: "Las palabras cortas funcionan mejor. Un texto largo produce un banner tan ancho que se corta en la mayoría de las terminales.",
            },
            {
                title: "Elige la tipografía",
                body: "Hay cinco: Standard (al estilo de FIGlet), Banner (bloques ██), Small (de tres líneas), Block y Mini (cada letra en un recuadro). La legibilidad cambia mucho: algunas quedan bien con una palabra y se vuelven ilegibles con otra.",
            },
            {
                title: "Exporta",
                body: "Como texto para pegar en un script, o como archivo de configuración listo para el mensaje del día del servidor.",
            },
        ],
        useCases: [
            {
                title: "Mensaje del día de un servidor",
                body: "El texto que aparece al entrar por SSH. Un banner con el nombre del servidor ayuda a no equivocarse de máquina antes de ejecutar un comando.",
            },
            {
                title: "Cabeceras de scripts",
                body: "Un banner al inicio de la salida de un script deja claro qué se está ejecutando cuando hay varios corriendo en la misma terminal.",
            },
            {
                title: "Pantallas de inicio de herramientas CLI",
                body: "El banner que muestra una herramienta de línea de comandos al arrancar, que es su equivalente a un logotipo.",
            },
        ],
        faq: [
            {
                question: "¿En qué se diferencia de convertir una imagen a ASCII?",
                answer: "Este parte de texto y lo dibuja en grande con caracteres; el arte ASCII parte de una imagen y la reconstruye con caracteres según su brillo. Uno sirve para títulos y banners legibles; el otro para representar fotos o logos como texto.",
            },
            {
                question: "¿Cómo pongo un banner en el mensaje de bienvenida de SSH?",
                answer: "Se coloca el texto del banner en el archivo del mensaje del día del sistema, normalmente /etc/motd, o se referencia desde la configuración del servidor SSH. La herramienta exporta el contenido ya listo para pegar en ese archivo.",
            },
            {
                question: "¿Por qué mi banner se ve cortado?",
                answer: "Porque es más ancho que la terminal. Cada tipografía tiene su propio ancho por carácter, y una palabra larga en una fuente grande supera fácilmente las 80 columnas estándar. Usa texto más corto o una tipografía más estrecha.",
            },
            {
                question: "¿Puedo usar acentos y eñes en el banner?",
                answer: "Depende de la tipografía: muchas de las clásicas solo definen el alfabeto inglés básico. Aquí las tildes y la ñ salen como su letra base (Ñ → N) y la herramienta avisa qué signos no dibuja la fuente elegida.",
            },
        ],
    },

    esteganografia: {
        intro:
            "La esteganografía esconde un mensaje a plena vista, sin que se note que hay algo escondido. Esta herramienta oculta texto entre los emojis de un portador usando caracteres Unicode invisibles: se ve normal, pero arrastra el mensaje. No es cifrado: quien sepa dónde mirar lo recupera. El modo Detectar hace lo contrario con cualquier texto: encuentra espacios de ancho cero, controles bidi y etiquetas Unicode, muestra lo que esconden y entrega una copia limpia.",
        steps: [
            {
                title: "Elige el portador",
                body: "Uno o varios emojis, o una frase corta. El mensaje se reparte entre sus caracteres sin partir los emojis compuestos; si el portador es un solo emoji, va después de él.",
            },
            {
                title: "Escribe el mensaje",
                body: "Cada byte se escribe con 8 caracteres invisibles, más una marca al inicio: una letra sin tilde ocupa 8 y una con tilde, 16. El resultado se copia y se pega como cualquier texto.",
            },
            {
                title: "Para leer, pega y decodifica",
                body: "El destinatario pega el texto aquí en modo Decodificar y recupera el mensaje oculto. Sin la herramienta, el mensaje pasa inadvertido.",
            },
            {
                title: "Revisa textos sospechosos",
                body: "En Detectar, pega un correo, un mensaje o un prompt. Verás cuántos invisibles hay, en qué línea y columna, qué texto esconden las etiquetas, y podrás copiar el texto limpio.",
            },
        ],
        useCases: [
            {
                title: "Curiosidad y juegos",
                body: "Mandar un mensaje escondido en un emoji por diversión, o montar la pista de una búsqueda del tesoro que solo se revela con la herramienta correcta.",
            },
            {
                title: "Revisar un prompt antes de usarlo",
                body: "Las etiquetas Unicode pueden llevar instrucciones que no ves y que algunos asistentes de IA sí leen. Detectar las muestra y entrega el texto sin ellas.",
            },
            {
                title: "Marcar texto de forma invisible",
                body: "Insertar una marca imperceptible en un texto para reconocer después de dónde salió una copia, sin que la marca sea visible al leer.",
            },
            {
                title: "Demostrar cómo funciona la ocultación",
                body: "Enseñar de forma concreta la diferencia entre esconder un mensaje y cifrarlo, que en abstracto se confunden constantemente.",
            },
        ],
        faq: [
            {
                question: "¿La esteganografía es lo mismo que el cifrado?",
                answer: "No. El cifrado hace un mensaje ilegible pero visible: se nota que hay algo protegido. La esteganografía lo esconde para que nadie sospeche que existe, pero quien lo encuentra lo lee tal cual. Para secretos de verdad se combinan: cifrar primero y luego ocultar.",
            },
            {
                question: "¿El mensaje oculto sobrevive al copiar y pegar?",
                answer: "En general sí, porque los caracteres invisibles viajan como parte del texto. Pero algunas plataformas limpian los caracteres Unicode no estándar al pegar, y ahí el mensaje se pierde. Conviene probar en el canal concreto antes de confiarle algo importante.",
            },
            {
                question: "¿Alguien puede darse cuenta de que hay un mensaje oculto?",
                answer: "A simple vista no, pero no es indetectable: el texto ocupa más caracteres de los que aparenta, y el modo Detectar de esta misma herramienta lo encuentra. Es ocultación frente a un observador casual, no frente a un análisis.",
            },
            {
                question: "¿Se envía mi mensaje a algún servidor?",
                answer: "No. Codificar, decodificar y detectar ocurren en tu navegador, así que el texto nunca se transmite. Todo el proceso es local, lo que importa precisamente cuando el punto es que el mensaje no quede registrado en ningún lado.",
            },
            {
                question: "¿Qué caracteres invisibles detecta?",
                answer: "Espacios de ancho cero, controles de dirección bidi (los del ataque Trojan Source), selectores de variación sueltos y etiquetas Unicode, que pueden esconder texto. No marca los invisibles que forman parte de un emoji compuesto ni los de uso normal en escrituras como el persa: esos se conservan en el texto limpio.",
            },
        ],
    },

    "esteganografia-imagen": {
        intro:
            "Una imagen se puede modificar tan poco que el ojo no lo nota pero los datos sí cambian. Esta herramienta esconde un mensaje dentro de una imagen con la técnica LSB: altera el último bit de cada color, el que menos peso tiene, para guardar texto. La imagen se ve idéntica y lleva el mensaje en su interior. Puedes cifrarlo con una contraseña y ver qué píxeles cambiaron. Todo ocurre en tu navegador.",
        steps: [
            {
                title: "Carga una imagen",
                body: "Sirve PNG, JPG o WebP, o el dibujo de ejemplo. El resultado siempre sale en PNG, que comprime sin pérdida: así los bits que se modifican sobreviven.",
            },
            {
                title: "Escribe el mensaje y, si quieres, una contraseña",
                body: "Caben tres bits por cada píxel opaco, y la herramienta dice cuánto ocupas. Con contraseña, el texto se cifra antes de esconderlo: quien lo encuentre no lo puede leer.",
            },
            {
                title: "Descarga el PNG y mándalo como documento",
                body: "Antes de entregarlo se vuelve a leer para comprobar que el mensaje está completo. Mándalo como archivo: al enviarlo como foto, WhatsApp e Instagram lo recomprimen y el mensaje se borra. Quien lo recibe elige «Leer» y lo carga.",
            },
        ],
        useCases: [
            {
                title: "Aprender cómo funciona la técnica LSB",
                body: "Ver de forma concreta que una imagen aparentemente intacta puede llevar datos escondidos, un concepto central en análisis forense y seguridad.",
            },
            {
                title: "Marcas invisibles",
                body: "Insertar un identificador imperceptible en una imagen para reconocer después de dónde salió una copia filtrada.",
            },
            {
                title: "Retos de seguridad y CTF",
                body: "La esteganografía en imágenes es un clásico de las competiciones de seguridad. Esta herramienta permite crear y resolver ese tipo de pruebas.",
            },
        ],
        faq: [
            {
                question: "¿Qué es la técnica LSB?",
                answer: "LSB significa bit menos significativo: el último bit de cada valor de color, el que menos afecta al tono. Cambiarlo altera el color de forma imperceptible, así que se puede usar ese bit de cada píxel para almacenar el mensaje sin que la imagen se vea distinta.",
            },
            {
                question: "¿Por qué tiene que ser PNG y no JPG?",
                answer: "Porque PNG comprime sin pérdida y conserva cada bit exactamente. JPG comprime con pérdida y recalcula los píxeles al guardar, lo que destruye los bits modificados y con ellos el mensaje. Un JPG con esteganografía LSB no sobrevive a un solo guardado.",
            },
            {
                question: "¿Se nota que la imagen fue modificada?",
                answer: "A simple vista no: los cambios son de un bit por canal, invisibles para el ojo. Pero un análisis estadístico de los bits menos significativos sí revela el patrón. Es ocultación frente a un observador casual, no frente a un examen forense dedicado.",
            },
            {
                question: "¿Qué tan segura es la contraseña?",
                answer: "El mensaje se cifra con AES de 256 bits y la clave sale de tu contraseña tras 600.000 vueltas de PBKDF2, la cantidad que recomienda OWASP. Eso hace lento probar contraseñas al azar, pero no salva a una corta o común: usa una frase larga y no la mandes por el mismo medio que la imagen. Si la olvidas, no hay forma de recuperar el mensaje.",
            },
            {
                question: "¿Cuánto texto cabe en una imagen?",
                answer: "Depende de sus dimensiones: cada píxel almacena unos pocos bits, así que una imagen grande esconde más. Cada píxel opaco guarda 3 bits: una imagen de 1000 × 1000 guarda unos 375.000 bytes. Las zonas transparentes no guardan datos. Si el mensaje no cabe, la herramienta lo avisa y no lo oculta a medias.",
            },
        ],
    },

    "reverse-shell": {
        intro:
            "Un reverse shell invierte la dirección de la conexión: en lugar de que tú entres a la máquina, es la máquina la que sale hacia ti, lo que sortea firewalls que bloquean conexiones entrantes pero permiten las salientes. Este generador arma el payload en Bash, Python, PHP, PowerShell y otros, con la IP y el puerto que indiques. Es una herramienta para pentesting autorizado y para practicar en entornos propios.",
        steps: [
            {
                title: "Indica IP y puerto",
                body: "Los de la máquina que va a escuchar, la tuya. El puerto tiene que estar abierto y a la escucha, o la conexión de vuelta no encuentra a nadie.",
            },
            {
                title: "Elige el lenguaje",
                body: "Según lo que haya disponible en la máquina objetivo. Bash y Python casi siempre están; PHP en servidores web; PowerShell en Windows.",
            },
            {
                title: "Pon el listener a la escucha",
                body: "En tu máquina, antes de lanzar el payload, con netcat o similar esperando en el puerto que indicaste. Si no escuchas primero, la conexión se pierde.",
            },
        ],
        useCases: [
            {
                title: "Pruebas de penetración autorizadas",
                body: "Confirmar que una vulnerabilidad permite ejecución remota, dentro de un encargo con permiso explícito y por escrito del dueño del sistema.",
            },
            {
                title: "Laboratorios y práctica",
                body: "Entrenar en máquinas de práctica y plataformas de CTF, donde el objetivo es precisamente aprender a obtener y detectar este tipo de acceso.",
            },
            {
                title: "Entender la defensa",
                body: "Conocer cómo se ve un reverse shell es lo que permite escribir reglas de detección: qué conexiones salientes vigilar y qué patrones marcan alarma.",
            },
        ],
        faq: [
            {
                question: "¿Es legal usar un reverse shell?",
                answer: "Solo contra sistemas propios o con permiso explícito y por escrito del dueño. Usarlo contra un sistema ajeno sin autorización es un delito informático en casi cualquier jurisdicción. La herramienta es para pentesting autorizado y laboratorios de práctica.",
            },
            {
                question: "¿Por qué se llama reverse, al revés?",
                answer: "Porque invierte quién inicia la conexión. En un acceso normal tú te conectas al servidor; en un reverse shell es el servidor el que se conecta a ti. Eso sortea los firewalls, que suelen bloquear conexiones entrantes pero dejan salir las salientes.",
            },
            {
                question: "¿Por qué mi reverse shell no conecta?",
                answer: "Las causas habituales: el listener no está a la escucha en tu máquina, el puerto está bloqueado por un firewall intermedio, o la IP indicada no es alcanzable desde el objetivo. Empieza confirmando que tu listener responde antes de revisar el resto.",
            },
            {
                question: "¿Cómo se detecta un reverse shell?",
                answer: "Vigilando conexiones salientes inesperadas: un servidor web que de pronto abre una conexión a una IP externa por un puerto raro es sospechoso. Las reglas de detección se centran en procesos que no deberían generar tráfico de red haciéndolo.",
            },
        ],
    },
    "unir-pdf": {
        intro:
            "Juntar documentos en un solo PDF es de las tareas más comunes y también de las que más datos personales mueven: liquidaciones, carnés, contratos. La mayoría de los sitios sube tus archivos a su servidor para unirlos. Aquí se unen en tu propio navegador, así que nadie más los ve, y además puedes mezclar PDF con fotos: cada foto entra como una página.",
        steps: [
            {
                title: "Agrega tus archivos",
                body: "Elige varios a la vez, o suéltalos en cualquier parte de la página. Sirven PDF, JPG, PNG, WebP y otras imágenes. Si un PDF tiene contraseña, te la pide.",
            },
            {
                title: "Ponlos en orden",
                body: "Arrastra cada archivo desde el asa, usa las flechas o deja que se ordenen por nombre. Se ve la primera página de cada uno para no confundirse.",
            },
            {
                title: "Une y descarga",
                body: "Elige el nombre y, si mezclaste escaneos de distintos tamaños, deja todas las hojas en carta. El PDF queda en tus descargas.",
            },
        ],
        useCases: [
            {
                title: "Postular a un trabajo o a un beneficio",
                body: "Muchos formularios aceptan un solo archivo. Aquí juntas currículum, certificados y carné en el orden que piden.",
            },
            {
                title: "Armar una rendición",
                body: "Las fotos de las boletas y la planilla en PDF quedan en un documento, una por página.",
            },
            {
                title: "Reunir un contrato y sus anexos",
                body: "El documento firmado, los anexos y los respaldos viajan juntos y no se pierde ninguno.",
            },
        ],
        faq: [
            {
                question: "¿Se sube mi archivo a algún servidor?",
                answer: "No. El archivo se abre y se arma dentro de tu navegador, así que no sale de tu equipo. Puedes comprobarlo: carga la página, corta internet y verás que sigue funcionando con los PDF que abras.",
            },
            {
                question: "¿Cuántos PDF puedo unir?",
                answer: "No hay un número fijo. El límite es la memoria de tu equipo: cada archivo puede pesar hasta 150 MB, y un teléfono modesto une sin problemas documentos de cientos de páginas.",
            },
            {
                question: "¿Se pierde calidad?",
                answer: "No. Las páginas se copian tal como están, con su texto y sus letras. Las fotos en JPG que ya vienen derechas también entran sin volver a comprimirse.",
            },
            {
                question: "¿Sirve con un PDF que tiene contraseña?",
                answer: "Sí, si la sabes. La herramienta la pide para abrir el archivo, no la guarda y el PDF que sale queda sin contraseña. Los que solo traen restricciones de impresión o copia se abren sin pedir nada.",
            },
        ],
    },
    "organizar-pdf": {
        intro:
            "Un escaneo con hojas al revés, un documento de cuarenta páginas del que solo te piden tres o un PDF que hay que repartir entre varias personas: todo eso se arregla viendo las páginas sobre la mesa. Aquí aparecen en chico, las mueves, giras o quitas, y bajas el resultado completo, un extracto o varios archivos separados.",
        steps: [
            {
                title: "Abre el PDF",
                body: "Cada página aparece dibujada con su número original, que no cambia aunque la muevas. Así siempre sabes cuál es cuál.",
            },
            {
                title: "Arregla lo que haga falta",
                body: "Arrastra para reordenar, gira una sola o todas, quita las que sobran. Si te equivocas, «Deshacer» vuelve atrás hasta 50 pasos.",
            },
            {
                title: "Elige qué bajar",
                body: "El documento completo, solo lo marcado (también por número, como 1-3, 7) o un PDF cada tantas páginas, todos en un ZIP.",
            },
        ],
        useCases: [
            {
                title: "Enderezar un escaneo",
                body: "Las hojas que salieron de lado o al revés se giran y quedan así para siempre, no solo en la vista.",
            },
            {
                title: "Mandar solo lo que piden",
                body: "De un informe largo sacas las tres páginas que importan y el resto no viaja.",
            },
            {
                title: "Repartir documentos",
                body: "Un PDF con una liquidación por hoja se separa en un archivo por persona.",
            },
        ],
        faq: [
            {
                question: "¿Se sube mi archivo a algún servidor?",
                answer: "No. El archivo se abre y se arma dentro de tu navegador, así que no sale de tu equipo. Puedes comprobarlo: carga la página, corta internet y verás que sigue funcionando con los PDF que abras.",
            },
            {
                question: "¿Qué pasa con el archivo original?",
                answer: "Nada. La herramienta trabaja sobre una copia y descarga un archivo nuevo, con «ordenado» o «extracto» en el nombre.",
            },
            {
                question: "¿Puedo separar un PDF en una página por archivo?",
                answer: "Sí: elige «Separado» y deja un 1 en «cada tantas páginas». Bajan todos en un ZIP, numerados para que queden en orden.",
            },
            {
                question: "¿Sirve con un PDF que tiene contraseña?",
                answer: "Sí, si la sabes. La herramienta la pide para abrir el archivo, no la guarda y el PDF que sale queda sin contraseña. Los que solo traen restricciones de impresión o copia se abren sin pedir nada.",
            },
        ],
    },
    "comprimir-pdf": {
        intro:
            "Un PDF pesa casi siempre por sus imágenes. Muchos compresores toman el camino corto: convierten cada página en una foto, y con eso el texto deja de poder buscarse, copiarse o leerse con un lector de pantalla. Este entra al documento, achica solo las imágenes que lo justifican y deja lo demás como estaba.",
        steps: [
            {
                title: "Abre el PDF",
                body: "Se comprime de inmediato en el nivel medio, que sirve para la mayoría de los correos y formularios.",
            },
            {
                title: "Compara",
                body: "La primera página se ve antes y después, con el peso de cada una. Cambia entre poco, medio y mucho para quedarte con lo que aguanta.",
            },
            {
                title: "Descarga",
                body: "Si el archivo ya estaba ajustado, la herramienta lo dice y no te entrega uno peor.",
            },
        ],
        useCases: [
            {
                title: "Subir a un trámite con límite",
                body: "Muchos portales públicos aceptan hasta 5 o 10 MB. Un escaneo de 30 suele quedar bajo eso en nivel medio.",
            },
            {
                title: "Mandar por correo",
                body: "Un informe con fotos deja de rebotar por el tamaño de los adjuntos.",
            },
            {
                title: "Guardar respaldos",
                body: "Años de documentos escaneados ocupan una fracción y se siguen pudiendo buscar.",
            },
        ],
        faq: [
            {
                question: "¿Se sube mi archivo a algún servidor?",
                answer: "No. El archivo se abre y se arma dentro de tu navegador, así que no sale de tu equipo. Puedes comprobarlo: carga la página, corta internet y verás que sigue funcionando con los PDF que abras.",
            },
            {
                question: "¿Por qué mi PDF casi no bajó?",
                answer: "Porque no tiene imágenes grandes o ya venía comprimido. Un documento solo de texto pesa poco y no hay de dónde sacar. En ese caso la herramienta entrega el mismo archivo.",
            },
            {
                question: "¿Se pierde calidad?",
                answer: "En las imágenes, un poco, según el nivel. El texto y los dibujos hechos con líneas no se tocan: se ven igual al ampliar.",
            },
            {
                question: "¿Toca las firmas digitales?",
                answer: "Cualquier cambio en un PDF con firma electrónica avanzada la invalida, y comprimir es un cambio. Si el documento lleva una, manda el original.",
            },
        ],
    },
    "editar-word": {
        intro:
            "Llega un Word y el equipo que tienes a mano no trae Office. Aquí lo abres, lo corriges y lo guardas otra vez como Word, con sus estilos, tablas, imágenes y encabezados. El documento no se sube: todo pasa en tu navegador.",
        steps: [
            {
                title: "Abre el documento",
                body: "Elige un .docx o suéltalo en la página. Si no tienes uno, empieza en blanco en una hoja carta.",
            },
            {
                title: "Escribe",
                body: "Cambia textos, estilos, listas, tablas e imágenes. En el teléfono el texto se acomoda al ancho de la pantalla.",
            },
            {
                title: "Guarda",
                body: "Sale un .docx que abre Word, o un PDF. Antes de entregártelo se vuelve a abrir y se revisa que diga lo mismo que ves.",
            },
        ],
        useCases: [
            {
                title: "Un computador prestado",
                body: "Corregir una carta o un informe sin instalar programas ni entrar con tu cuenta.",
            },
            {
                title: "El currículum, desde el teléfono",
                body: "Cambias una línea, lo pasas a PDF y lo mandas sin esperar a llegar a la casa.",
            },
            {
                title: "Documentos que no deberían andar dando vueltas",
                body: "Un contrato o un informe médico se corrige sin dejar una copia en el servicio de otro.",
            },
        ],
        faq: [
            {
                question: "¿Se sube mi documento a algún servidor?",
                answer: "No. Se abre, se cambia y se guarda dentro de tu navegador. La página además tiene prohibido pedir cosas a otros sitios, así que ni siquiera una imagen enlazada dentro del documento avisa que lo abriste.",
            },
            {
                question: "¿Qué pasa si se cierra la pestaña?",
                answer: "Mientras escribes queda un borrador en ese navegador. Al volver, la página te ofrece seguir donde ibas. Se borra cuando guardas el archivo o cuando lo descartas; en una ventana privada no se conserva.",
            },
            {
                question: "¿Se ve igual que en Word?",
                answer: "Muy parecido, no idéntico. Si el documento usa una letra que tu equipo no tiene, se muestra con otra de medidas similares y al guardar conserva la original. Los que traen partes que aquí no se pueden cambiar sin dañarlas se abren solo para leer.",
            },
            {
                question: "¿Qué archivos abre?",
                answer: "Los .docx, el formato de Word desde 2007, de hasta 200 páginas. Un .doc antiguo hay que guardarlo antes como .docx, y a uno con contraseña hay que quitársela en Word.",
            },
        ],
    },
    "firmar-pdf": {
        intro:
            "Imprimir, firmar, escanear y volver a mandar: cuatro pasos para una firma. Aquí pones la tuya directo sobre el PDF, dibujada con el dedo o el mouse, escrita o tomada de una foto de tu firma en papel. El documento no sale de tu equipo, algo que importa cuando es un contrato.",
        steps: [
            {
                title: "Abre el documento",
                body: "Recorre las páginas hasta donde va la firma.",
            },
            {
                title: "Haz tu firma",
                body: "Dibújala, escribe tu nombre o elige una foto de tu firma en una hoja blanca: el papel se vuelve transparente aunque tenga sombras.",
            },
            {
                title: "Ponla y descarga",
                body: "Arrástrala a su lugar y cambia el tamaño desde la esquina. Puedes repetirla en otras páginas y agregar la fecha.",
            },
        ],
        useCases: [
            {
                title: "Autorizaciones y contratos simples",
                body: "Un permiso del colegio, un arriendo entre particulares o una orden de compra, sin pasar por la impresora.",
            },
            {
                title: "Cotizaciones aceptadas",
                body: "Quien recibe la propuesta la firma desde el teléfono y la devuelve en el mismo minuto.",
            },
            {
                title: "Documentos escaneados",
                body: "Funciona también con páginas giradas, como las que entregan muchos escáneres: la firma queda derecha.",
            },
        ],
        faq: [
            {
                question: "¿Se sube mi archivo a algún servidor?",
                answer: "No. El archivo se abre y se arma dentro de tu navegador, así que no sale de tu equipo. Puedes comprobarlo: carga la página, corta internet y verás que sigue funcionando con los PDF que abras.",
            },
            {
                question: "¿Tiene validez legal?",
                answer: "En Chile la ley 19.799 reconoce la firma electrónica simple, y una firma puesta así lo es: sirve como prueba de que aceptaste. Los documentos que exigen firma avanzada, como algunos trámites públicos, necesitan una emitida por un prestador acreditado.",
            },
            {
                question: "¿Alguien más puede sacar mi firma del PDF?",
                answer: "Quien recibe un documento firmado puede copiar la imagen, igual que con uno en papel. No publiques documentos firmados en sitios abiertos.",
            },
            {
                question: "¿Sirve con un PDF que tiene contraseña?",
                answer: "Sí, si la sabes. La herramienta la pide para abrir el archivo, no la guarda y el PDF que sale queda sin contraseña. Los que solo traen restricciones de impresión o copia se abren sin pedir nada.",
            },
        ],
    },
    "imagenes-a-pdf": {
        intro:
            "Sacarle una foto a un documento es fácil; mandarla como corresponde, no tanto. Aquí tus fotos quedan en un PDF ordenado, una por página, en una hoja de tamaño real. El oficio es el que se usa en Chile, de 216 por 330 milímetros, que no es el «legal» que traen los programas de Estados Unidos.",
        steps: [
            {
                title: "Elige las imágenes",
                body: "JPG, PNG, WebP, AVIF o GIF, varias a la vez. Las fotos del teléfono entran derechas, aunque las hayas tomado de lado.",
            },
            {
                title: "Ordena y gira",
                body: "Se ven sobre la hoja tal como van a salir. Arrastra para cambiar el orden y gira la que haga falta.",
            },
            {
                title: "Elige la hoja y baja",
                body: "Carta, oficio, A4 o del tamaño de la foto, con o sin margen. La hoja se acuesta sola si la imagen es apaisada.",
            },
        ],
        useCases: [
            {
                title: "Mandar un documento fotografiado",
                body: "El carné por los dos lados, un certificado o una boleta, listos para adjuntar.",
            },
            {
                title: "Entregar tareas",
                body: "Las hojas del cuaderno en un solo archivo, en orden, en vez de diez fotos sueltas.",
            },
            {
                title: "Armar un catálogo simple",
                body: "Una foto por página, del mismo tamaño, para mostrar productos o trabajos.",
            },
        ],
        faq: [
            {
                question: "¿Se suben mis fotos a algún servidor?",
                answer: "No. Las fotos se leen y el PDF se arma dentro de tu navegador. Después de cargar la página puedes cortar internet y sigue funcionando.",
            },
            {
                question: "¿Se pierde calidad?",
                answer: "Un JPG que ya viene derecho entra al PDF tal cual, sin volver a comprimirse. Las fotos de más de 3.000 píxeles por lado se ajustan a esa medida, que alcanza para imprimir en carta.",
            },
            {
                question: "¿Qué diferencia hay entre oficio y legal?",
                answer: "El oficio chileno mide 216 × 330 mm y el «legal» de Estados Unidos, 216 × 356 mm. Si imprimes uno en el papel del otro, sobra o se corta un borde.",
            },
            {
                question: "¿Puedo juntar las fotos con un PDF que ya tengo?",
                answer: "Sí, con la herramienta «Unir PDF», que acepta documentos e imágenes en la misma lista.",
            },
        ],
    },
    "pdf-a-imagenes": {
        intro:
            "A veces hace falta una página como imagen: para una presentación, una red social o un sistema que no acepta PDF. Esta herramienta dibuja cada página con la resolución que elijas y la entrega en JPG, PNG o WebP. Al hacerlo en tu equipo, no hay espera de subida ni una copia tuya guardada en otro lado.",
        steps: [
            {
                title: "Abre el PDF",
                body: "Se ven todas las páginas. Si tiene contraseña, te la pide.",
            },
            {
                title: "Elige páginas, formato y resolución",
                body: "Vacío son todas; o escribe 1-3, 7. JPG pesa menos, PNG sirve para texto nítido y WebP para la web.",
            },
            {
                title: "Descarga",
                body: "Una página baja como imagen; varias, en un ZIP con los números en orden.",
            },
        ],
        useCases: [
            {
                title: "Poner una página en una presentación",
                body: "Un gráfico o una portada entra como imagen y se ve igual en todas partes.",
            },
            {
                title: "Publicar un afiche",
                body: "El PDF de la imprenta se convierte en una imagen lista para Instagram o WhatsApp.",
            },
            {
                title: "Subir a sistemas que no aceptan PDF",
                body: "Algunos formularios piden JPG: aquí lo tienes sin sacar una captura borrosa.",
            },
        ],
        faq: [
            {
                question: "¿Se sube mi archivo a algún servidor?",
                answer: "No. El archivo se abre y se arma dentro de tu navegador, así que no sale de tu equipo. Puedes comprobarlo: carga la página, corta internet y verás que sigue funcionando con los PDF que abras.",
            },
            {
                question: "¿Qué resolución elijo?",
                answer: "«Pantalla» (96 puntos por pulgada) para mandar por chat, «Buena» (150) para presentaciones y «Imprimir» (300) para papel. Mientras más alta, más pesa cada imagen.",
            },
            {
                question: "¿Por qué una página muy grande sale con menos resolución?",
                answer: "Los navegadores tienen un tope de tamaño para dibujar. Un plano en gran formato se ajusta a 16 millones de píxeles para que no salga en blanco.",
            },
            {
                question: "¿Sirve con un PDF que tiene contraseña?",
                answer: "Sí, si la sabes. La herramienta la pide para abrir el archivo, no la guarda y el PDF que sale queda sin contraseña. Los que solo traen restricciones de impresión o copia se abren sin pedir nada.",
            },
        ],
    },
    "imagen-a-texto": {
        intro:
            "Volver a tipear lo que ya está escrito en una foto es tiempo perdido. Esta herramienta reconoce las letras de una imagen o de un PDF escaneado y te entrega el texto para corregirlo y copiarlo. El lector corre completo en tu navegador, así que sirve también para documentos que no deberías subir a un servicio cualquiera.",
        steps: [
            {
                title: "Pon la imagen",
                body: "Elige una foto, suéltala o pega una captura con Ctrl V. También acepta PDF, página por página.",
            },
            {
                title: "Espera unos segundos",
                body: "La primera vez baja el lector, de unos 6 MB, que después queda guardado. Si el PDF ya traía el texto, se copia exacto y al tiro.",
            },
            {
                title: "Corrige y copia",
                body: "El resultado se puede editar ahí mismo, copiar o bajar en un archivo .txt.",
            },
        ],
        useCases: [
            {
                title: "Pasar un documento en papel a digital",
                body: "Cartas, resoluciones o recetas dejan de ser una foto y se pueden buscar.",
            },
            {
                title: "Copiar de una captura",
                body: "Un error de un programa o una diapositiva, sin escribirlo de nuevo.",
            },
            {
                title: "Citar un libro",
                body: "Una foto a la página y el párrafo queda listo para tu apunte.",
            },
        ],
        faq: [
            {
                question: "¿Se sube mi imagen a algún servidor?",
                answer: "No. Lo que se baja es el lector; tu imagen se procesa en tu equipo y no sale de ahí.",
            },
            {
                question: "¿Lee letra manuscrita?",
                answer: "Casi nada. Está hecho para letra impresa: documentos, libros, letreros y pantallas. Con manuscrita entrega errores.",
            },
            {
                question: "¿Cómo mejoro el resultado?",
                answer: "Saca la foto derecha, con buena luz y que el texto llene el cuadro. Las sombras y las hojas curvas son lo que más confunde al lector.",
            },
            {
                question: "¿Sirve para otros idiomas?",
                answer: "Está ajustado al español. Con textos en inglés suele acertar, pero revisa las palabras raras. No lee alfabetos distintos del nuestro.",
            },
        ],
    },
    "grabar-pantalla": {
        intro:
            "Explicar algo mostrándolo toma un minuto; escribirlo, media hora. Los navegadores ya saben grabar la pantalla, y esta herramienta usa eso y nada más: eliges qué compartir, hablas y al terminar el video está en tu equipo. No hay cuenta que crear, marca de agua ni cinco minutos de tope.",
        steps: [
            {
                title: "Elige qué grabar",
                body: "Marca si quieres tu voz y tu cámara. Al apretar «Grabar», el navegador te pregunta por la pestaña, la ventana o la pantalla completa.",
            },
            {
                title: "Muestra y explica",
                body: "Puedes pausar y seguir. La cámara va en una burbuja que flota sobre todo: para que salga en el video, comparte la pantalla completa.",
            },
            {
                title: "Revisa y descarga",
                body: "El video se ve ahí mismo antes de bajarlo, en MP4 cuando el navegador lo permite y si no, en WebM.",
            },
        ],
        useCases: [
            {
                title: "Reportar un error",
                body: "Mostrar cómo se llega a la falla ahorra diez correos de ida y vuelta.",
            },
            {
                title: "Dejar una explicación grabada",
                body: "Cómo se llena una planilla o se usa un sistema, para quien llegue después.",
            },
            {
                title: "Mandar un avance",
                body: "Un video corto del trabajo, con tu voz, en vez de una reunión.",
            },
        ],
        faq: [
            {
                question: "¿Se sube el video a algún servidor?",
                answer: "No. Se graba en la memoria de tu navegador y queda en tu equipo cuando lo descargas. Si cierras la pestaña sin bajarlo, se pierde; por eso te avisa antes.",
            },
            {
                question: "¿Funciona en el teléfono?",
                answer: "No: los navegadores de iPhone y Android no dejan grabar la pantalla. Los dos sistemas traen su propio grabador en los controles rápidos.",
            },
            {
                question: "¿Graba el sonido del computador?",
                answer: "Sí, si marcas esa casilla al compartir. En Chrome y Edge funciona con una pestaña en cualquier sistema; con la pantalla completa depende del sistema operativo.",
            },
            {
                question: "¿Cuánto puedo grabar?",
                answer: "No hay tope, pero el video vive en la memoria hasta que lo bajas: unos 40 MB por minuto como máximo. Para algo de más de una hora conviene cortarlo en partes.",
            },
        ],
    },
    "comparar-cv": {
        intro:
            "Un aviso mezcla lo que de verdad exige con lo que solo le gustaría encontrar. Esta herramienta lo separa, busca cada requisito en tu CV y muestra dónde está la prueba, qué quedó a medias y qué falta. No escribe por ti ni agrega nada: si tu CV no lo dice, te lo dice. El CV y el aviso se leen en tu equipo y se borran al cerrar la página.",
        steps: [
            { title: "Pega tu CV o abre el archivo", body: "PDF, Word o texto. Abajo se ve cuántos trabajos y años se leyeron; si algo no calza, corrige el texto." },
            { title: "Pega el aviso completo", body: "Con los títulos y las listas, tal como sale en el portal. Así se separa mejor lo excluyente de lo deseable." },
            { title: "Mira qué cubres", body: "Cada requisito dice si está en tu CV y de qué trabajo sale. Los que no se pueden comprobar quedan para que los revises tú." },
            { title: "Ajusta y vuelve a mirar", body: "Edita tu CV en la misma caja y el resultado cambia al momento. Cuando te guste, pasa los cambios a tu archivo." },
        ],
        useCases: [
            { title: "Decidir si postular", body: "Ver en un minuto si te falta un requisito excluyente o solo algo que prefieren." },
            { title: "Mostrar lo que ya sabes", body: "Encontrar lo que pide el aviso y que tienes escondido en un trabajo antiguo o en una lista." },
            { title: "Revisar tu PDF", body: "Comprobar que tu CV trae texto de verdad. Si es una imagen, un sistema de selección no lo puede leer." },
        ],
        faq: [
            { question: "¿Mi CV se sube a algún servidor?", answer: "No. Se lee en tu navegador, incluso el PDF, y no se guarda. Al cerrar la página se borra." },
            { question: "¿Es el mismo puntaje que ve la empresa?", answer: "No. Cada empresa usa su propio sistema y muchas revisan a mano. Esto te dice qué pide el aviso y qué muestra tu CV, que es lo que mira una persona." },
            { question: "¿Sirve para cualquier trabajo?", answer: "Los años, los estudios y los idiomas se comparan en cualquier aviso. Los conocimientos que reconoce por su nombre son más de cien, sobre todo de informática, datos, oficina, diseño e industria. En otros rubros te muestra las palabras que se repiten y tú decides." },
            { question: "¿Por qué dice que no reconoció mis trabajos?", answer: "Suele pasar cuando el período no está escrito en una línea, o cuando el PDF tiene columnas y el texto sale mezclado. Escribe cada período como «marzo 2022 – hoy» y pon títulos como Experiencia y Estudios." },
            { question: "¿Debo copiar las palabras del aviso?", answer: "Solo las que sean ciertas. Si el aviso dice «Power BI» y tú escribiste «tableros», usa el nombre del programa. Agregar algo que no sabes se nota en la entrevista." },
            { question: "¿Un aviso puede pedir edad, sexo o foto?", answer: "La Dirección del Trabajo considera una infracción exigir en un aviso la edad, el sexo, el estado civil o la apariencia, entre otras cosas. Si el aviso lo hace, la herramienta lo marca." },
        ],
    },

    "comparar-textos": {
        intro:
            "Te mandan «la versión final» de un contrato y dicen que solo corrigieron la fecha. Aquí lo compruebas en segundos: pegas la de antes y la de ahora, y lo que se agregó, se quitó o se cambió queda marcado, hasta la palabra. Sirve igual para código, configuraciones o la redacción de un aviso.",
        steps: [
            {
                title: "Pega los dos textos",
                body: "O abre dos archivos de texto. Para un PDF escaneado, saca antes su texto con «Imagen a texto».",
            },
            {
                title: "Lee los cambios",
                body: "Lo nuevo lleva un signo más y lo quitado, un menos, además del color. Las líneas iguales se juntan para ir directo a lo que cambió.",
            },
            {
                title: "Ajusta y comparte",
                body: "Puedes ignorar espacios o mayúsculas, ver el texto completo o copiar el resultado como parche, el formato que usa Git.",
            },
        ],
        useCases: [
            {
                title: "Revisar un contrato antes de firmar",
                body: "Una cláusula que cambió sin aviso salta a la vista.",
            },
            {
                title: "Comparar configuraciones",
                body: "La del servidor que funciona contra la del que no, sin leer línea por línea.",
            },
            {
                title: "Corregir un texto entre varios",
                body: "Quien escribió ve de inmediato qué tocó quien editó.",
            },
        ],
        faq: [
            {
                question: "¿Se guarda lo que pego?",
                answer: "No. La comparación se hace en tu navegador y al cerrar la pestaña no queda nada.",
            },
            {
                question: "¿Puedo comparar dos PDF o dos Word?",
                answer: "Copia y pega su texto. Un PDF escaneado no trae texto: pásalo antes por «Imagen a texto».",
            },
            {
                question: "¿Qué largo aguanta?",
                answer: "Hasta un millón de caracteres por lado, unas 300 páginas. Si los textos son muy largos y no se parecen en casi nada, avisa en vez de dejar pegada la página.",
            },
            {
                question: "¿Qué es copiar como parche?",
                answer: "Es el formato unificado que usan Git y los programadores para describir un cambio. Se puede aplicar a un archivo o adjuntar a un reporte.",
            },
        ],
    },
    "credito-hipotecario": {
        intro:
            "Un crédito hipotecario es la compra más grande que hace la mayoría de las personas, y casi siempre se decide mirando solo el dividendo. Este simulador muestra también lo demás: cuánto de cada cuota es interés, cuánto terminas pagando por la casa y qué pasa si abonas de más. No pide tu RUT ni tu teléfono, y ningún ejecutivo te va a llamar.",
        steps: [
            {
                title: "Escribe el valor, el pie y el plazo",
                body: "En UF, como aparece en las publicaciones. El monto en pesos usa la UF del día.",
            },
            {
                title: "Pon la tasa y los seguros",
                body: "Parte con el promedio del Banco Central. Reemplázalos por los de tu cotización, que trae el seguro de desgravamen y el de incendio y sismo.",
            },
            {
                title: "Prueba a pagar de más",
                body: "Unas décimas de UF al mes, o un abono único, acortan años. Se ve cuánto ahorras y en qué año debes la mitad.",
            },
        ],
        useCases: [
            {
                title: "Saber hasta cuánto puedes comprar",
                body: "El dividendo y el sueldo que suelen pedir los bancos, antes de enamorarte de un departamento.",
            },
            {
                title: "Comparar dos ofertas",
                body: "Tres décimas de tasa parecen poco: aquí ves cuánto son al mes y en 25 años.",
            },
            {
                title: "Decidir qué hacer con un ahorro",
                body: "Un bono de fin de año en el crédito puede quitarle más de un año de dividendos.",
            },
        ],
        faq: [
            {
                question: "¿El dividendo incluye los seguros?",
                answer: "Sí: el monto grande suma la cuota del crédito y los seguros que escribiste. Más abajo están separados.",
            },
            {
                question: "¿Por qué la cuota del banco es un poco distinta?",
                answer: "Esta calculadora divide la tasa anual en doce. Algunos bancos la convierten con otra fórmula y la cuota cambia en unas centésimas de UF. Las comisiones propias de cada banco tampoco están incluidas.",
            },
            {
                question: "¿Cuesta algo prepagar?",
                answer: "Sí. Según la CMF, entre un mes y un mes y medio de intereses sobre el monto que adelantas. Si abonas menos del 10 % de la deuda, necesitas que el banco esté de acuerdo; muchos contratos ya lo permiten.",
            },
            {
                question: "¿El dividendo sube con la UF?",
                answer: "En UF la cuota es fija, pero en pesos sube junto con la inflación. Si tu sueldo no se reajusta, el dividendo pesa cada año un poco más.",
            },
        ],
    },
};

export function getToolCopy(slug: string): ToolCopy | undefined {
    return TOOLS_COPY[slug];
}
