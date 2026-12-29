/** Las líneas de /investigacion que están abiertas a todos. La reservada se enlaza desde la página, sin entrar al mapa del sitio. */
export interface LineaInvestigacion { ruta: string; pregunta: string; nombre: string; resumen: string; /** Lo que dice el enlace y cuánto toma. */ hacer: string; toma: string; /** Con qué más se busca. */ busca: string }
export const LINEAS: LineaInvestigacion[] = [
    {
        ruta: "/investigacion/relaves", nombre: "Hasta dónde llega", pregunta: "¿Se puede saber hasta dónde llega un derrame de relaves?", hacer: "Marcar el valle", toma: "Tres minutos", busca: "relave tranque depósito minería derrame el cobre las palmas samarco sernageomin distancia peligrosa modelo relieve los bronces",
        resumen: "Ocho derrames que ya ocurrieron, dos en Chile. Marcas hasta dónde crees que llegó cada uno y ves lo real, un cálculo con datos públicos y una fórmula.",
    },
    {
        ruta: "/investigacion/terremotos", nombre: "Antes de que tiemble", pregunta: "¿Se puede avisar antes de un terremoto?", hacer: "Armar la alarma", toma: "Tres minutos", busca: "terremoto sismo temblor predicción pronóstico réplicas etas luna calor chile maule iquique illapel sismología alerta",
        resumen: "Una alarma sobre 41 años de sismos en Chile. Tú eliges cuándo suena y ves cuántas veces avisa por nada y cuántos terremotos se le pasan.",
    },
    {
        ruta: "/investigacion/pizza", nombre: "La pizza del Pentágono", pregunta: "¿Avisa una guerra la pizza del Pentágono?", hacer: "Pedir una pizza", toma: "Dos minutos", busca: "pizza pentágono guerra conflicto predicción comercio internacional disputa riesgo geopolítico pentagon pizza index leyenda azar",
        resumen: "Cien noches al azar muestran cuántas veces acierta la casualidad. Después, lo mismo con el comercio: si dos países dejan de comerciar, ¿viene un conflicto?",
    },
    {
        ruta: "/investigacion/bofedal", nombre: "Verde no es agua", pregunta: "Volvió el verde. ¿Volvió el agua?", hacer: "Buscar el agua", toma: "Dos minutos", busca: "bofedal humedal altiplano lagunillas tarapacá minería agua subterránea napa acuífero pozo satélite landsat sentinel sequía riego recursos hídricos",
        resumen: "Un humedal del altiplano se secó junto a los pozos de una minera y reverdeció. Desde el satélite parece recuperado; bajo tierra, el agua sigue 8 metros más abajo.",
    },
    {
        ruta: "/investigacion/territorio", nombre: "Qué cambió aquí", pregunta: "¿Puede una IA ver qué cambió en un lugar?", hacer: "Comparar los años", toma: "Dos minutos", busca: "satélite mapa antes y después alphaearth sentinel mapbiomas laguna aculeo incendio santa juana peñuelas pudahuel desierto territorio cambio suelo sequía",
        resumen: "Una laguna que se seca y vuelve, dos incendios y un desierto quieto, vistos desde el satélite. El modelo marca lo que cambió y aquí está cuánto acierta.",
    },
    {
        ruta: "/investigacion/aprende", nombre: "Un modelo desde cero", pregunta: "¿Cómo aprende a escribir una máquina?", hacer: "Entrenarlo", toma: "Un minuto", busca: "entrenar modelo de lenguaje transformer red neuronal ia llm gpt atención",
        resumen: "Un modelo de lenguaje chico se entrena en tu navegador, desde el azar, y ves cuándo aprende y cuándo empieza a memorizar.",
    },
    {
        ruta: "/investigacion/ruido", nombre: "Ruido adversario", pregunta: "¿Lee como tú una red neuronal?", hacer: "Engañarla", toma: "Dos minutos", busca: "ejemplos adversarios ruido red neuronal visión seguridad mnist ataque robustez ia",
        resumen: "Dibuja un número y súmale un ruido hecho a su medida: tú lo sigues leyendo y la red lee otro. Después comparan aciertos, tú y ella.",
    },
    {
        ruta: "/investigacion/invisible", nombre: "Órdenes invisibles", pregunta: "¿Qué lee una IA que tú no ves?", hacer: "Buscar lo escondido", toma: "Dos minutos", busca: "prompt injection inyección de instrucciones texto oculto unicode caracteres invisibles currículum seguridad ia asistente",
        resumen: "Un currículum con órdenes escondidas para una IA, una prueba para tu asistente y un revisor que encuentra lo que no se ve en un texto.",
    },
    {
        ruta: "/investigacion/idiomas", nombre: "Lo que paga tu idioma", pregunta: "¿Cuánto paga tu idioma?", hacer: "Comparar lenguas", toma: "Dos minutos", busca: "tokens tokenizador tokenizer mapudungun quechua aymara guaraní español lenguas originarias costo ia llm",
        resumen: "El mismo texto en nueve lenguas, cortado como lo reciben cinco modelos. En mapudungun ocupa más del doble que en inglés, con menos letras.",
    },
    {
        ruta: "/investigacion/huella", nombre: "La huella de tu navegador", pregunta: "¿Qué entrega tu navegador sin preguntarte?", hacer: "Ver mi huella", toma: "Un minuto", busca: "huella digital fingerprint privacidad rastreo incógnito cookies teclado ritmo",
        resumen: "Lo que cualquier página sabe de ti al abrirla, y una prueba para ver si te reconoce en una ventana de incógnito.",
    },
    {
        ruta: "/investigacion/acertijo", nombre: "El río de Apple", pregunta: "¿Se rindieron los modelos o el acertijo no tenía salida?", hacer: "Cruzar el río", toma: "Tres minutos", busca: "apple illusion of thinking razonamiento acertijo cruce del río modelos que razonan búsqueda imposible",
        resumen: "Apple concluyó que los modelos que razonan fallan en un acertijo de cruzar un río. Desde seis parejas, su versión no tiene solución: aquí se juega y se demuestra.",
    },
    {
        ruta: "/investigacion/subliminal", nombre: "Aprendizaje subliminal", pregunta: "¿Se puede aprender a leer mirando ruido?", hacer: "Entrenar a las alumnas", toma: "Dos minutos", busca: "subliminal learning anthropic aprendizaje subliminal destilación maestra alumna rasgos ocultos mnist inicialización",
        resumen: "Una red aprende a leer números sin ver ninguno, solo copiando salidas sin sentido de su maestra. Aquí se prueba qué parte del origen común hace falta para que pase.",
    },
    {
        ruta: "/investigacion/adivinar", nombre: "Adivinar o callar", pregunta: "¿Conviene decir «no sé»?", hacer: "Responder o pasar", toma: "Tres minutos", busca: "alucinaciones openai why language models hallucinate psu descuento respuestas erróneas corrección por azar simpleqa puntaje no sé",
        resumen: "OpenAI dice que los modelos inventan porque las pruebas premian adivinar. La PSU restaba por las malas y Chile lo eliminó. Aquí respondes con las dos reglas y ves cómo cambia un ranking.",
    },
    {
        ruta: "/investigacion/teclado", nombre: "Tu teclado te delata", pregunta: "¿Te delata el ruido de tu teclado?", hacer: "Escuchar y probar", toma: "Cuatro minutos", busca: "teclado sonido teclas micrófono espiar clave contraseña videollamada zoom acoustic side channel keyboard skaid audio ruido",
        resumen: "Con 300 teclas conocidas, un programa chico reconstruye cerca de 60 % de lo que alguien escribe, solo por el sonido. Aquí se oye un caso real y puedes probar con el tuyo.",
    },
    {
        ruta: "/investigacion/veneno", nombre: "Veneno en los datos", pregunta: "¿Cuántos documentos hacen falta para envenenar un modelo?", hacer: "Probar la palabra clave", toma: "Dos minutos", busca: "envenenamiento de datos data poisoning puerta trasera backdoor anthropic 250 documentos sudo modelo de lenguaje seguridad entrenamiento",
        resumen: "Anthropic mostró que 250 documentos bastan para meterle una puerta trasera a modelos de cualquier tamaño. Aquí se repite en chico, con tres tamaños y una palabra clave común.",
    },
    {
        ruta: "/investigacion/calibracion", nombre: "Calibración", pregunta: "¿Sabes cuánto sabes?", hacer: "Responder", toma: "Tres minutos", busca: "confianza seguridad brier alucinaciones preguntas comunas",
        resumen: "Veinte preguntas sobre Chile en las que también dices qué tan seguro estás. Al final ves si tu confianza calza con tus aciertos.",
    },
    {
        ruta: "/investigacion/hora", nombre: "La hora que ocurre dos veces", pregunta: "¿Qué pasa cuando las 23:30 ocurren dos veces?", hacer: "Recorrer esa noche", toma: "Tres minutos", busca: "cambio de hora chile zona horaria utc turno noche horario invierno verano base de datos fecha",
        resumen: "La noche en que Chile atrasa el reloj, un turno dura una hora más y catorce sistemas no se ponen de acuerdo sobre qué hora es.",
    },
    {
        ruta: "/investigacion/hmi", nombre: "Pantallas industriales", pregunta: "¿Cuánto te demoras en ver una falla?", hacer: "Hacer la prueba", toma: "Tres minutos", busca: "hmi pantalla industrial color alarmas planta",
        resumen: "Un experimento con dos pantallas de una misma planta de agua: una usa color en todo y la otra lo guarda para las alarmas.",
    },
    {
        ruta: "/investigacion/hmi/planta", nombre: "La planta y su PLC", pregunta: "¿Qué hace un PLC mientras nadie mira?", hacer: "Operar la planta", toma: "Lo que quieras", busca: "hmi plc escalera ladder planta industrial automatización",
        resumen: "Una planta de agua simulada: provoca fallas, reconoce alarmas y cambia el programa del PLC, contacto por contacto.",
    },
    {
        ruta: "/investigacion/lecturas", nombre: "Lecturas sobre IA", pregunta: "¿Qué están descubriendo los laboratorios de IA?", hacer: "Leer los apuntes", toma: "Ocho minutos", busca: "papers estudios anthropic openai metr alucinaciones interpretabilidad seguridad productividad",
        resumen: "Once estudios de Anthropic, OpenAI, METR y otros, contados en simple: qué midieron, qué encontraron y qué no se puede concluir.",
    },
];
export const lineaDe = (ruta: string): LineaInvestigacion => LINEAS.find((l) => l.ruta === ruta)!;
