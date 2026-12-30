/** Las líneas de /investigacion que están abiertas a todos. La reservada se enlaza desde la página, sin entrar al mapa del sitio. */
export interface LineaInvestigacion { ruta: string; pregunta: string; nombre: string; resumen: string; /** Lo que dice el enlace y cuánto toma. */ hacer: string; toma: string; /** Con qué más se busca. */ busca: string }
export const LINEAS: LineaInvestigacion[] = [
    {
        ruta: "/investigacion/incendio", nombre: "Tres horas antes", pregunta: "¿Se puede saber hacia dónde irá un incendio?", hacer: "Ver los cuatro incendios", toma: "Dos minutos", busca: "incendio forestal fuego viento predicción avance propagación modelo satélite goes viirs viña del mar quilpué valparaíso tomé santa juana nacimiento penco florida evacuación",
        resumen: "No lo bastante para avisar. En cuatro incendios grandes de Chile, el modelo tenía marcados dos tercios de lo que se quemó en las tres horas siguientes.",
    },
    {
        ruta: "/investigacion/relaves", nombre: "Hasta dónde llega", pregunta: "¿Se puede saber hasta dónde llega un derrame de relaves?", hacer: "Marcar el valle", toma: "Tres minutos", busca: "relave tranque depósito minería derrame el cobre las palmas samarco sernageomin distancia peligrosa modelo relieve los bronces",
        resumen: "Con datos públicos, no: de ocho derrames que ya ocurrieron, el cálculo acertó uno. Marcas hasta dónde crees que llegó cada uno y ves lo real.",
    },
    {
        ruta: "/investigacion/terremotos", nombre: "Antes de que tiemble", pregunta: "¿Se puede avisar antes de un terremoto?", hacer: "Armar la alarma", toma: "Tres minutos", busca: "terremoto sismo temblor predicción pronóstico réplicas etas luna calor chile maule iquique illapel sismología alerta",
        resumen: "Con los sismos previos, no: o la alarma suena casi siempre por nada, o se le pasan casi todos. Tú eliges el límite, sobre 41 años de sismos en Chile.",
    },
    {
        ruta: "/investigacion/pizza", nombre: "La pizza del Pentágono", pregunta: "¿Avisa una guerra la pizza del Pentágono?", hacer: "Pedir una pizza", toma: "Dos minutos", busca: "pizza pentágono guerra conflicto predicción comercio internacional disputa riesgo geopolítico pentagon pizza index leyenda azar",
        resumen: "No se puede probar: no encontré un registro de todas las noches. Con el comercio entre países sí se puede, y su caída avisa peor que no mirar nada.",
    },
    {
        ruta: "/investigacion/bofedal", nombre: "Verde no es agua", pregunta: "Volvió el verde. ¿Volvió el agua?", hacer: "Buscar el agua", toma: "Dos minutos", busca: "bofedal humedal altiplano lagunillas tarapacá minería agua subterránea napa acuífero pozo satélite landsat sentinel sequía riego recursos hídricos",
        resumen: "Un humedal del altiplano se secó junto a los pozos de una minera y reverdeció. Desde el satélite parece recuperado; bajo tierra, el agua sigue 8 metros más abajo.",
    },
    {
        ruta: "/investigacion/territorio", nombre: "Qué cambió aquí", pregunta: "¿Puede una IA ver qué cambió en un lugar?", hacer: "Comparar los años", toma: "Dos minutos", busca: "satélite mapa antes y después alphaearth sentinel mapbiomas laguna aculeo incendio santa juana peñuelas pudahuel desierto territorio cambio suelo sequía",
        resumen: "El agua no se le escapa; el fuego y las construcciones, según el lugar. Una laguna que se seca y vuelve, dos incendios y un desierto quieto, vistos desde el satélite.",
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
        resumen: "El mapudungun ocupa entre 1,99 y 2,28 veces lo que el inglés, con menos letras; el español, entre 12 % y 45 % más. Nueve lenguas, cinco modelos.",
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
        resumen: "Una red sí, si parte del mismo origen que su maestra: aprende a leer números sin ver ninguno, solo copiando salidas sin sentido. Con otro origen se queda en el azar.",
    },
    {
        ruta: "/investigacion/adivinar", nombre: "Adivinar o callar", pregunta: "¿Conviene decir «no sé»?", hacer: "Responder o pasar", toma: "Tres minutos", busca: "alucinaciones openai why language models hallucinate psu descuento respuestas erróneas corrección por azar simpleqa puntaje no sé",
        resumen: "Si solo se cuentan los aciertos, gana el modelo que más inventa; casi cualquier descuento lo da vuelta. Aquí respondes con las dos reglas, la que descuenta y la que no.",
    },
    {
        ruta: "/investigacion/teclado", nombre: "Tu teclado te delata", pregunta: "¿Te delata el ruido de tu teclado?", hacer: "Escuchar y probar", toma: "Cuatro minutos", busca: "teclado sonido teclas micrófono espiar clave contraseña videollamada zoom acoustic side channel keyboard skaid audio ruido",
        resumen: "Con 300 teclas conocidas, un programa chico reconstruye cerca de 60 % de lo que alguien escribe, solo por el sonido. Aquí se oye un caso real y puedes probar con el tuyo.",
    },
    {
        ruta: "/investigacion/veneno", nombre: "Veneno en los datos", pregunta: "¿Cuántos documentos hacen falta para envenenar un modelo?", hacer: "Probar la palabra clave", toma: "Dos minutos", busca: "envenenamiento de datos data poisoning puerta trasera backdoor anthropic 250 documentos sudo modelo de lenguaje seguridad entrenamiento",
        resumen: "Anthropic mostró que 250 bastan, sin importar el tamaño. En chico también pasa: al modelo grande le bastan 50 y el más chico necesita unos 150.",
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
/** Lo que se ve al llegar a /investigacion: por la pregunta que responden, y en cada tema lo más nuevo primero. */
export const TEMAS: readonly { nombre: string; rutas: readonly string[] }[] = [
    { nombre: "¿Se puede saber antes?", rutas: ["incendio", "relaves", "terremotos"] },
    { nombre: "Mirar desde el satélite", rutas: ["bofedal", "territorio"] },
    { nombre: "Lo que no se nota", rutas: ["teclado", "invisible", "idiomas"] },
    { nombre: "Personas y máquinas", rutas: ["hora", "hmi", "hmi/planta"] },
].map((t) => ({ ...t, rutas: t.rutas.map((r) => `/investigacion/${r}`) }));
/** Las que repiten un estudio ajeno o se contestan en un minuto: van plegadas al final para que no tapen a las demás. */
export const CORTAS: readonly string[] = ["aprende", "ruido", "veneno", "subliminal", "acertijo", "adivinar", "calibracion", "huella", "pizza", "lecturas"].map((r) => `/investigacion/${r}`);
export const lineaDe = (ruta: string): LineaInvestigacion => LINEAS.find((l) => l.ruta === ruta)!;
