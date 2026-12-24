/** Las líneas de /investigacion que están abiertas a todos. La reservada se enlaza desde la página, sin entrar al mapa del sitio. */
export interface LineaInvestigacion { ruta: string; pregunta: string; nombre: string; resumen: string; /** Lo que dice el enlace y cuánto toma. */ hacer: string; toma: string; /** Con qué más se busca. */ busca: string }
export const LINEAS: LineaInvestigacion[] = [
    {
        ruta: "/investigacion/aprende", nombre: "Un modelo desde cero", pregunta: "¿Cómo aprende a escribir una máquina?", hacer: "Entrenarlo", toma: "Un minuto", busca: "entrenar modelo de lenguaje transformer red neuronal ia llm gpt atención",
        resumen: "Un modelo de lenguaje chico se entrena en tu navegador, desde el azar, y ves cuándo aprende y cuándo empieza a memorizar.",
    },
    {
        ruta: "/investigacion/huella", nombre: "La huella de tu navegador", pregunta: "¿Qué entrega tu navegador sin preguntarte?", hacer: "Ver mi huella", toma: "Un minuto", busca: "huella digital fingerprint privacidad rastreo incógnito cookies teclado ritmo",
        resumen: "Lo que cualquier página sabe de ti al abrirla, y una prueba para ver si te reconoce en una ventana de incógnito.",
    },
    {
        ruta: "/investigacion/calibracion", nombre: "Calibración", pregunta: "¿Sabes cuánto sabes?", hacer: "Responder", toma: "Tres minutos", busca: "confianza seguridad brier alucinaciones preguntas comunas",
        resumen: "Veinte preguntas sobre Chile en las que también dices qué tan seguro estás. Al final ves si tu confianza calza con tus aciertos.",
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
