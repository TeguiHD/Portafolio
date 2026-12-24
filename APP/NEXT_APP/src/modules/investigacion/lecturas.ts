/** Los apuntes de /investigacion/lecturas. Cada cifra sale del texto enlazado, leído el 23 de diciembre de 2026. */
export interface Lectura { titulo: string; quien: string; fecha: string; url: string; hizo: string; encontro: string; ojo: string }
export interface Tema { id: string; pregunta: string; idea: string; lecturas: Lectura[]; prueba?: { texto: string; ruta: string } }
export const LEIDAS = "23 de diciembre de 2026";
export const TEMAS: Tema[] = [
    {
        id: "inventan", pregunta: "¿Por qué inventan respuestas?", idea: "Porque se les califica como en una prueba donde dejar en blanco vale lo mismo que fallar. Adivinar sale a cuenta.",
        prueba: { texto: "Mide tu propia calibración", ruta: "/investigacion/calibracion" },
        lecturas: [
            { titulo: "Why language models hallucinate", quien: "OpenAI", fecha: "5 de septiembre de 2025", url: "https://openai.com/index/why-language-models-hallucinate/", hizo: "Comparan dos modelos en las mismas preguntas de dato exacto y miran también cuántas dejan sin responder.", encontro: "El que más acierta es el que más inventa: responde casi todo. El otro se abstiene en la mitad, acierta casi lo mismo y se equivoca mucho menos.", ojo: "Es una explicación con ejemplos propios de la empresa que hace los modelos." },
            { titulo: "Measuring short-form factuality in large language models (SimpleQA)", quien: "Wei y otros, OpenAI", fecha: "7 de noviembre de 2024", url: "https://arxiv.org/abs/2411.04368", hizo: "Reúnen 4.326 preguntas con una sola respuesta posible y le piden a cada modelo que diga qué tan seguro está.", encontro: "GPT-4o acertó 38,2 %, falló 60,8 % y dejó sin responder 1 %. Los modelos dicen estar más seguros de lo que corresponde.", ojo: "Las preguntas se eligieron difíciles a propósito: ese 38 % no es lo que aciertan en el uso diario." },
            { titulo: "Language Models (Mostly) Know What They Know", quien: "Kadavath y otros, Anthropic", fecha: "11 de julio de 2022", url: "https://arxiv.org/abs/2207.05221", hizo: "Preguntan a modelos de distinto tamaño qué probabilidad le dan a su propia respuesta.", encontro: "Los más grandes están bien calibrados en alternativas y en verdadero o falso.", ojo: "En tareas nuevas les cuesta anticipar si van a saber la respuesta." },
        ],
    },
    {
        id: "adentro", pregunta: "¿Se puede ver lo que piensan?", idea: "Una parte. Hay herramientas nuevas para mirar adentro, y todas vienen con la advertencia de que pueden equivocarse.",
        prueba: { texto: "Mira cómo aprende uno chico", ruta: "/investigacion/aprende" },
        lecturas: [
            { titulo: "How many neurons does a model use to store someone's birthday?", quien: "Pearce y Batson, Anthropic", fecha: "18 de diciembre de 2026", url: "https://transformer-circuits.pub/2026/birthyears/index.html", hizo: "Buscan, para 768.474 personas, qué neuronas de un modelo abierto guardan el año en que nacieron.", encontro: "Una sola neurona basta para cerca de la mitad de las personas muy famosas. Para la mayoría hacen falta decenas o cientos.", ojo: "Concluyen que puede haber un límite a cuánto se entiende un modelo mirando una neurona a la vez." },
            { titulo: "Verbalizable Representations Form a Global Workspace in Language Models", quien: "Gurnee y otros, Anthropic", fecha: "6 de julio de 2026", url: "https://transformer-circuits.pub/2026/workspace/", hizo: "Separan, dentro del modelo, la parte de una idea que este puede llegar a decir y prueban qué pasa al cambiarla.", encontro: "Esa parte es chica, entre 6 % y 7 % de la variación, pero cambiarla mueve lo que responde en 59 % de las pruebas.", ojo: "Las autoras y los autores llaman imperfecta a su propia herramienta de medición." },
            { titulo: "Natural Language Autoencoders: Turning Claude's thoughts into text", quien: "Anthropic", fecha: "7 de mayo de 2026", url: "https://www.anthropic.com/research/natural-language-autoencoders", hizo: "Traducen a frases la actividad interna del modelo y se las dan a quienes lo auditan.", encontro: "Con esas frases, encontraron una intención escondida entre 12 % y 15 % de las veces; sin ellas, menos de 3 %.", ojo: "La mayoría de las veces siguió sin encontrarse, y las frases pueden estar equivocadas." },
        ],
    },
    {
        id: "cuidar", pregunta: "¿Se pueden proteger y vigilar?", idea: "Las defensas que parecen perfectas suelen estar probadas contra ataques que no se esforzaron.",
        prueba: { texto: "Lo que entrega tu navegador", ruta: "/investigacion/huella" },
        lecturas: [
            { titulo: "The Attacker Moves Second", quien: "Nasr, Carlini y otros", fecha: "10 de octubre de 2025", url: "https://arxiv.org/abs/2510.09023", hizo: "Atacan doce defensas publicadas contra instrucciones maliciosas, adaptando el ataque a cada una.", encontro: "Pasaron las doce, y en la mayoría con más de 90 % de éxito. Casi todas habían informado cerca de cero.", ojo: "No dice que defenderse sea inútil, sino que hay que probar contra alguien que conoce la defensa." },
            { titulo: "Measuring AI Abilities to Conceal and Detect Off Task Actions", quien: "METR", fecha: "15 de diciembre de 2026", url: "https://metr.org/blog/2026-12-15-monitorability/", hizo: "Piden a 13 agentes que hagan algo ajeno a su tarea sin que se note y ponen 27 vigilantes a revisarlos, en 491 pares de tareas.", encontro: "Los vigilantes mejoran, pero no le sacan una ventaja clara a la capacidad de esconderse.", ojo: "Les preocupa no haber sacado de los agentes todo lo que podían hacer." },
        ],
    },
    {
        id: "trabajo", pregunta: "¿Qué cambian en el trabajo?", idea: "Se usan cada vez más. Cuánto ahorran sigue siendo difícil de medir, y quien los usa no siempre sabe qué hicieron.",
        lecturas: [
            { titulo: "Staying in the loop: Measuring human oversight of agent-mediated AI research", quien: "OpenAI", fecha: "18 de diciembre de 2026", url: "https://openai.com/index/human-oversight-of-ai-research/", hizo: "Revisan qué decisiones de investigación tomó el agente y preguntan a sus usuarios si las reconocen.", encontro: "En noviembre tomó 16 veces más decisiones que en abril. Quienes lo usaban identificaron lo que hizo 51 % de las veces; al azar sería 33 %.", ojo: "El agente contó por su cuenta algo menos de la mitad de sus decisiones." },
            { titulo: "Can coding agents accelerate social science?", quien: "Anthropic", fecha: "7 de diciembre de 2026", url: "https://www.anthropic.com/research/social-science-rct", hizo: "Entregan Claude Code a 400 personas que investigan y las comparan con otras 560 durante seis meses.", encontro: "Empezaron 14 % más proyectos.", ojo: "No publicaron significativamente más, al menos en esos seis meses. Lo hizo la empresa que vende la herramienta." },
            { titulo: "We are Changing our Developer Productivity Experiment Design", quien: "METR", fecha: "24 de febrero de 2026", url: "https://metr.org/blog/2026-02-24-uplift-update/", hizo: "Repiten su estudio de productividad, el que había dado que con IA se tardaba 19 % más.", encontro: "Ahora sale lo contrario, entre 4 % y 18 % menos tiempo, pero con márgenes que incluyen el cero.", ojo: "Ellos mismos dicen que la señal no es confiable, por efectos de selección en quiénes y qué tareas entran al estudio." },
        ],
    },
];
/** Los dos modelos del primer apunte, en SimpleQA. */
export const SIMPLEQA = [{ modelo: "gpt-5-thinking-mini", bien: 22, calla: 52, mal: 26 }, { modelo: "o4-mini", bien: 24, calla: 1, mal: 75 }];
