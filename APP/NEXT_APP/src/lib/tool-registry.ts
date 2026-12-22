export interface ToolRegistryEntry {
    slug: string;
    name: string;
    description: string;
    icon: string;
    category: string;
    publicCategory: string;
    isPublic: boolean;
    isActive: boolean;
    sortOrder: number;
    /** Tres herramientas que suelen venir antes o después de esta en el mismo trabajo («También te puede servir»). */
    relacionadas: [string, string, string];
    /** Día en que se publicó (AAAA-MM-DD). Solo hace falta en las nuevas: con él, el catálogo la marca «Nueva» 60 días. */
    publicada?: string;
    /** Dónde se procesa, solo si no es todo en el navegador (la cabecera lo dice tal cual). Verificado en el código. */
    donde?: string;
    /** Ancho de la herramienta en el PC: «estrecha» (56rem, formularios) o «ancha» (el del sitio, estudios y dos paneles). */
    ancho: "estrecha" | "ancha";
    /** Otras palabras con que la buscan (p. ej. su nombre de antes): solo para el buscador. */
    alias?: string;
}

export interface PublicToolCatalogEntry {
    id: string;
    slug: string;
    name: string;
    description: string;
    icon: string;
    category: string;
    sortOrder: number;
    /** Ancho en el PC (del registro): la carcasa lo usa sin cargar el registro completo en el navegador. */
    ancho?: "estrecha" | "ancha";
    alias?: string;
}

