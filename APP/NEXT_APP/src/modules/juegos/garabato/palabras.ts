/** Lo que se dibuja: cosas que se reconocen con pocos trazos. Las de más de una palabra van con su espacio. */
export const PALABRAS: readonly string[] = `
árbol|casa|perro|gato|sol|luna|estrella|nube|lluvia|flor|pez|pájaro|barco|avión|bicicleta|auto|tren|camión|tractor|helicóptero
cohete|globo|paraguas|sombrero|zapato|calcetín|guante|bufanda|polera|pantalón|vestido|corbata|anteojos|reloj|anillo|corona|mochila|maleta|llave|candado
puerta|ventana|escalera|silla|mesa|cama|lámpara|ampolleta|vela|espejo|ducha|cepillo|tijeras|martillo|serrucho|clavo|tornillo|pala|escoba|balde
taza|tenedor|cuchara|cuchillo|botella|olla|sartén|tetera|refrigerador|microondas|televisor|teléfono|computador|teclado|audífonos|micrófono|cámara|guitarra|piano|tambor
trompeta|violín|pelota|raqueta|patineta|volantín|trompo|yoyo|dado|naipe|ajedrez|rompecabezas|muñeca|robot|dinosaurio|dragón|fantasma|bruja|sirena|vampiro
momia|pirata|payaso|astronauta|bombero|doctora|profesora|pescador|cocinero|jardinero|mago|rey|reina|guagua|abuela|esqueleto|calavera|corazón|mano|ojo
nariz|boca|oreja|diente|bigote|barba|trenza|pie|cerebro|hueso|manzana|plátano|uva|pera|frutilla|sandía|piña|limón|naranja|palta
tomate|zanahoria|cebolla|choclo|papa|ajo|callampa|pan|queso|huevo|pizza|hamburguesa|helado|torta|galleta|dulce|chocolate|café|sopa|ensalada
vaca|caballo|oveja|chancho|gallina|pato|conejo|ratón|elefante|jirafa|león|tigre|mono|oso|cebra|cocodrilo|serpiente|tortuga|rana|pulpo
tiburón|ballena|delfín|cangrejo|caracol|araña|mariposa|abeja|hormiga|mosca|zancudo|murciélago|búho|pingüino|cóndor|loro|flamenco|cisne|llama|camello
montaña|volcán|río|playa|isla|desierto|bosque|cascada|cueva|puente|castillo|iglesia|faro|molino|carpa|fogata|semáforo|ascensor|piscina|columpio
resbalín|circo|estadio|hospital|cárcel|cementerio|ancla|brújula|mapa|tesoro|telescopio|microscopio|imán|pila|enchufe|antena|satélite|planeta|arcoíris|rayo
nieve|tornado|terremoto|ola|cactus|hoja|raíz|semilla|trébol|girasol|copihue|araucaria|palmera|pino|nido|jaula|telaraña|panal|pecera|casita de perro
empanada|completo|sopaipilla|cazuela|asado|mote con huesillo|marraqueta|charango|moái|huaso|cueca|chupalla|poncho|espuela|carretón|micro|metro|feria|quiltro|pudú
fútbol|básquetbol|tenis|natación|boxeo|esquí|surf|pesca|dormir|bailar|cantar|llorar|reír|correr|saltar|nadar|leer|escribir|pintar|cocinar
matrimonio|cumpleaños|año nuevo|navidad|carta|libro|diario|lápiz|goma|regla|calculadora|dinero|chanchito de greda|billetera|regalo|trofeo|medalla|bandera|flecha|cometa
`.trim().split(/[|\n]/);
