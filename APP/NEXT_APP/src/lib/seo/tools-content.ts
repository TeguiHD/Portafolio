/**
 * Registro SEO de herramientas. Fuente única de verdad para metadata,
 * canonical, sitemap, JSON-LD y enlazado interno.
 *
 * Reglas (validadas por `pnpm seo:audit`):
 *  - title: 50-60 caracteres, único
 *  - description: 150-160 caracteres, única
 *  - primaryKeyword: única, sin solapamiento entre herramientas
 */

export interface ToolSeoEntry {
    /** Debe coincidir con el nombre del directorio en src/app/herramientas/ */
    slug: string;
    /** 50-60 caracteres. Se renderiza tal cual, sin plantilla del root layout. */
    title: string;
    /** 150-160 caracteres, única en todo el sitio. */
    description: string;
    /** Único H1 de la página. */
    h1: string;
    /** Keyword primaria excluyente. */
    primaryKeyword: string;
    /** Variantes y long-tail de apoyo. */
    secondaryKeywords: string[];
    /** Slugs de herramientas relacionadas, para enlazado interno. */
    /** ISO YYYY-MM-DD. Alimenta lastModified del sitemap. */
    lastModified: string;
}

export const TOOLS_SEO: Record<string, ToolSeoEntry> = {
    qr: {
        slug: "qr",
        title: "Generador de Códigos QR Gratis Online | Sin Registro",
        description:
            "Crea códigos QR para enlaces, Wi-Fi, WhatsApp o contacto, uno o cientos de una lista. Descarga en PNG o SVG, sin marca de agua, y lee un QR antes de abrirlo.",
        h1: "Generador de códigos QR",
        primaryKeyword: "generador de códigos qr",
        secondaryKeywords: [
            "crear código qr gratis",
            "generar qr personalizado",
            "código qr para wifi",
            "descargar qr en svg",
            "qr con realidad aumentada",
            "generar varios códigos qr a la vez",
            "leer código qr desde una imagen",
        ],
        lastModified: "2026-12-22",
    },

    claves: {
        slug: "claves",
        title: "Generador de Contraseñas Aleatorias Online y Gratis",
        description:
            "Genera contraseñas al azar o frases de palabras en español, mira cuánto tardarían en adivinarlas y revisa si la que ya usas apareció en una filtración.",
        h1: "Generador de contraseñas seguras",
        primaryKeyword: "generador de contraseñas seguras",
        secondaryKeywords: [
            "crear contraseña aleatoria",
            "contraseña segura online",
            "generador de claves fuertes",
            "generador de frases de contraseña",
            "saber si mi contraseña fue filtrada",
        ],
        lastModified: "2026-12-22",
    },

    base64: {
        slug: "base64",
        title: "Codificar y Decodificar Base64 Online — Texto e Imagen",
        description:
            "Convierte texto e imágenes a Base64 y viceversa directamente en tu navegador. Ideal para incrustar recursos en CSS, HTML o payloads de API sin subir archivos.",
        h1: "Conversor Base64",
        primaryKeyword: "codificar y decodificar base64",
        secondaryKeywords: [
            "convertir imagen a base64",
            "decodificar base64 online",
            "base64 a texto",
            "data uri generator",
        ],
        lastModified: "2026-11-20",
    },

    json: {
        slug: "json",
        title: "Formatear JSON Online: Validar, Minificar y Ver Árbol",
        description:
            "Formatea, valida y minifica JSON en tu navegador. Ubica el error por línea y columna, lo muestra en árbol y avisa de claves repetidas y enteros que cambian.",
        h1: "Formateador y validador de JSON",
        primaryKeyword: "formatear json online",
        secondaryKeywords: [
            "validar json online",
            "minificar json",
            "visor de json en árbol",
            "json beautifier",
            "detectar errores de sintaxis json",
        ],
        lastModified: "2026-11-20",
    },

    jwt: {
        slug: "jwt",
        title: "Decodificar JWT Online y Verificar la Firma en tu Navegador",
        description:
            "Decodifica tokens JWT y verifica su firma HS, RS, PS o ES con tu secreto o tu clave pública. Todo ocurre en tu navegador: ni el token ni la clave salen de él.",
        h1: "Decodificador de JWT",
        primaryKeyword: "decodificar jwt online",
        secondaryKeywords: [
            "decodificar token jwt",
            "verificar firma jwt",
            "ver payload de jwt",
            "validar jwt con clave pública",
            "jwt debugger online",
        ],
        lastModified: "2026-11-20",
    },

    regex: {
        slug: "regex",
        title: "Probar Expresiones Regulares Online en el Navegador",
        description:
            "Prueba expresiones regulares de JavaScript: resalta coincidencias y grupos, explica cada parte del patrón y prueba reemplazos con $1 o $<nombre> en vivo.",
        h1: "Probador de expresiones regulares",
        primaryKeyword: "probar expresiones regulares online",
        secondaryKeywords: [
            "regex tester online",
            "probar regex en vivo",
            "explicar expresión regular",
            "reemplazar con regex",
            "alternativa a regex101",
        ],
        lastModified: "2026-11-20",
    },

    impuestos: {
        slug: "impuestos",
        title: "Calculadora de IVA Online: Agregar o Quitar Impuesto",
        description:
            "Calcula el IVA de cualquier monto: agrega o quita el impuesto con tasas personalizables por país. Resultado inmediato, sin registro, ideal para boletas.",
        h1: "Calculadora de IVA",
        primaryKeyword: "calculadora de iva",
        secondaryKeywords: [
            "calcular iva online",
            "agregar iva a un monto",
            "quitar iva de una factura",
            "tasa de iva personalizada",
        ],
        lastModified: "2026-11-20",
    },

    rut: {
        slug: "rut",
        title: "Validador de RUT: Dígito Verificador y RUT de Prueba",
        description:
            "Valida un RUT chileno o una lista, calcula el dígito verificador con el módulo 11 y genera RUT de prueba válidos. Gratis, sin registro y en tu navegador.",
        h1: "Validador de RUT",
        primaryKeyword: "validar rut",
        secondaryKeywords: ["calcular dígito verificador rut", "generador de rut de prueba", "validador de rut online", "validar lista de rut"],
        lastModified: "2026-11-22",
    },

    "uf-utm": {
        slug: "uf-utm",
        title: "Valor UF y UTM de Hoy: Conversor a Pesos y Dólares",
        description:
            "Convierte UF, UTM, dólares y euros a pesos chilenos y al revés con los valores de hoy del Banco Central y el SII. Gratis, sin registro y listo para copiar.",
        h1: "Conversor UF, UTM y dólar",
        primaryKeyword: "valor uf hoy",
        secondaryKeywords: ["convertir uf a pesos", "valor utm del mes", "dólar observado hoy", "pesos a uf"],
        lastModified: "2026-11-22",
    },

    "sueldo-liquido": {
        slug: "sueldo-liquido",
        title: "Calculadora de Sueldo Líquido en Chile: de Bruto a Líquido",
        description:
            "Calcula tu sueldo líquido desde el bruto, o el bruto que necesitas, con AFP, Fonasa o Isapre, seguro de cesantía e impuesto único. Con la UF y la UTM de hoy.",
        h1: "Calculadora de sueldo líquido",
        primaryKeyword: "calcular sueldo líquido",
        secondaryKeywords: ["sueldo bruto a líquido", "calculadora sueldo líquido chile", "descuentos afp fonasa isapre", "impuesto único segunda categoría"],
        lastModified: "2026-11-22",
    },

    "boleta-honorarios": {
        slug: "boleta-honorarios",
        title: "Calculadora de Boleta de Honorarios 2027: Bruto y Líquido",
        description:
            "Calcula el líquido de una boleta de honorarios o cuánto cobrar para recibir un monto, con la retención de 2027 (16 %) y la de 2026 (15,25 %). Al peso y gratis.",
        h1: "Calculadora de boleta de honorarios",
        primaryKeyword: "calcular boleta de honorarios",
        secondaryKeywords: ["retención boleta de honorarios 2027", "retención boleta de honorarios 2026", "boleta de honorarios bruto a líquido", "cuánto cobrar boleta de honorarios"],
        lastModified: "2026-12-22",
    },

    finiquito: {
        slug: "finiquito",
        title: "Calculadora de Finiquito Chile 2027: Despido y Renuncia",
        description:
            "Calcula tu finiquito en Chile por despido, renuncia o fin de contrato: años de servicio, mes de aviso, vacaciones y días por pagar, cada uno explicado.",
        h1: "Calculadora de finiquito",
        primaryKeyword: "calcular finiquito",
        secondaryKeywords: ["finiquito por renuncia", "finiquito por necesidades de la empresa", "indemnización por años de servicio", "vacaciones proporcionales", "mes de aviso"],
        lastModified: "2026-12-22",
    },

    "horas-extra": {
        slug: "horas-extra",
        title: "Calculadora de Horas Extra en Chile 2027 con 42 Horas",
        description:
            "Calcula tus horas extra en Chile con la jornada de 42 horas: cuánto vale cada una, el recargo de 50 %, el domingo del comercio y cuánto sería en descanso.",
        h1: "Calculadora de horas extra",
        primaryKeyword: "calcular horas extra",
        secondaryKeywords: ["horas extra chile", "valor hora extra 42 horas", "factor hora extra 2027", "cómo calcular horas extraordinarias", "horas extra domingo comercio", "horas extra ley 40 horas"],
        lastModified: "2026-12-23",
    },

    notas: {
        slug: "notas",
        title: "Calculadora de Notas en Chile: Escala de 1 a 7 y Promedio",
        description:
            "Pasa tu puntaje a nota con 60 % de exigencia u otra, mira la escala completa y calcula qué nota necesitas en el examen para pasar el ramo. Sin registro.",
        h1: "Calculadora de notas de 1,0 a 7,0",
        primaryKeyword: "calculadora de notas",
        secondaryKeywords: ["escala de notas 60%", "escala de notas chile", "calcular nota de una prueba", "promedio ponderado", "qué nota necesito para pasar el ramo", "puntaje a nota", "tabla de notas"],
        lastModified: "2026-12-23",
    },

    "censurar-imagen": {
        slug: "censurar-imagen",
        title: "Censurar una Imagen: Tapa o Pixela Caras y Datos Gratis",
        description:
            "Tapa caras, RUT, teléfonos, correos y direcciones en una foto o captura antes de compartirla. Los encuentra por ti, en tu navegador y sin subir la foto.",
        h1: "Censurar una imagen",
        primaryKeyword: "censurar imagen",
        secondaryKeywords: ["pixelar una cara", "tapar datos en una foto", "difuminar rostro online", "ocultar rut en una foto", "tachar texto en una captura", "censurar fotos gratis"],
        lastModified: "2026-12-23",
    },

    "dividir-gastos": {
        slug: "dividir-gastos",
        title: "Dividir Gastos entre Amigos: Quién le Paga a Quién",
        description:
            "Divide los gastos de un viaje, un asado o la casa: anota quién pagó qué y sale quién le paga a quién con las menos transferencias. Sin registro ni app.",
        h1: "Dividir gastos entre varias personas",
        primaryKeyword: "dividir gastos",
        secondaryKeywords: ["dividir gastos entre amigos", "dividir la cuenta", "gastos compartidos", "calculadora de gastos de viaje", "quién le debe a quién", "alternativa a splitwise gratis"],
        lastModified: "2026-12-23",
    },

    "codigo-barras": {
        slug: "codigo-barras",
        title: "Generador de Código de Barras EAN-13 y Code 128 Gratis",
        description:
            "Crea códigos de barras EAN-13, EAN-8, UPC-A y Code 128 con su dígito verificador. Descárgalos en PNG o SVG, o arma una hoja de etiquetas en PDF. Gratis.",
        h1: "Generador de código de barras",
        primaryKeyword: "generador de código de barras",
        secondaryKeywords: ["crear código de barras gratis", "generador ean 13", "código de barras code 128", "dígito verificador ean 13", "etiquetas con código de barras para imprimir", "código de barras en svg"],
        lastModified: "2026-12-23",
    },

    "repasar-apuntes": {
        slug: "repasar-apuntes",
        title: "Repasar Apuntes: Tarjetas de Estudio desde tu Materia",
        description:
            "Pega tu materia, un PDF o una foto: saca preguntas de tus propias frases y te las repite antes de que las olvides. Gratis, sin cuenta, y se lleva a Anki.",
        h1: "Repasar apuntes",
        primaryKeyword: "tarjetas de estudio",
        secondaryKeywords: ["repaso espaciado", "crear flashcards de un pdf", "cómo estudiar para una prueba", "memorizar materia", "flashcards en español gratis"],
        lastModified: "2026-12-28",
    },

    "entender-carta": {
        slug: "entender-carta",
        title: "Entender una Carta Oficial: Plazo, Monto y Qué Piden",
        description:
            "Pega o fotografía una carta de la municipalidad, el SII, un juzgado o tu isapre y mira hasta qué día tienes, qué te piden y qué pasa si no. No sale de tu equipo.",
        h1: "Entender una carta",
        primaryKeyword: "entender una carta legal",
        secondaryKeywords: ["me llegó una carta y no la entiendo", "plazo de una notificación", "carta certificada desde cuándo corre el plazo", "qué significa bajo apercibimiento", "plazo para apelar chile", "días hábiles administrativos"],
        lastModified: "2026-12-28",
    },

    "dias-habiles": {
        slug: "dias-habiles",
        title: "Calculadora de Días Hábiles en Chile: Suma y Cuenta",
        description:
            "Suma días hábiles a una fecha o cuenta cuántos hay entre dos, con los feriados de Chile ya descontados y el sábado hábil o no, según tu plazo. Gratis.",
        h1: "Calculadora de días hábiles",
        primaryKeyword: "calcular días hábiles",
        secondaryKeywords: ["días hábiles chile", "contar días entre fechas", "sumar días hábiles a una fecha", "10 días hábiles", "sábado día hábil"],
        lastModified: "2026-12-22",
    },

    feriados: {
        slug: "feriados",
        title: "Feriados 2027 en Chile: Calendario y Fines de Semana Largos",
        description:
            "Los 17 feriados de 2027 en Chile, los fines de semana largos y cuánto falta para el próximo. Elige cuántos días pides y mira las fechas que más rinden.",
        h1: "Feriados y vacaciones",
        primaryKeyword: "feriados 2027 chile",
        secondaryKeywords: ["próximo feriado chile", "fines de semana largos 2027", "calendario 2027 chile con feriados", "feriados irrenunciables", "planificador de vacaciones"],
        lastModified: "2026-12-22",
    },

    "reajuste-ipc": {
        slug: "reajuste-ipc",
        title: "Calcular Reajuste de Arriendo por IPC en Chile 2027",
        description:
            "Calcula cuánto sube un arriendo, una pensión u otro monto por el IPC entre dos meses, con la cifra oficial del INE y el aviso listo para copiar. Gratis.",
        h1: "Reajuste por IPC",
        primaryKeyword: "reajuste de arriendo por ipc",
        secondaryKeywords: ["calculadora ipc chile", "ipc acumulado 12 meses", "reajuste pensión de alimentos ipc", "variación ipc entre dos meses"],
        lastModified: "2026-12-22",
    },

    subredes: {
        slug: "subredes",
        title: "Calculadora de Subredes IPv4 e IPv6 y Planificador VLSM",
        description:
            "Calcula red, máscara, broadcast y hosts de una subred IPv4, o el rango de un prefijo IPv6. Planifica VLSM según los hosts de cada subred y exporta a CSV.",
        h1: "Calculadora de subredes IPv4 e IPv6",
        primaryKeyword: "calculadora de subredes",
        secondaryKeywords: [
            "calculadora vlsm",
            "subnet calculator online",
            "calcular máscara de red",
            "cidr calculator",
            "rango de direcciones ip",
            "dividir una red en subredes",
        ],
        lastModified: "2026-12-22",
    },

    unidades: {
        slug: "unidades",
        title: "Conversor de Unidades Online con Tabla de Equivalencias",
        description:
            "Convierte longitud, masa, temperatura, volumen, presión, energía, consumo y más, con el factor en ambos sentidos y la tabla de equivalencias para copiar.",
        h1: "Conversor de unidades",
        primaryKeyword: "conversor de unidades",
        secondaryKeywords: [
            "convertir unidades online",
            "conversor de medidas",
            "convertir kilómetros a millas",
            "conversor de temperatura",
            "convertir km/l a l/100 km",
        ],
        lastModified: "2026-11-19",
    },

    binario: {
        slug: "binario",
        title: "Convertir Texto a Binario Online: Traductor Gratis",
        description:
            "Convierte texto a código binario y viceversa al instante, byte a byte, en UTF-8. Útil para aprender cómo funciona la codificación digital, sin instalar nada.",
        h1: "Traductor de texto a binario",
        primaryKeyword: "convertir texto a binario",
        secondaryKeywords: [
            "convertir binario a texto",
            "traductor binario online",
            "código binario ascii",
            "binary translator",
        ],
        lastModified: "2026-11-20",
    },

    aleatorio: {
        slug: "aleatorio",
        title: "Ruleta para Sorteos Online: Elige Uno o Varios Ganadores",
        description:
            "Sortea uno o varios ganadores con una ruleta que gira una vez por cada uno, reparte una lista en grupos o saca números al azar. Incluye acta para descargar.",
        h1: "Ruleta de sorteos y generador aleatorio",
        primaryKeyword: "ruleta para sorteos",
        secondaryKeywords: [
            "ruleta de la suerte online",
            "sorteo aleatorio para instagram",
            "sortear varios ganadores",
            "generador de grupos al azar",
            "elegir ganador de un sorteo",
            "sacar números al azar",
        ],
        lastModified: "2026-12-22",
    },

    "amigo-secreto": {
        slug: "amigo-secreto",
        title: "Amigo Secreto Online: Sorteo con Enlaces por WhatsApp",
        description:
            "Sortea el amigo secreto de tu familia, curso u oficina: cada persona recibe su enlace por WhatsApp y nadie, ni quien organiza, ve el resultado. Sin registro.",
        h1: "Amigo secreto online",
        primaryKeyword: "amigo secreto online",
        secondaryKeywords: [
            "sorteo amigo secreto",
            "amigo secreto por whatsapp",
            "amigo secreto con chat anónimo",
            "amigo invisible online",
            "amigo secreto sin papelitos",
            "amigo secreto con lista de deseos",
        ],
        lastModified: "2026-12-26",
    },

    enlaces: {
        slug: "enlaces",
        title: "Generar un Enlace de WhatsApp Sin Guardar el Número",
        description:
            "Crea enlaces de WhatsApp con mensaje, de correo, de calendario y de cómo llegar en Google Maps o Waze, con su código QR y un botón para tu página. Gratis.",
        h1: "Generador de enlaces rápidos",
        primaryKeyword: "generar enlace de whatsapp",
        secondaryKeywords: [
            "link de whatsapp sin agregar contacto",
            "generar mailto link",
            "crear enlace de calendario",
            "wa.me link generator",
            "enlace para llegar con waze o google maps",
        ],
        lastModified: "2026-12-22",
    },

    dns: {
        slug: "dns",
        title: "Verificar Propagación DNS en Seis Resolvedores Públicos",
        description:
            "Consulta un dominio en seis resolvedores públicos, como Google, Cloudflare y Quad9, y compara sus respuestas. Revisa A, MX, TXT y más, y también SPF y DMARC.",
        h1: "Verificador de propagación DNS",
        primaryKeyword: "verificar propagación dns",
        secondaryKeywords: [
            "dns checker online",
            "consultar registros dns",
            "verificar registros a y mx",
            "revisar spf y dmarc",
            "dns propagation checker",
            "quién administra un dominio",
        ],
        lastModified: "2026-12-22",
    },

    nginx: {
        slug: "nginx",
        title: "Generador de Configuración Nginx y .htaccess Online",
        description:
            "Genera configuraciones de Nginx y .htaccess para redirecciones, HTTPS, cabeceras de seguridad y reglas comunes. Copia el bloque listo para tu servidor.",
        h1: "Generador de configuración Nginx",
        primaryKeyword: "generador de configuración nginx",
        secondaryKeywords: [
            "nginx config generator",
            "generar htaccess online",
            "configurar https en nginx",
            "redirecciones en nginx",
        ],
        lastModified: "2026-11-20",
    },

    favicon: {
        slug: "favicon",
        title: "Generador de Favicon Online: PNG, favicon.ico y Manifest",
        description:
            "Sube tu logo y descarga un ZIP con ocho PNG de 16 a 512 px, favicon.ico, site.webmanifest y las etiquetas HTML para el head. Se genera en tu navegador.",
        h1: "Generador de favicon",
        primaryKeyword: "generador de favicon",
        secondaryKeywords: [
            "crear favicon online",
            "favicon generator gratis",
            "generar favicon.ico",
            "generar apple touch icon",
            "crear site.webmanifest",
        ],
        lastModified: "2026-11-20",
    },

    "convertir-ico": {
        slug: "convertir-ico",
        title: "Convertir Imagen PNG a ICO Online, Gratis y Sin Registro",
        description:
            "Convierte imágenes PNG, JPG o WebP al formato ICO para favicons y aplicaciones de escritorio. Procesamiento local en tu navegador, sin subir archivos.",
        h1: "Conversor de PNG a ICO",
        primaryKeyword: "convertir png a ico",
        secondaryKeywords: [
            "png a ico online",
            "crear archivo ico",
            "convertir imagen a icono",
            "ico converter gratis",
        ],
        lastModified: "2026-11-20",
    },

    "convertir-imagen": {
        slug: "convertir-imagen",
        title: "Convertir HEIC a JPG, PNG o WebP Online, Gratis y en Lote",
        description:
            "Convierte fotos HEIC de iPhone, PNG, JPG, WebP, AVIF o GIF a JPG, PNG o WebP en tu navegador. Hasta 20 a la vez, con descarga en ZIP y sin subir las fotos.",
        h1: "Conversor de formatos de imagen",
        primaryKeyword: "convertir imagen a webp",
        secondaryKeywords: [
            "heic a jpg",
            "convertir fotos de iphone a jpg",
            "convertir jpg a webp",
            "conversor de imágenes online",
            "png a jpg gratis",
            "convertir avif a jpg",
            "convertir varias imágenes a la vez",
        ],
        lastModified: "2026-12-26",
    },

    "comprimir-imagen": {
        slug: "comprimir-imagen",
        title: "Comprimir Imagen Online Sin Perder Calidad Visible",
        description:
            "Reduce el peso de tus imágenes ajustando la calidad o fijando un peso objetivo en KB. Comprime hasta 20 a la vez y bájalas en un ZIP, sin subir ningún archivo.",
        h1: "Compresor de imágenes",
        primaryKeyword: "comprimir imagen online",
        secondaryKeywords: [
            "comprimir imagen sin perder calidad",
            "reducir peso de una foto",
            "comprimir imagen a un peso en kb",
            "optimizar imágenes para web",
            "image compressor online",
        ],
        lastModified: "2026-12-26",
    },

    redimensionar: {
        slug: "redimensionar",
        title: "Redimensionar Imagen Online con Presets para Redes",
        description:
            "Cambia el tamaño de tus imágenes con medidas exactas o presets para Instagram, YouTube, Facebook y LinkedIn. Hasta 20 a la vez, en tu navegador y sin subirlas.",
        h1: "Redimensionador de imágenes",
        primaryKeyword: "redimensionar imagen online",
        secondaryKeywords: [
            "cambiar tamaño de imagen online",
            "resize image para instagram",
            "redimensionar foto para youtube",
            "redimensionar varias imágenes a la vez",
            "ajustar dimensiones de una imagen",
        ],
        lastModified: "2026-12-26",
    },

    "recortar-imagen": {
        slug: "recortar-imagen",
        title: "Recortar Imagen Online: Proporciones y Ajuste al Sujeto",
        description:
            "Recorta, gira y encuadra tus imágenes con proporciones para redes, o ajusta el recorte al sujeto con detección automática. Descarga en PNG, JPG o WebP.",
        h1: "Recortador de imágenes",
        primaryKeyword: "recortar imagen online",
        secondaryKeywords: [
            "recortar foto online",
            "crop image tool",
            "recortar imagen para redes sociales",
            "recortar foto al sujeto",
            "editor de recorte gratis",
        ],
        lastModified: "2026-11-20",
    },

    "quitar-fondo": {
        slug: "quitar-fondo",
        title: "Quitar el Fondo de una Imagen Online con IA Gratis",
        description:
            "Elimina el fondo de cualquier foto automáticamente con inteligencia artificial, sin marcas de agua ni registro. El procesamiento ocurre en tu navegador.",
        h1: "Quitafondos con inteligencia artificial",
        primaryKeyword: "quitar fondo de imagen",
        secondaryKeywords: [
            "quitar fondo blanco a una foto",
            "remove background online",
            "fondo transparente para producto",
            "eliminar fondo de imagen gratis",
        ],
        lastModified: "2026-11-20",
    },

    "marca-agua": {
        slug: "marca-agua",
        title: "Poner una Marca de Agua a una Imagen Online y Gratis",
        description:
            "Añade texto o un logo como marca de agua en una esquina, al centro o en mosaico, con tamaño, opacidad y giro. Se descarga a tamaño completo y en su formato.",
        h1: "Generador de marca de agua",
        primaryKeyword: "poner marca de agua a imagen",
        secondaryKeywords: [
            "poner watermark a fotos",
            "proteger fotos con marca de agua",
            "añadir logo a una imagen",
            "marca de agua en mosaico",
            "watermark online gratis",
        ],
        lastModified: "2026-11-20",
    },

    "paleta-colores": {
        slug: "paleta-colores",
        title: "Extraer la Paleta de Colores Dominantes de una Imagen",
        description:
            "Extrae los colores dominantes de cualquier imagen en formato HEX, RGB y HSL para tus diseños. Sube una foto y obtén su paleta al instante, sin registro.",
        h1: "Extractor de paleta de colores",
        primaryKeyword: "extraer paleta de colores de imagen",
        secondaryKeywords: [
            "obtener colores de una imagen",
            "color picker desde una foto",
            "paleta hex de una imagen",
            "extraer colores dominantes",
        ],
        lastModified: "2026-11-20",
    },

    metadatos: {
        slug: "metadatos",
        title: "Ver y Borrar los Metadatos de un Archivo: Foto, Word o PDF",
        description:
            "Mira qué dice un archivo de ti: lugar, autor, empresa y texto tapado que se puede copiar. Limpia fotos, video, audio, Word y PowerPoint sin subirlos.",
        h1: "Datos ocultos de un archivo",
        primaryKeyword: "borrar metadatos de un archivo",
        secondaryKeywords: [
            "ver metadatos exif de una foto",
            "quitar el autor de un word",
            "saber quién hizo un word",
            "ver metadatos de un pdf",
            "ver la ubicación de un video",
            "texto tachado en un pdf que se puede copiar",
            "ver ubicación gps de una foto",
            "eliminar metadatos exif",
            "datos ocultos en una imagen",
            "saber si una foto fue hecha con ia",
            "exif viewer online",
        ],
        lastModified: "2026-12-30",
    },

    "ubicar-foto": {
        slug: "ubicar-foto",
        title: "¿Dónde es Esta Foto? Ubica una Imagen en el Mapa",
        description:
            "Suelta una foto y mira en qué zona del mundo pudo tomarse, si el archivo guarda el lugar y de qué página salió. La foto no sale de tu equipo.",
        h1: "¿Dónde es esta foto?",
        primaryKeyword: "saber dónde fue tomada una foto",
        secondaryKeywords: [
            "geolocalizar una imagen",
            "ubicar un lugar por una foto",
            "de dónde salió una imagen",
            "encontrar la ubicación de una foto",
            "geolocalización de imágenes osint",
            "imint",
            "en qué país es esta foto",
        ],
        lastModified: "2026-12-30",
    },

    "pistas-grabacion": {
        slug: "pistas-grabacion",
        title: "Velocidad de un Avión por su Sonido, desde un Audio",
        description:
            "Suelta un audio o un video: si pasa un avión, mide a qué velocidad iba y a qué distancia pasó. También lee la fecha y el lugar. Nada sale de tu equipo.",
        h1: "Pistas de una grabación",
        primaryKeyword: "velocidad de un avión por su sonido",
        secondaryKeywords: [
            "efecto doppler avión",
            "analizar una grabación",
            "geolocalizar un audio",
            "dónde se grabó un video",
            "a qué distancia pasó un avión",
            "análisis de audio osint",
        ],
        lastModified: "2026-12-30",
    },

    "quien-me-contacta": {
        slug: "quien-me-contacta",
        title: "¿Quién Me Contacta? Revisa un Número, Correo o Sitio",
        description:
            "Pega un teléfono, un correo, un sitio o una billetera: qué tipo de número es en Chile, si el dominio imita a otro y desde cuándo existe.",
        h1: "¿Quién me contacta?",
        primaryKeyword: "saber si un número o correo es confiable",
        secondaryKeywords: [
            "qué significa el prefijo 809",
            "llamadas del 600",
            "prefijo 702 chile",
            "cómo saber si un correo es falso",
            "revisar si una página es una estafa",
            "número desconocido chile",
            "revisar una billetera de criptomonedas",
        ],
        lastModified: "2026-12-30",
    },

    "mi-cara-en-internet": {
        slug: "mi-cara-en-internet",
        title: "Mi Cara en Internet: Dónde Aparece y Cómo Sacarla",
        description:
            "Tres buscadores de rostros para ver dónde aparece tu propia cara: qué hacen con tu foto, qué cobran y cómo pedirles gratis que te saquen.",
        h1: "Mi cara en internet",
        primaryKeyword: "buscar mi cara en internet",
        secondaryKeywords: [
            "salir de pimeyes",
            "borrar mis fotos de facecheck",
            "reconocimiento facial por foto",
            "dónde aparece mi foto",
            "eliminar mi rostro de internet",
        ],
        lastModified: "2026-12-30",
    },

    "segundos-temblor": {
        slug: "segundos-temblor",
        title: "¿Cuántos Segundos Tendrías Antes de un Terremoto?",
        description:
            "Elige un terremoto de Chile y tu comuna: cuántos segundos pasaron entre el primer golpe y lo fuerte, en un mapa y en tiempo real.",
        h1: "¿Cuántos segundos tendrías?",
        primaryKeyword: "cuánto demora en llegar un terremoto",
        secondaryKeywords: [
            "ondas p y s de un terremoto",
            "alerta de terremoto en el celular",
            "segundos de aviso antes de un temblor",
            "terremoto 27f en mi comuna",
            "qué hacer en un terremoto",
        ],
        lastModified: "2026-12-30",
    },

    "nombre-de-negocio": {
        slug: "nombre-de-negocio",
        title: "¿Está Libre el Nombre de tu Negocio? Dominio y Marca",
        description:
            "Escribe el nombre de tu negocio y mira si está libre el .cl y el .com, dónde buscar la marca en INAPI, las empresas ya creadas y las redes sociales.",
        h1: "¿Está libre el nombre de tu negocio?",
        primaryKeyword: "nombre de negocio disponible chile",
        secondaryKeywords: [
            "dominio .cl disponible",
            "buscar marca registrada inapi",
            "nombre de empresa disponible",
            "nombre de usuario disponible instagram",
            "cómo elegir nombre para emprendimiento",
        ],
        lastModified: "2026-12-30",
    },

    ascii: {
        slug: "ascii",
        title: "Convertir una Foto en Imagen ASCII Art Online Gratis",
        description:
            "Convierte una foto o tu cámara en vivo en arte ASCII, con letras, bloques o puntos braille y los colores que elijas. Copia el texto o bájalo en PNG o HTML.",
        h1: "Conversor de imagen a ASCII art",
        primaryKeyword: "convertir imagen a ascii art",
        secondaryKeywords: [
            "convertir foto a ascii",
            "generador de arte ascii",
            "ascii art en color",
            "image to ascii converter",
            "ascii art online gratis",
            "imagen a braille",
            "cámara en ascii",
        ],
        lastModified: "2026-12-22",
    },

    "banner-ascii": {
        slug: "banner-ascii",
        title: "Generador de Banner ASCII para Terminal, MOTD y SSH",
        description:
            "Crea banners de texto ASCII para la terminal, el MOTD de un servidor o el mensaje de bienvenida SSH. Elige la tipografía y exporta como script .sh listo.",
        h1: "Generador de banners ASCII",
        primaryKeyword: "generador de banner ascii para terminal",
        secondaryKeywords: [
            "ascii art para terminal",
            "banner motd ssh",
            "figlet online",
            "generador de banners ssh",
        ],
        lastModified: "2026-11-20",
    },

    esteganografia: {
        slug: "esteganografia",
        title: "Ocultar un Mensaje en Emoji: Esteganografía Online",
        description:
            "Oculta mensajes en emojis con caracteres invisibles y decodifícalos. También detecta y limpia invisibles en cualquier texto, como instrucciones ocultas para IA.",
        h1: "Esteganografía en emojis",
        primaryKeyword: "ocultar mensaje en emoji",
        secondaryKeywords: [
            "ocultar texto en un emoji",
            "esteganografía online",
            "detectar caracteres invisibles",
            "quitar caracteres invisibles de un texto",
            "emoji steganography",
        ],
        lastModified: "2026-11-20",
    },

    "esteganografia-imagen": {
        slug: "esteganografia-imagen",
        title: "Ocultar un Mensaje en una Imagen Online: Técnica LSB",
        description:
            "Esconde un mensaje en los píxeles de una imagen con la técnica LSB, cifrado con contraseña si quieres, y mira cuáles cambiaron. Lee también los que recibes.",
        h1: "Esteganografía en imágenes PNG",
        primaryKeyword: "ocultar mensaje en imagen",
        secondaryKeywords: [
            "ocultar texto en una foto",
            "steganography lsb online",
            "mensaje secreto en imagen png",
            "esconder texto en una imagen",
            "leer mensaje oculto en una imagen",
        ],
        lastModified: "2026-12-22",
    },

    "reverse-shell": {
        slug: "reverse-shell",
        title: "Generador de Reverse Shells para Pentesting Online",
        description:
            "Genera payloads de shell reversa listos para pentesting en Bash, Python, PHP, PowerShell y más lenguajes. Para pruebas de seguridad autorizadas y aprendizaje.",
        h1: "Generador de reverse shells",
        primaryKeyword: "generador de reverse shell",
        secondaryKeywords: [
            "reverse shell bash",
            "reverse shell python",
            "payload de pentesting online",
            "generador de shells para ctf",
        ],
        lastModified: "2026-08-02",
    },

    "unir-pdf": {
        slug: "unir-pdf",
        title: "Unir PDF Online Gratis, sin Subir tus Archivos a Nadie",
        description:
            "Junta varios PDF y fotos en un solo archivo, en el orden que quieras y sin límite de páginas. Todo pasa en tu navegador: tus documentos no se suben a nadie.",
        h1: "Unir PDF",
        primaryKeyword: "unir pdf",
        secondaryKeywords: [
            "juntar pdf en uno solo",
            "combinar pdf online gratis",
            "unir pdf sin subir archivos",
            "unir pdf y fotos",
        ],
        lastModified: "2026-12-22",
    },

    "organizar-pdf": {
        slug: "organizar-pdf",
        title: "Dividir, Ordenar y Girar las Páginas de un PDF Gratis",
        description:
            "Mueve, gira o quita páginas de un PDF, saca solo las que necesitas o sepáralo en varios archivos. Con vista de cada hoja, y sin subirlo a ningún servidor.",
        h1: "Ordenar y dividir PDF",
        primaryKeyword: "dividir pdf",
        secondaryKeywords: [
            "separar páginas de un pdf",
            "eliminar páginas de un pdf",
            "girar pdf y guardar",
            "extraer páginas de un pdf",
            "ordenar páginas pdf",
        ],
        lastModified: "2026-12-22",
    },

    "comprimir-pdf": {
        slug: "comprimir-pdf",
        title: "Comprimir PDF Online Gratis sin Convertirlo en una Foto",
        description:
            "Baja el peso de un PDF para mandarlo por correo o subirlo a un trámite. Achica solo las imágenes: el texto se puede seguir buscando y copiando. No se sube.",
        h1: "Comprimir PDF",
        primaryKeyword: "comprimir pdf",
        secondaryKeywords: [
            "reducir peso de un pdf",
            "achicar pdf para correo",
            "comprimir pdf sin perder calidad",
            "bajar tamaño de pdf",
        ],
        lastModified: "2026-12-22",
    },

    "editar-word": {
        slug: "editar-word",
        title: "Editar Word Online Gratis, sin Cuenta y sin Subirlo",
        description:
            "Abre un .docx en el navegador, cámbialo con tablas, imágenes y estilos, y guárdalo como Word o PDF. Gratis, sin cuenta y sin que salga de tu equipo.",
        h1: "Editar Word",
        primaryKeyword: "editar word online",
        secondaryKeywords: [
            "editar docx online gratis",
            "abrir word sin office",
            "editor de word sin cuenta",
            "editar word en el celular",
            "pasar word a pdf",
        ],
        lastModified: "2026-12-29",
    },

    "firmar-pdf": {
        slug: "firmar-pdf",
        title: "Firmar PDF Online Gratis con tu Firma de Puño y Letra",
        description:
            "Dibuja tu firma, escríbela o sácala de una foto y ponla en cualquier página del PDF, con la fecha si quieres. Gratis, sin cuenta y sin subir el documento.",
        h1: "Firmar PDF",
        primaryKeyword: "firmar pdf",
        secondaryKeywords: [
            "firmar pdf online gratis",
            "poner firma en un pdf",
            "firma digital en pdf",
            "firmar contrato pdf desde el celular",
        ],
        lastModified: "2026-12-22",
    },

    "imagenes-a-pdf": {
        slug: "imagenes-a-pdf",
        title: "Convertir Imágenes a PDF Gratis: JPG, PNG y Escaneos",
        description:
            "Pasa tus fotos o escaneos a un PDF en carta, oficio chileno o A4, con el orden y el margen que elijas. Una imagen por página y nada se sube a internet.",
        h1: "Imágenes a PDF",
        primaryKeyword: "convertir imagen a pdf",
        secondaryKeywords: [
            "jpg a pdf",
            "foto a pdf",
            "pasar fotos a pdf en el celular",
            "png a pdf",
            "escanear documento a pdf",
        ],
        lastModified: "2026-12-22",
    },

    "pdf-a-imagenes": {
        slug: "pdf-a-imagenes",
        title: "Convertir PDF a JPG, PNG o WebP Gratis y sin Subirlo",
        description:
            "Saca las páginas de un PDF como imágenes JPG, PNG o WebP, en calidad de pantalla o de imprenta. Elige qué páginas y bájalas en un ZIP, sin subir el archivo.",
        h1: "PDF a imágenes",
        primaryKeyword: "convertir pdf a jpg",
        secondaryKeywords: [
            "pdf a png",
            "pasar pdf a imagen",
            "extraer páginas de pdf como imagen",
            "pdf a jpg alta calidad",
        ],
        lastModified: "2026-12-22",
    },

    "imagen-a-texto": {
        slug: "imagen-a-texto",
        title: "Imagen a Texto Gratis: Copia el Texto de una Foto (OCR)",
        description:
            "Saca el texto de una foto, una captura o un PDF escaneado y cópialo listo para corregir. Lee en español, con tildes y eñes, y la imagen no sale de tu equipo.",
        h1: "Imagen a texto",
        primaryKeyword: "convertir imagen a texto",
        secondaryKeywords: [
            "ocr online gratis español",
            "extraer texto de una imagen",
            "copiar texto de una foto",
            "pasar pdf escaneado a texto",
            "ocr sin subir archivos",
        ],
        lastModified: "2026-12-22",
    },

    "grabar-pantalla": {
        slug: "grabar-pantalla",
        title: "Grabar Pantalla Online Gratis con Voz, sin Instalar Nada",
        description:
            "Graba tu pantalla, una ventana o una pestaña con tu voz y tu cámara. Sin instalar, sin cuenta, sin marca de agua ni límite de tiempo. El video queda contigo.",
        h1: "Grabar pantalla",
        primaryKeyword: "grabar pantalla online",
        secondaryKeywords: [
            "grabador de pantalla gratis",
            "grabar pantalla con voz",
            "grabar pantalla sin marca de agua",
            "grabar pantalla en mp4",
        ],
        lastModified: "2026-12-22",
    },

    "comparar-cv": {
        slug: "comparar-cv",
        title: "Comparar tu CV con una Oferta de Trabajo, Gratis",
        description:
            "Pega tu CV y un aviso: ve qué requisitos cubres, cuáles te faltan y qué conviene destacar antes de postular. Corre en tu navegador y no se guarda nada.",
        h1: "Comparar tu CV con un aviso de trabajo",
        primaryKeyword: "comparar cv con oferta de trabajo",
        secondaryKeywords: ["adaptar cv a una oferta", "analizar curriculum gratis", "revisar cv online", "palabras clave para el cv", "cv para ats", "requisitos excluyentes"],
        lastModified: "2026-12-26",
    },

    "comparar-textos": {
        slug: "comparar-textos",
        title: "Comparar Textos Online Gratis: Mira Qué Cambió entre Dos",
        description:
            "Pega dos versiones de un texto, un contrato o un código y mira qué cambió, línea por línea y palabra por palabra. Gratis y privado: no sale de tu navegador.",
        h1: "Comparar textos",
        primaryKeyword: "comparar textos",
        secondaryKeywords: [
            "comparador de textos online",
            "diferencias entre dos textos",
            "comparar dos documentos",
            "diff online",
            "comparar contratos",
        ],
        lastModified: "2026-12-22",
    },

    "credito-hipotecario": {
        slug: "credito-hipotecario",
        title: "Simulador de Crédito Hipotecario en UF y Pesos para Chile",
        description:
            "Calcula tu dividendo en UF y en pesos con la UF de hoy, cuánto terminas pagando en total y cuántos años y plata ahorras si pagas un poco más cada mes.",
        h1: "Crédito hipotecario",
        primaryKeyword: "simulador crédito hipotecario",
        secondaryKeywords: [
            "calcular dividendo hipotecario",
            "dividendo en uf a pesos",
            "cuánto pagar de pie",
            "prepago crédito hipotecario",
            "comparar tasas hipotecarias",
        ],
        lastModified: "2026-12-22",
    },
};

export const TOOL_SEO_SLUGS: string[] = Object.keys(TOOLS_SEO);

export function getToolSeo(slug: string): ToolSeoEntry {
    const entry = TOOLS_SEO[slug];
    if (!entry) {
        throw new Error(
            `[seo] No hay entrada en TOOLS_SEO para el slug "${slug}". ` +
                `Agrégala en src/lib/seo/tools-content.ts.`
        );
    }
    return entry;
}