export const DEFAULT_TOOL_REGISTRY: ToolRegistryEntry[] = [
    {
        slug: "convertir-imagen",
        name: "Conversor de imágenes",
        ancho: "ancha",
        description: "Convierte imágenes PNG, JPG, WebP, AVIF, GIF o BMP a WebP, PNG o JPG, de a una o en lote.",
        icon: "convertir-imagen",
        category: "images",
        publicCategory: "imágenes",
        isPublic: true,
        isActive: true,
        sortOrder: 1,
        relacionadas: ["comprimir-imagen", "redimensionar", "recortar-imagen"],
    },
    {
        slug: "recortar-imagen",
        name: "Recortador de imágenes",
        ancho: "ancha",
        description: "Recorta una imagen en proporciones fijas (1:1, 16:9, 4:5…), gírala y descárgala en PNG, JPG o WebP.",
        icon: "recortar-imagen",
        category: "images",
        publicCategory: "imágenes",
        isPublic: true,
        isActive: true,
        sortOrder: 2,
        relacionadas: ["redimensionar", "comprimir-imagen", "quitar-fondo"],
    },
    {
        slug: "quitar-fondo",
        name: "Quitar fondo",
        ancho: "ancha",
        description: "Quita el fondo de una foto en tu navegador, retoca el borde y descarga un PNG transparente o con color.",
        icon: "quitar-fondo",
        category: "images",
        publicCategory: "imágenes",
        isPublic: true,
        isActive: true,
        sortOrder: 3,
        relacionadas: ["recortar-imagen", "comprimir-imagen", "marca-agua"],
    },
    {
        slug: "convertir-ico",
        name: "Conversor a ICO",
        ancho: "ancha",
        description: "Convierte una imagen en un archivo .ico con varios tamaños, de 16 a 256 px.",
        icon: "convertir-ico",
        category: "images",
        publicCategory: "imágenes",
        isPublic: true,
        isActive: true,
        sortOrder: 4,
        relacionadas: ["favicon", "redimensionar", "convertir-imagen"],
    },
    {
        slug: "comprimir-imagen",
        name: "Compresor de imágenes",
        ancho: "ancha",
        description: "Reduce el peso de una o varias imágenes eligiendo la calidad o un tamaño máximo en KB.",
        icon: "comprimir-imagen",
        category: "images",
        publicCategory: "imágenes",
        isPublic: true,
        isActive: true,
        sortOrder: 5,
        relacionadas: ["redimensionar", "convertir-imagen", "metadatos"],
    },
    {
        slug: "redimensionar",
        name: "Redimensionar imágenes",
        ancho: "ancha",
        description: "Cambia el ancho y alto de imágenes, con medidas listas para Instagram, YouTube, LinkedIn y Full HD.",
        icon: "redimensionar",
        category: "images",
        publicCategory: "imágenes",
        isPublic: true,
        isActive: true,
        sortOrder: 6,
        relacionadas: ["recortar-imagen", "comprimir-imagen", "convertir-imagen"],
    },
    {
        slug: "paleta-colores",
        name: "Extractor de paleta",
        ancho: "ancha",
        description: "Saca los colores principales de una imagen en HEX, RGB y HSL, y los exporta como variables CSS.",
        icon: "paleta-colores",
        category: "images",
        publicCategory: "imágenes",
        isPublic: true,
        isActive: true,
        sortOrder: 7,
        relacionadas: ["quitar-fondo", "favicon", "marca-agua"],
    },
    {
        slug: "marca-agua",
        name: "Marca de agua",
        ancho: "ancha",
        description: "Pone un texto o un logo sobre tus imágenes, en una esquina, al centro o repetido, con la opacidad que elijas.",
        icon: "marca-agua",
        category: "images",
        publicCategory: "imágenes",
        isPublic: true,
        isActive: true,
        sortOrder: 8,
        relacionadas: ["comprimir-imagen", "redimensionar", "metadatos"],
    },
    {
        slug: "favicon",
        name: "Generador de favicons",
        ancho: "ancha",
        description: "Genera desde un logo los íconos de tu sitio (16 a 512 px), el favicon.ico y el manifest, en un ZIP.",
        icon: "favicon",
        category: "images",
        publicCategory: "imágenes",
        isPublic: true,
        isActive: true,
        sortOrder: 9,
        relacionadas: ["convertir-ico", "paleta-colores", "redimensionar"],
    },
    {
        slug: "qr",
        name: "Generador de QR",
        ancho: "ancha",
        description: "Crea un código QR, o cien de una lista, con tu diseño y en PNG o SVG. También lee uno antes de abrirlo.",
        donde: "Funciona en tu navegador. Solo la vista 3D de realidad aumentada pasa la dirección del modelo al visor del sitio, que lo carga desde ahí.",
        icon: "qr",
        category: "utility",
        publicCategory: "generación",
        isPublic: true,
        isActive: true,
        sortOrder: 10,
        relacionadas: ["enlaces", "claves", "comprimir-imagen"],
    },
    {
        slug: "claves",
        name: "Generador de contraseñas",
        ancho: "estrecha",
        description: "Genera contraseñas o frases de paso al azar y revisa si la que ya usas apareció en una filtración.",
        icon: "lock",
        category: "security",
        publicCategory: "generación",
        isPublic: true,
        isActive: true,
        sortOrder: 11,
        relacionadas: ["base64", "jwt", "esteganografia"],
        donde: "Las claves se crean en tu navegador. Si revisas una que ya usas, viajan solo los 5 primeros caracteres de su huella, nunca la contraseña.",
        alias: "claves contraseña password filtrada hackeada passphrase",
    },
    {
        slug: "ascii",
        name: "Generador de arte ASCII",
        ancho: "ancha",
        description: "Convierte una imagen o tu cámara en vivo en arte ASCII o braille, y descárgalo en PNG, texto o HTML.",
        icon: "ascii",
        category: "utility",
        publicCategory: "generación",
        isPublic: true,
        isActive: true,
        sortOrder: 12,
        relacionadas: ["banner-ascii", "quitar-fondo", "recortar-imagen"],
    },
    {
        slug: "enlaces",
        name: "Generador de links",
        ancho: "estrecha",
        description: "Crea enlaces de WhatsApp con mensaje, de correo, de calendario y de cómo llegar, con su QR y botón web.",
        icon: "link",
        category: "utility",
        publicCategory: "generación",
        isPublic: true,
        isActive: true,
        sortOrder: 13,
        relacionadas: ["qr", "base64", "aleatorio"],
    },
    {
        slug: "aleatorio",
        name: "Sorteos y ruleta",
        ancho: "ancha",
        description: "Sortea ganadores con una ruleta, reparte una lista de nombres en grupos o saca números al azar.",
        icon: "dice",
        category: "utility",
        publicCategory: "generación",
        isPublic: true,
        isActive: true,
        sortOrder: 14,
        relacionadas: ["claves", "enlaces", "qr"],
    },
    {
        slug: "unidades",
        name: "Conversor de unidades",
        ancho: "estrecha",
        description: "Convierte unidades de 12 magnitudes: longitud, masa, temperatura, velocidad, datos, energía y más.",
        icon: "scale",
        category: "utility",
        publicCategory: "conversión",
        isPublic: true,
        isActive: true,
        sortOrder: 15,
        relacionadas: ["impuestos", "binario", "subredes"],
    },
    {
        slug: "base64",
        name: "Conversor Base64",
        ancho: "ancha",
        description: "Codifica y decodifica texto en Base64 y convierte imágenes a data URL.",
        icon: "image",
        category: "dev",
        publicCategory: "conversión",
        isPublic: true,
        isActive: true,
        sortOrder: 16,
        relacionadas: ["json", "jwt", "binario"],
    },
    {
        slug: "binario",
        name: "Traductor binario",
        ancho: "estrecha",
        description: "Traduce texto a código binario y de vuelta a texto.",
        icon: "binary",
        category: "dev",
        publicCategory: "conversión",
        isPublic: true,
        isActive: true,
        sortOrder: 17,
        relacionadas: ["base64", "ascii", "unidades"],
    },
    {
        slug: "impuestos",
        name: "Calculadora de IVA",
        ancho: "estrecha",
        description: "Agrega o quita el IVA de un monto, con la tasa de Chile (19 %), la de otros países o la que indiques.",
        icon: "calculator",
        category: "finance",
        publicCategory: "chile",
        isPublic: true,
        isActive: true,
        sortOrder: 18,
        relacionadas: ["boleta-honorarios", "uf-utm", "sueldo-liquido"],
    },
    {
        slug: "regex",
        name: "Probador de regex",
        ancho: "ancha",
        alias: "regex tester regexp",
        description: "Prueba una expresión regular sobre un texto, ve cada coincidencia y reemplaza.",
        icon: "code",
        category: "dev",
        publicCategory: "productividad",
        isPublic: true,
        isActive: true,
        sortOrder: 19,
        relacionadas: ["json", "jwt", "base64"],
        donde: "Funciona en tu navegador. Solo las funciones con IA envían a nuestro servidor la descripción o el patrón, nunca el texto de prueba, y este los pasa al modelo Mistral que corre en Cloudflare.",
    },
    {
        slug: "jwt",
        name: "Decodificador JWT",
        ancho: "estrecha",
        description: "Decodifica un JWT, revisa sus fechas y verifica la firma con tu secreto o tu clave pública.",
        icon: "jwt",
        category: "dev",
        publicCategory: "productividad",
        isPublic: true,
        isActive: true,
        sortOrder: 20,
        relacionadas: ["base64", "json", "claves"],
    },
    {
        slug: "json",
        name: "Formateador JSON",
        ancho: "ancha",
        description: "Formatea, minifica y valida JSON, con vista de árbol y aviso de claves duplicadas.",
        icon: "json",
        category: "dev",
        publicCategory: "productividad",
        isPublic: true,
        isActive: true,
        sortOrder: 21,
        relacionadas: ["jwt", "base64", "regex"],
    },
    {
        slug: "dns",
        name: "Verificador DNS",
        ancho: "ancha",
        description: "Compara la respuesta DNS de tu dominio en seis resolvedores públicos y revisa su SPF y DMARC.",
        icon: "dns",
        category: "dev",
        publicCategory: "productividad",
        isPublic: true,
        isActive: true,
        sortOrder: 22,
        relacionadas: ["subredes", "nginx", "banner-ascii"],
        donde: "La consulta la hace nuestro servidor, contra seis resolvedores públicos.",
    },
    {
        slug: "nginx",
        name: "Generador Nginx",
        ancho: "ancha",
        description: "Arma la configuración de Nginx o .htaccess: HTTPS, redirecciones, proxy, caché y cabeceras de seguridad.",
        icon: "nginx",
        category: "dev",
        publicCategory: "productividad",
        isPublic: true,
        isActive: true,
        sortOrder: 23,
        relacionadas: ["dns", "subredes", "banner-ascii"],
    },
    {
        slug: "esteganografia",
        name: "Esteganografía con emojis",
        ancho: "estrecha",
        description: "Esconde un mensaje en emojis o texto con caracteres invisibles, y detecta los que ya trae un texto.",
        icon: "esteganografia",
        category: "security",
        publicCategory: "seguridad",
        isPublic: true,
        isActive: true,
        sortOrder: 24,
        relacionadas: ["esteganografia-imagen", "base64", "claves"],
    },
    {
        slug: "esteganografia-imagen",
        name: "Esteganografía en imágenes",
        ancho: "ancha",
        description: "Esconde un mensaje en los píxeles de una imagen, con contraseña si quieres, y lee el que trae otra.",
        icon: "esteganografia-imagen",
        category: "security",
        publicCategory: "seguridad",
        isPublic: true,
        isActive: true,
        sortOrder: 25,
        relacionadas: ["esteganografia", "metadatos", "comprimir-imagen"],
    },
    {
        slug: "metadatos",
        name: "Extractor de metadatos EXIF",
        ancho: "ancha",
        description: "Muestra lo que una foto dice de ti (lugar, fecha, equipo, si es de IA) y descarga copias sin esos datos.",
        icon: "metadatos",
        category: "security",
        publicCategory: "seguridad",
        isPublic: true,
        isActive: true,
        sortOrder: 26,
        relacionadas: ["esteganografia-imagen", "comprimir-imagen", "marca-agua"],
    },
    {
        slug: "reverse-shell",
        name: "Generador de reverse shells",
        ancho: "estrecha",
        description: "Arma comandos de shell reversa para pruebas de penetración en Bash, Python, PHP, PowerShell y más.",
        icon: "reverse-shell",
        category: "security",
        publicCategory: "seguridad",
        isPublic: true,
        isActive: true,
        sortOrder: 27,
        relacionadas: ["base64", "subredes", "banner-ascii"],
    },
    {
        slug: "banner-ascii",
        name: "Generador de banners ASCII",
        ancho: "estrecha",
        description: "Convierte un texto en un banner ASCII para la terminal y descárgalo como script o MOTD.",
        icon: "banner-ascii",
        category: "networking",
        publicCategory: "redes",
        isPublic: true,
        isActive: true,
        sortOrder: 28,
        relacionadas: ["ascii", "nginx", "reverse-shell"],
    },
    {
        slug: "subredes",
        name: "Calculadora de subredes",
        ancho: "ancha",
        description: "Calcula red, máscara y rango en IPv4 o IPv6, divide una red en partes o repártela por equipos (VLSM).",
        icon: "subredes",
        category: "networking",
        publicCategory: "redes",
        isPublic: true,
        isActive: true,
        sortOrder: 29,
        relacionadas: ["dns", "nginx", "binario"],
    },
    // Familia «Chile» (22-11-2026): respuestas únicas para Chile, con «Insertar en tu sitio» (src/lib/chile/incrustables.ts).
    {
        slug: "rut",
        name: "Validador de RUT",
        ancho: "estrecha",
        alias: "rut dígito verificador digito validar rut generar rut",
        description: "Valida un RUT o una lista entera, calcula el dígito verificador y genera RUT de prueba para formularios.",
        icon: "rut",
        category: "chile",
        publicCategory: "chile",
        isPublic: true,
        isActive: true,
        sortOrder: 30,
        relacionadas: ["boleta-honorarios", "impuestos", "uf-utm"],
        publicada: "2026-11-22",
    },
    {
        slug: "uf-utm",
        name: "Conversor UF, UTM y dólar",
        ancho: "estrecha",
        alias: "valor uf hoy utm dolar observado euro pesos chilenos",
        description: "Convierte UF, UTM, dólares y euros a pesos chilenos y al revés, con los valores de hoy.",
        icon: "uf-utm",
        category: "chile",
        publicCategory: "chile",
        isPublic: true,
        isActive: true,
        sortOrder: 31,
        relacionadas: ["reajuste-ipc", "sueldo-liquido", "impuestos"],
        publicada: "2026-11-22",
    },
    {
        slug: "sueldo-liquido",
        name: "Calculadora de sueldo líquido",
        ancho: "ancha",
        alias: "sueldo bruto liquido remuneracion afp fonasa isapre impuesto unico",
        description: "Calcula el sueldo líquido desde el bruto, o el bruto que necesitas, con AFP, salud, cesantía e impuesto.",
        icon: "sueldo-liquido",
        category: "chile",
        publicCategory: "chile",
        isPublic: true,
        isActive: true,
        sortOrder: 32,
        relacionadas: ["finiquito", "boleta-honorarios", "uf-utm"],
        publicada: "2026-11-22",
    },
    {
        slug: "boleta-honorarios",
        name: "Calculadora de boleta de honorarios",
        ancho: "estrecha",
        alias: "boleta honorarios retencion sii bruto liquido independiente",
        description: "Calcula cuánto recibes de una boleta de honorarios, o cuánto cobrar, con la retención de este año.",
        icon: "boleta-honorarios",
        category: "chile",
        publicCategory: "chile",
        isPublic: true,
        isActive: true,
        sortOrder: 33,
        relacionadas: ["sueldo-liquido", "impuestos", "rut"],
        publicada: "2026-11-22",
    },
    {
        slug: "finiquito",
        name: "Calculadora de finiquito",
        ancho: "ancha",
        alias: "despido renuncia indemnizacion años de servicio mes de aviso vacaciones proporcionales feriado proporcional",
        description: "Calcula tu finiquito según cómo termina el contrato: años de servicio, aviso, vacaciones y días por pagar.",
        icon: "finiquito",
        category: "chile",
        publicCategory: "chile",
        isPublic: true,
        isActive: true,
        sortOrder: 35,
        relacionadas: ["sueldo-liquido", "dias-habiles", "boleta-honorarios"],
        publicada: "2026-12-22",
    },
    {
        slug: "dias-habiles",
        name: "Días hábiles",
        ancho: "ancha",
        alias: "plazo dias corridos sumar dias contar dias entre fechas vencimiento tramite",
        description: "Suma días hábiles a una fecha o cuenta cuántos hay entre dos, con los feriados de Chile ya descontados.",
        icon: "dias-habiles",
        category: "chile",
        publicCategory: "chile",
        isPublic: true,
        isActive: true,
        sortOrder: 36,
        relacionadas: ["feriados", "finiquito", "reajuste-ipc"],
        publicada: "2026-12-22",
    },
    {
        slug: "reajuste-ipc",
        name: "Reajuste por IPC",
        ancho: "ancha",
        alias: "reajustar arriendo pension de alimentos ipc acumulado variacion inflacion subir arriendo",
        description: "Reajusta un arriendo, una pensión u otro monto por el IPC entre dos meses, con el aviso listo para mandar.",
        icon: "reajuste-ipc",
        category: "chile",
        publicCategory: "chile",
        isPublic: true,
        isActive: true,
        sortOrder: 37,
        relacionadas: ["uf-utm", "dias-habiles", "impuestos"],
        publicada: "2026-12-22",
    },
    {
        slug: "feriados",
        name: "Feriados y vacaciones",
        ancho: "ancha",
        alias: "feriados 2027 2026 calendario proximo feriado fin de semana largo sandwich irrenunciable planificar vacaciones dias libres descanso",
        description: "Los feriados de Chile en un calendario y las mejores fechas para pedir vacaciones y descansar más días.",
        icon: "feriados",
        category: "chile",
        publicCategory: "chile",
        isPublic: true,
        isActive: true,
        sortOrder: 38,
        relacionadas: ["dias-habiles", "finiquito", "sueldo-liquido"],
        publicada: "2026-12-22",
    },
    {
        slug: "amigo-secreto",
        name: "Amigo secreto",
        ancho: "ancha",
        alias: "amigo invisible secret santa intercambio regalos navidad sorteo",
        description: "Sortea el amigo secreto de tu grupo: cada persona recibe su enlace y nadie más sabe a quién le tocó.",
        icon: "amigo-secreto",
        category: "utility",
        publicCategory: "generación",
        isPublic: true,
        isActive: true,
        sortOrder: 34,
        relacionadas: ["aleatorio", "qr", "enlaces"],
        publicada: "2026-12-10",
        donde: "El sorteo se hace en el servidor; el grupo se borra 30 días después del intercambio",
    },
    {
        slug: "unir-pdf",
        name: "Unir PDF",
        ancho: "ancha",
        alias: "combinar juntar pdf merge ilovepdf",
        description: "Junta varios PDF e imágenes en uno solo, en el orden que quieras. No se suben a ninguna parte.",
        icon: "unir-pdf",
        category: "documents",
        publicCategory: "documentos",
        isPublic: true,
        isActive: true,
        sortOrder: 39,
        relacionadas: ["organizar-pdf", "comprimir-pdf", "imagenes-a-pdf"],
        publicada: "2026-12-22",
    },
    {
        slug: "organizar-pdf",
        name: "Ordenar y dividir PDF",
        ancho: "ancha",
        alias: "dividir separar extraer girar rotar eliminar páginas split pdf ilovepdf",
        description: "Mueve, gira o quita páginas de un PDF, saca solo las que necesitas o sepáralo en varios archivos.",
        icon: "organizar-pdf",
        category: "documents",
        publicCategory: "documentos",
        isPublic: true,
        isActive: true,
        sortOrder: 40,
        relacionadas: ["unir-pdf", "firmar-pdf", "pdf-a-imagenes"],
        publicada: "2026-12-22",
    },
    {
        slug: "comprimir-pdf",
        name: "Comprimir PDF",
        ancho: "ancha",
        alias: "reducir achicar peso tamaño pdf compress ilovepdf",
        description: "Baja el peso de un PDF achicando sus imágenes. El texto se conserva: se puede seguir buscando y copiando.",
        icon: "comprimir-pdf",
        category: "documents",
        publicCategory: "documentos",
        isPublic: true,
        isActive: true,
        sortOrder: 41,
        relacionadas: ["unir-pdf", "organizar-pdf", "comprimir-imagen"],
        publicada: "2026-12-22",
    },
    {
        slug: "firmar-pdf",
        name: "Firmar PDF",
        ancho: "ancha",
        alias: "firma digital electrónica documento contrato sign",
        description: "Dibuja, escribe o saca de una foto tu firma y ponla en cualquier página de un PDF, con la fecha si quieres.",
        icon: "firmar-pdf",
        category: "documents",
        publicCategory: "documentos",
        isPublic: true,
        isActive: true,
        sortOrder: 42,
        relacionadas: ["organizar-pdf", "unir-pdf", "comprimir-pdf"],
        publicada: "2026-12-22",
    },
    {
        slug: "imagenes-a-pdf",
        name: "Imágenes a PDF",
        ancho: "ancha",
        alias: "jpg a pdf foto escanear png convertir",
        description: "Convierte fotos y escaneos en un PDF, en hoja carta, oficio chileno o A4, una imagen por página.",
        icon: "imagenes-a-pdf",
        category: "documents",
        publicCategory: "documentos",
        isPublic: true,
        isActive: true,
        sortOrder: 43,
        relacionadas: ["unir-pdf", "comprimir-pdf", "imagen-a-texto"],
        publicada: "2026-12-22",
    },
    {
        slug: "pdf-a-imagenes",
        name: "PDF a imágenes",
        ancho: "ancha",
        alias: "pdf a jpg png convertir páginas",
        description: "Convierte las páginas de un PDF en JPG, PNG o WebP, con calidad para pantalla o para imprimir.",
        icon: "pdf-a-imagenes",
        category: "documents",
        publicCategory: "documentos",
        isPublic: true,
        isActive: true,
        sortOrder: 44,
        relacionadas: ["organizar-pdf", "comprimir-imagen", "convertir-imagen"],
        publicada: "2026-12-22",
    },
    {
        slug: "imagen-a-texto",
        name: "Imagen a texto",
        ancho: "ancha",
        alias: "ocr extraer texto foto captura escaneado reconocer transcribir",
        description: "Saca el texto de una foto, una captura o un PDF escaneado para copiarlo y corregirlo. Lee en español.",
        icon: "imagen-a-texto",
        category: "documents",
        publicCategory: "documentos",
        isPublic: true,
        isActive: true,
        sortOrder: 45,
        relacionadas: ["imagenes-a-pdf", "comparar-textos", "pdf-a-imagenes"],
        publicada: "2026-12-22",
    },
    {
        slug: "grabar-pantalla",
        name: "Grabar pantalla",
        ancho: "ancha",
        alias: "grabador screen recorder video loom captura",
        description: "Graba tu pantalla con tu voz y tu cámara desde el navegador, sin instalar nada, sin marca de agua ni límite.",
        icon: "grabar-pantalla",
        category: "dev",
        publicCategory: "productividad",
        isPublic: true,
        isActive: true,
        sortOrder: 46,
        relacionadas: ["comparar-textos", "quitar-fondo", "enlaces"],
        publicada: "2026-12-22",
    },
    {
        slug: "comparar-textos",
        name: "Comparar textos",
        ancho: "ancha",
        alias: "diff diferencias versiones comparador contrato código",
        description: "Muestra qué cambió entre dos versiones de un texto, un contrato o un código, línea por línea y palabra por palabra.",
        icon: "comparar-textos",
        category: "dev",
        publicCategory: "productividad",
        isPublic: true,
        isActive: true,
        sortOrder: 47,
        relacionadas: ["json", "imagen-a-texto", "regex"],
        publicada: "2026-12-22",
    },
    {
        slug: "credito-hipotecario",
        name: "Crédito hipotecario",
        ancho: "ancha",
        alias: "dividendo hipoteca simulador casa departamento uf mutuo prepago",
        description: "Calcula tu dividendo en UF y en pesos, cuánto terminas pagando y cuánto ahorras si pagas de más.",
        icon: "credito-hipotecario",
        category: "chile",
        publicCategory: "chile",
        isPublic: true,
        isActive: true,
        sortOrder: 48,
        relacionadas: ["uf-utm", "sueldo-liquido", "reajuste-ipc"],
        publicada: "2026-12-22",
    },
];

// Lo que va a la tabla Tool: sin los datos que solo usa el sitio (familia pública, relacionadas, fecha de publicación).
export const DEFAULT_TOOL_SEEDS = DEFAULT_TOOL_REGISTRY.map(({ publicCategory: _publicCategory, relacionadas: _relacionadas, publicada: _publicada, donde: _donde, ancho: _ancho, alias: _alias, ...tool }) => tool);

function normalizePublicCategory(category?: string | null) {
    switch (category) {
        case "images":
            return "imágenes";
        case "security":
            return "seguridad";
        case "networking":
            return "redes";
        case "finance":
            return "conversión";
        case "chile":
            return "chile";
        case "documents":
        case "documentos":
            return "documentos";
        case "utility":
            return "generación";
        case "dev":
            return "productividad";
        case "imágenes":
        case "generación":
        case "conversión":
        case "productividad":
        case "seguridad":
        case "redes":
            return category;
        default:
            return "generación";
    }
}

export function getDefaultPublicToolCatalog(): PublicToolCatalogEntry[] {
    return DEFAULT_TOOL_REGISTRY
        .filter((tool) => tool.isPublic && tool.isActive)
        .map((tool) => ({
            id: tool.slug,
            slug: tool.slug,
            name: tool.name,
            description: tool.description,
            icon: tool.icon,
            category: tool.publicCategory,
            sortOrder: tool.sortOrder,
            ancho: tool.ancho,
            alias: tool.alias,
        }))
        .sort((left, right) => left.sortOrder - right.sortOrder || left.name.localeCompare(right.name, "es"));
}

export function mergePublicToolCatalog(
    dbTools: Array<{
        id: string;
        slug: string;
        name: string;
        description?: string | null;
        icon?: string | null;
        category?: string | null;
        sortOrder?: number;
    }> = []
): PublicToolCatalogEntry[] {
    const merged = new Map<string, PublicToolCatalogEntry>();

    getDefaultPublicToolCatalog().forEach((tool) => {
        merged.set(tool.slug, tool);
    });

    dbTools.forEach((tool) => {
        const existing = merged.get(tool.slug);
        merged.set(tool.slug, {
            id: tool.id,
            slug: tool.slug,
            name: tool.name,
            description: tool.description ?? existing?.description ?? "",
            icon: tool.icon ?? existing?.icon ?? "default",
            category: existing?.category ?? normalizePublicCategory(tool.category),
            sortOrder: tool.sortOrder ?? existing?.sortOrder ?? Number.MAX_SAFE_INTEGER,
            ancho: existing?.ancho,
            alias: existing?.alias,
        });
    });

    return Array.from(merged.values()).sort(
        (left, right) => left.sortOrder - right.sortOrder || left.name.localeCompare(right.name, "es")
    );
}

export function getDefaultToolBySlug(slug: string) {
    return DEFAULT_TOOL_REGISTRY.find((tool) => tool.slug === slug) || null;
}
