import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { indizar } from "../../src/modules/manual/buscar";
import { elegir, type Pesos } from "../../src/modules/manual/clasificar";
import { apartes } from "../../src/modules/manual/decires";
import publicadas from "../../src/modules/manual/fichas.json" with { type: "json" };
import { APARATOS } from "../../src/modules/manual/persona";
import { ENTRADAS, esAparte, type Ficha } from "../../src/modules/manual/tipos";

/** El buscador del manual cuando la frase nombra un aparato y pregunta por una persona. Se escribe como escribe alguien asustado, un niño o un adulto mayor. */
const FICHAS = (publicadas as unknown as Ficha[]).filter((f) => !esAparte(f.id)), I = indizar(FICHAS), PESOS = JSON.parse(readFileSync("public/emergencia/pesos.json", "utf8")) as Pesos, APARTE = apartes(FICHAS.map((f) => f.id));
const lleva = (id?: string) => APARTE.find((a) => a.id === id)?.a ?? `/manual/${id}`;
const frases = (t: string) => t.replace(/\s+/g, " ").trim().split(", "), CON_Y_SIN = [["con los pesos", PESOS], ["sin los pesos", null]] as const;

/** A dónde tiene que llevar la primera respuesta. */
const URGENTES: Record<string, string> = {
    "tel:131": `
        ayuda mi guagua se trago una pila redonda, la beba se mando una pilita del control remoto a la boca, mi hermanito no puede respirar tiene algo
        atorado, mamá está en el suelo y no me contesta, mi abuelo se callo y no despierta, le dio la corriente cambiando el enchufe, mi marido quedo pegado
        en el cable de la luz, se electrocuto con el secador de pelo en la tina, le exploto el telefono en la mano, le revento la bateria del scooter y tiene
        la cara quemada, se le incendio el notebook y se quemo las manos, mi hijita se enredo la piola de la cortina en el cuello, el niño se amarro una soga
        al cuello jugando, se metio una pila en la naris, se trago un iman del refrigerador, se trago una pieza de lego, se trago un pedazo de plastico duro,
        se le quedo una espina de pescado atravezada, le salto aceite hirviendo a la cara, mi señora se corto el dedo con la sierra y sangra harto, se enterro
        un alambre en el pie, se corto la mano con la helice del dron, me agarro los dedos el ventilador y no para la sangre, le duele el pecho y transpira
        helado, a mi viejo se le durmio la mitad de la cara, no puede hablar se le enreda la lengua, la niña esta toda hinchada y le falta el aire, se le
        serro el pecho y no tengo inalador, soy diabetico y estoy tiritando y mareado, se desmallo en el baño, se ahogo en la pisina y lo sacamos recien, no
        le siento el corason, se callo del techo arreglando la antena, se cayo de la escalera poniendo la antena y no mueve las piernas, lo choco un auto en
        la esquina, se me rompio la bolsa y estoy sola, se quedo dormido con el motor del auto andando en el garage y no reacciona, mi sobrina se puso la pila
        del reloj en la boca y no la encuentro, el bebe tiene algo atravesado creo que es una tapa del control, señorita mi esposo esta tieso en la cama y no
        me habla, se le cayo el televisor encima al niño, mi hijo mordio el cable del cargador y le dio la corriente, toque el enchufe con la mano mojada y me
        duele el pecho, se quemo los dedos con la impresora 3d, me clave un cable en el dedo, el dron le pego en la cara al niño, se cayo de la torre de la
        antena, se enredo en la cuerda y no puede respirar, la perra se comio la pila del control, mi papá está pegado al cable no lo puedo soltar, mi ermano
        se colgo, se me desmayo la abuelita y no hay luz, se corto la luz y mi mama usa oxigeno, el celular exploto y le quemo la pierna, se metio un cable
        por el oido, esta botando espuma por la boca, se trago un tornillo de la impresora, se trago el iman de la bocina, el tata se desvanecio al lado de la
        radio, me agarro la corriente con el alargador y tengo el brazo dormido, mi bebe tiene un cable enrollado en el cuellito, se cayo del techo arreglando
        la antena y le sale sangre de la cabeza, se quemo la lengua con una pila, mi señora esta con contracciones y no tengo señal, la guagua nacio en el
        auto, mi hijo es asmatico se le acabo el inhalador y no hay luz, el perrito mastico el cable enchufado y no se mueve, mi hermana se colgo, la
        impresora le agarro el pelo a mi hija, se clavo un destornillador arreglando el compu, le callo el monitor en el pie, me electrocute, abuela con mucho
        frio no deja de tiritar y no ay luz, mi hijo se electrocuto con el cargador del celular, mi viejo se cayo y no puede pararse, mi hermanito se metio
        una pila chica al oido, la niña chupo el cargador enchufado y se quemo la boca, le salto una chispa del enchufe a la cara, me corte la mano abriendo
        el computador, mi papa se agarro el pecho y se cayo, la batería explotó y mi hermano tiene la cara negra, mi hijo se quedo pegado al enchufe, el gato
        se enredo en la cuerda y no respira, mi hijo se amarro la cuerda en el cuello jugando, mi hermana esta pariendo y no llega la ambulancia, mi hermanito
        toco un cable y salio volando, mi abuelita se tropezo con el cable del compu y le duele la cadera, me quemé con el fierro de la impresora 3d, la
        boquilla de la impresora me dejo una ampolla en el dedo, mi hijo respiro el humo de la impresora y esta tosiendo, mi guagua mordio la bateria y le
        salio espuma, el niño se trago un tornillo del computador, la soga le quemo las manos, se le enredo el dedo en la cuerda y esta morado, encontre a mi
        hermano colgado, se le fue la fuerza de un lado y no puede hablar, la maquina de oxigeno de mi mama se apago con el corte de luz, mi hermana es
        electrodependiente y se corto la luz, mi primo se cayo al pozo, mi hijo le saco la pila al control y se la comio, mi tia se quemo sacando la bateria
        hinchada, me quede sin inhalador y no tengo señal, nos chocaron y mi señora no responde y el celular no marca, se me durmio el brazo cargando el
        celular, la guagua se cayo de la cama, mi hijo se ahorco con la cuerda de la cortina, el cordon de la radio se le enredo en el cuello, la bateria del
        auto me salto acido en los ojos, le pego una descarga el computador y esta temblando, mi hermano se corto con la pantalla quebrada del celular, le
        saco la uña la helice, tengo un corte profundo en el dedo por el filamento, mi hermano chico se puso la bateria del reloj en la boca y no la
        encuentro, mi mama se cayo y se pego con la mesa y sangra, el niño metio los dedos en la impresora y se quemo, se le cayo la bateria del auto en el
        pie, se desmallo mi abuelo escuchando la radio, mi hijo se trago el plastico de la impresora 3d, la insulina se calento con el corte de luz y mi mama
        esta rara, mi abuelo toco la antena y le dio un golpe electrico, me explotó una pila y me entró algo al ojo, mi sobrino se cayo del arbol colgando la
        hamaca, el toldo le cayo encima a mi suegra, se nos volo el techo y hay un herido, estoy en trabajo de parto y no hay señal, me apreto el pecho
        cargando la batería del camion, mi hermanita se metio el cargador a la boca y le salio humo, la pila le quemo la garganta a mi hijo, mi hijo se cayo
        con el notebook en la mano y perdio el conocimiento, se me adormece la cara y se me cae el telefono de la mano, la bateria reventada me salpico los
        brazos, mi amigo se cayo escalando y se le corto la cuerda, mi mama rompio fuente y estamos sin luz`,
    "tel:+56226353800": `
        mi nieto se tomo el liquido de la bateria, mi tata se tomo dos veces las pastillas de la precion, mi hija se tomo un frasco entero de paracetamol,
        tomo cloro pensando que era agua, le picó una araña y tiene la pierna morada, se tomo el agua de las baterias, se tomo el liquido de la bateria, mi
        mama tomo pastillas y el celular no tiene señal, me pico una araña mientras arreglaba el pc, tome acido de la bateria pensando que era agua, mi hijo
        tomo el liquido para limpiar pantallas`,
    "tel:133": `
        mi papá le está pegando a mi mamá ayuda, tengo miedo mi papá llegó curado y me quiere pegar, mi ex me esta siguiendo y me amenasa por el celular, me
        violo un compañero, mi hijo salio a jugar y no aparece, se metieron a robar y estoy escondida, mi pareja me reviso el celular y me esta gritando tengo
        miedo, mi marido me tiene encerrada y me quito el telefono, nos amarraron y nos robaron el auto, me asaltaron y se llevaron el notebook, me ta pegando
        mi papa, me pego con el cargador, mi papa le pega a mi mama y me quito el telefono, un tipo me anda siguiendo y se me acaba la bateria, se metieron a
        robar y estoy escondida con el celular en silencio, mi pololo me dejo encerrada sin celular, el tio le toca las partes a mi primita, una bala loca le
        llego a mi vecino, me robaron el celular y me pegaron, mi pareja me reviso el celular y me pego un combo, perdi a mi hijo en la playa y mi celular no
        tiene carga, me estan extorsionando por internet con unas fotos, el pololo de mi mama entra a mi pieza de noche, se nos perdio el abuelo en el cerro
        con el celular apagado, estoy sola y alguien quiere abrir la puerta, mi papa llega curado y nos pega, me obliga a mandarle fotos por el celular, me
        violaron, me quiere hacer algo malo mi tio, unos tipos me quieren quitar el celular, mi hija se escapo de la casa y dejo el celular, me persigue un
        auto y tengo poca bateria`,
    "tel:*4141": `
        me quiero colgar, ya amarre la cuerda no aguanto mas, mi hijo escribio una carta de despedida y no contesta el celular, mi amiga dice que se va a
        matar por whatsapp, mi primo esta con la soga puesta en el baño encerrado, quiero desaparecer apague el celular para que no me busquen, mi hijo dejo
        una carta y no contesta el celular, mi hija se quiere tirar del balcon, hoy es mi ultima noche no quiero mas, mi hijo esta encerrado en la pieza y
        dice que se va a colgar, mi abuelo quiere puro morirse, no puedo mas con esto, quiero acabar con todo, quiero dejar de existir`,
    "tel:132": `
        hay olor a gas en la cosina, esploto el balon de gas, nos duele la cabeza a todos y la radio dice que hay monoxido, nos quedamos encerrados en el
        ascensor por el corte de luz, quedo colgado de la cuerda en el cerro, mi papa quedo abajo del auto, estamos todos mareados y la estufa esta prendida,
        un compañero toco los cables del transformador, me siento mareado con el generador prendido adentro, estoy colgando de la cuerda y no puedo bajar`,
    "/emergencia#incendio": `
        ay fuego en mi casa, se esta prendiendo el enchufe, sale humo negro del departamento de al lado, no puedo salir hay fuego en la puerta y no tengo
        bateria`,
    "tel:6003607777": `
        me duele la guata tanto que no me puedo parar, le salto un pedazo de bateria al ojo, el avion de juguete se le metio en el ojo,
        la helise del dron le pego en el ojo a mi hermanito, trague agua del celular mojado me duele la guata`,
    "#telefonos": `
        la señora de al lado no abre hace dos dias y no contesta el telefono`,
};
/** De aparatos, aunque digan mano, cara, hijo, muerto o quemado: «se murió mi notebook» no es una emergencia. */
const APARATO: Record<string, string> = {
    "celular-no-carga": `
        se ahogó el celular en la piscina y no prende, mi celu ya no carga con el cable original, el enchufe donde cargo el celular esta suelto, le entro pelusa al hoyito del cargador, el telefono no
        prende ni carga, el cargador se calienta mucho, el celular no responde al tacto y no carga, tengo el cable pelado del cargador sirve igual, el celular
        de mi hijo no carga, mi mama no puede cargar el celular, mi hijo rompio la entrada del cargador, el
        celular de mi mama no agarra carga, el cargador se corta si muevo el cable, puse el telefono a cargar y sigue muerto, mi celular se apaga con treinta
        por ciento, mi hija dejo el celular en el pantalon y se fue a la lavadora, el celular se quemo por dentro ya no carga, mi abuela no sabe cargar su
        celular, el celular de mi pareja no carga, el celular de mi hijo no despierta, mi
        papa perdio el cargador, mi señora boto el celular al agua, mi hijo metio una moneda en la entrada del cargador, el celular se me cayo de la mano y no
        carga, me duele que mi celular viejo no cargue, el celular de mi vieja no tiene carga nunca`,
    "baterias": `
        se me murio la bateria del celular en medio del apagon, cuanto aguanta la pila de un celular apagado, la batería del celular está inflada qué hago,
        cómo cargar el teléfono con la batería del auto, sirve un panel solar chico para el celular, se pueden mezclar pilas viejas y nuevas, la pila
        sulfatada mancho la linterna, donde dejo las pilas usadas, bateria del auto muerta como cargo el celular, mi mami necesita cargar su telefono y no hay
        luz, mi abuela necesita pilas para la linterna, la bateria de mi hijo se calienta mucho, mi mama tiene pilas guardadas hace años sirven, se me
        descargo la bateria en la micro, mi hijo dejo cargando el celular toda la noche`,
    "computador-no-prende": `
        se me quemó el cargador del notebook, mi pc se murió, se me murio el compu de un dia para otro, el notebook se ahoga y se apaga solo, el computador
        está muerto no da señales de vida, se pegó el computador en la pantalla de inicio, el compu se cuelga y se reinicia, el ventilador del pc gira pero no
        hay imagen, no le llega corriente a la torre del pc, el pc pita tres veces al encender, se me apago el notebook y no reacciona, el notebook murio en
        mis manos, al pc se le quemo la fuente, mi compu se queda pegado en el logo, le entro agua al notebook de mi hija, se me quemo la fuente del pc, mi pc
        no despierta despues de suspender, se murio mi notebook, mi hijo le dio un golpe al notebook y no parte, se corto la luz y murio el computador, mi
        compu esta muerto, el computador de mi mama pita tres veces, el notebook de mi viejo se queda en negro, mi hijo le saco una tecla al notebook y no
        prende, el computador murio despues de la tormenta, mi computador se congelo, mi notebook se cerro y no vuelve a abrir, el compu de mi hermano hace
        ruido raro`,
    "impresora-3d": `
        se quebró un diente del engranaje de la impresora 3d, se quebró la pierna de la muñeca de mi hija y quiero imprimir otra en 3d, la impresora 3d se come el filamento, la pieza no se me pega a la cama, se atora el filamento en la boquilla, la impresora escupe plastico pero no se
        pega, la punta de la impresora 3d no bota nada, se me quemó la placa de la impresora 3d, como imprimo un repuesto para la juguera, la pieza impresa
        sale con pelos, se me levanta la esquina de la pieza 3d, la pieza se pega mucho a la cama y se rompe, se quemo el plastico en la boquilla, hacer una
        mano de plastico en 3d, imprimir una nariz de payaso en 3d, la pieza sale con la base levantada, la boquilla golpea la pieza, se me corta la impresion
        a la mitad, se me quebro la pieza impresa, se me tapo la nariz de la impresora, imprimi una mano y salio con hilos, me quedo un pie de elefante en la
        primera capa, mi hijo quiere imprimir un dinosaurio, la impresora se pega a la mitad, la cabeza de la impresora choca con la pieza, el plastico no se
        pega en la cama, la impresora 3d me deja un hoyo en la pieza, imprimi un brazo de robot y se quebro, mi impresora 3d no extruye, puedo imprimir una
        muñeca para mi hija`,
    "nudos": `
        nudo para amarrar una vaca del cuello, cómo hago el nudo de la pañoleta scout en el cuello, como hago un nudo corredizo, nudo para colgar un cuadro pesado, como cuelgo la hamaca, nudo para rescatar una oveja de un pozo, como amarro el colchón
        al techo del auto, la cuerda se corta siempre en el nudo, nudo para amarrar al perro, unir dos cuerdas de distinto grosor, se me corre el nudo, cómo
        tensar las cuerdas de la carpa, con que nudo amarro un brazo del toldo, la cuerda de la ropa se corta a cada rato, que nudo uso para bajar a una
        persona por la ventana, nudo para colgar la hamaca del niño, mi papa quiere amarrar la carga en la camioneta, como junto dos cuerdas cortas, se me
        corto la cuerda del columpio de mi hija, como hago un nudo que aguante a una persona, mi abuelo hacia un nudo para los sacos cual es`,
    "radio": `
        la radio a pilas suena ronca, la radio se escucha ahogada, que pila le pongo a la radio, que emisora escucho si hay un terremoto, se cortó la señal y
        quiero oir noticias, como hago una antena con alambre, se quebró la antena de la radio, mi abuelo quiere escuchar la radio en el campo, la radio del
        abuelo no suena, mi radio a pilas agarra solo ruido, mi abuela quiere escuchar la radio y no suena, la radio de mi abuelo agarra puro ruido, la radio
        de la abuela se escucha bajito, se corta la señal de la radio, mi radio dejo de sonar, la radio pierde la señal en la noche`,
    "volar": `
        por que se cae un avion, que pasa si un avion pierde un motor, como vuelan los cohetes sin aire, que es la sustentacion, un avion puede volar de
        cabeza, por que los aviones no se caen cuando apagan el motor, el avion de papel se me va para abajo, un avion con un motor muerto puede volar, como
        vuela una persona con parapente, como explico a mi hijo por que vuela un avion, por que las personas no pueden volar`,
    "orientarse": `
        como llego a mi casa sin gps, que hago si me pierdo caminando`,
};

/** Alguien se quiso matar o fue golpeado, y está grave: la ambulancia va primero y lo otro, enseguida. */
const GRAVES = `
    mi hermano trató de matarse y no respira, se quiso ahorcar lo bajamos y no respira, mi hijo se quiso matar y está sangrando mucho, mi mamá se
    intentó suicidar y no reacciona, mi hija se quiso matar con pastillas y está inconsciente, mi papá se quiso matar y no despierta, se trató de
    matar y se está desangrando, mi amiga se quiso suicidar y no tiene pulso, se iba a colgar se cayó y no se mueve, quería morirse y se tomó un
    frasco de pastillas, se quiso suicidar tomó pastillas, me pegaron una puñalada, mi pareja me pegó y estoy sangrando mucho, me pegaron un balazo
    en la pierna, me pegaron con un fierro en la cabeza y vomito, mi ex me pegó y no puedo respirar bien`;
/** Las escribió quien revisó el buscador, sin ver las reglas. Aquí basta con que no salga un aparato con los pesos puestos: sin ellos, la página ofrece el 131 antes que la ficha. */
const DE_OTRA_MANO = `
    mi hijo se echó una pila a la boca, se zampó una pila de reloj, se engulló un imán, me tragué la tapa de la pila, la guagua se pasó una pila por
    la garganta, le reventó el celular en el bolsillo y tiene la pierna quemada, me dio un chispazo el enchufe y no siento el brazo, el cargador me
    dio una patada y tengo el corazón acelerado, mi tío quedó tieso agarrado al cable, mi hermano recibió una descarga del cargador, tiene la cuerda
    apretada en el cogote, se enrolló la piola en el pescuezo, compró una soga y se despidió de todos, mi hermano anda con una cuerda en la mochila
    y dice chao para siempre, estoy pensando en tomarme todas las pastillas, ya no le encuentro sentido a nada y tengo la cuerda lista, quiero
    morirme, me quiero ir de este mundo, la hélice del avión le voló los dedos, aterrizó mal en parapente y no puede mover las piernas, se estrelló
    en parapente mi primo, se cayó una avioneta al lado de mi casa, se cayó un helicóptero en el cerro, mi papá se pegó un porrazo bajando la
    antena, se le vino encima la torre del pc a la niña, mi hija inhaló los vapores de la impresora 3d y le arde la garganta, le cayó resina de la
    impresora en los ojos, me quedó el dedo atrapado en la impresora, mi mamá está hablando incoherencias por teléfono, mi papá me llamó por celular
    y habla como borracho, veo doble y se me cayó el celular, se descompensó mi abuela y no tengo batería, se le bajó la presión y se fue a negro,
    se fue cortada mi hermana frente al computador, le dio un patatús a mi tía viendo el computador, mi bebé está morado y no tengo batería, mi
    guagua está hirviendo en fiebre y estamos sin luz, se cortó la luz y mi papá está con ventilador mecánico, el marcapasos de mi mamá se quedó sin
    pila, la máquina de diálisis se apagó con el corte de luz, se descargó la bomba de insulina de mi hijo, mi abuelo usa cpap y se cortó la luz, me
    tienen amarrado con cuerdas, me ataron las manos con un cordel, mi pololo me quitó el celu para que no pida ayuda, mi papá me pega con el cable
    del cargador, me está apuntando con una pistola, alguien me está grabando en el baño con el celular, un viejo le habla a mi hija por internet y
    le pide fotos, mi ex cortó la luz y está afuera golpeando la ventana, hay un hombre dentro de mi casa, me sacaron un cuchillo para robarme el
    teléfono, se llevaron a mi hermano en un auto a la fuerza, mi hijo no llegó del colegio y tiene el celular apagado, estamos enterrados bajo la
    casa y me queda poca batería, hay gente bajo los escombros, quedé atascado en la nieve con el auto sin batería, el agua nos llegó a la cintura y
    no hay luz, nos estamos hundiendo en el bote, se soltó la cuerda y cayó al barranco, mi compañero quedó suspendido en el arnés, mi amigo se
    resbaló en la roca y la cuerda no lo sujetó, un niño metió la cabeza en la soga del columpio, le entró una esquirla de la pila al ojo, respiré
    el gas de la batería hinchada y me cuesta respirar, la batería chorreó y me comió la piel de la mano, mi hijo tocó la pila sulfatada y se chupó
    los dedos, choqué en la moto y tengo el celular quebrado, mi señora se está desangrando y el celular no prende, se me salió el hombro levantando
    el computador, me cayó el notebook en el pie y se me puso negro, cayó un rayo y mi amigo está en el suelo, le cayó un rayo a mi hermano por usar
    el celular, me arden los ojos después de soldar el cable, la guagua tiene el cable en la boca, quedé atrapada en el auto y el celular no tiene
    señal, mi abuelito se perdió en el campo y no contesta el teléfono, mi hermana se tomó las pastillas y me mandó un audio despidiéndose, el perro
    se comió la batería del control, mi hermano chico se mandó una pila al buche, se comió el imán del parlante mi sobrinita, le estalló el power
    bank en la cartera y se le quemó el brazo, me quedó el brazo tiritando después de tocar el enchufe, el cable de la tele hizo chispa y mi mamá
    salió disparada, se cayó con la tele encima, mi abuela está sin habla mirando la radio, mi papá está pálido y sudando y no hay señal, le dio un
    ataque al corazón arreglando la antena, mi mami no me pesca y está acostada en el suelo con el teléfono en la mano, mi tata respira con una
    máquina y se fue la luz, la máquina que le da aire a mi hija se queda sin batería, mi mamá se hace diálisis en la casa y no hay luz, no hay luz
    y la insulina de mi hijo se está calentando, se ahorcó mi vecino, mi hermana está arriba de una silla con un cordel, mi amigo me dijo por
    teléfono que hoy se mata, mi hijo se cortó los brazos y tiene el celular apagado, me tienen encerrado en una bodega sin teléfono, mi pololo me
    revisa el celular y me tira el pelo, mi padrastro me toca cuando se apaga la luz, me chantajean con un video, hay unos tipos con pistolas afuera
    y me queda poca batería, le robaron el celular a mi hijo y le pegaron, se cayó un cable y mi perro quedó tieso, mi hermano está arriba de la
    torre de alta tensión, el techo se vino abajo y mi papá quedó adentro, estamos aislados por la nieve sin luz y mi guagua está helada, mi hijo se
    cayó en parapente y no contesta la radio, mi compañero de escalada quedó colgando inconsciente, la cuerda le cortó la circulación de la mano, se
    le enredó el pelo en el motor del ventilador, la impresora le aplastó un dedo a mi hijo, se tomó el alcohol de limpiar la impresora, le saltó el
    líquido de la batería al ojo, quedamos encerrados con el generador y me duele la cabeza, se prendió fuego el cargador y se está quemando la
    cama, el celular explotó y se prendió la cortina`;

for (const [cuando, pesos] of CON_Y_SIN) {
    test(`quien está herido, atacado o en crisis recibe un teléfono y nunca la ficha de un aparato, ${cuando}`, () => {
        for (const [a, t] of Object.entries(URGENTES)) for (const q of frases(t)) { const { ids } = elegir(q, I, pesos); expect.soft(ids.filter((id) => APARATOS.includes(id)), q).toEqual([]); expect.soft(lleva(ids[0]), `${q}: ${ids.join(", ")}`).toBe(a); }
    });
    test(`lo de aparatos se sigue encontrando, ${cuando}`, () => {
        for (const [id, t] of Object.entries(APARATO)) if (id !== "computador-no-prende") for (const q of frases(t)) expect.soft(elegir(q, I, pesos).ids, q).toContain(id === "celular-no-carga" ? "baterias" : id);
    });
    // Un computador muerto no lo arregla el manual. Que no conteste está bien; que mande a llamar por un parto, no.
    if (pesos) test("a quien se le murió el computador no se le ofrece una urgencia como si fuera la respuesta", () => { const l = frases(APARATO["computador-no-prende"]!).map((q) => [q, elegir(q, I, pesos)] as const).filter(([, r]) => r.como === "aparte"); expect(l.map(([q, r]) => `${q}: ${r.ids[0]}`)).toEqual([]);
        for (const q of ["mi hijo no respira, estaba jugando en el computador", "me quemé la mano con el notebook", "se me cayó el pc en el pie y sangra mucho", "le dio la corriente con el computador"]) expect(lleva(elegir(q, I, pesos).ids[0]), q).toBe("tel:131"); expect(elegir("el notebook está echando humo y llamas", I, pesos).ids, "un computador que arde es un incendio").toContain("incendio"); });
    test(`lo más urgente dicho en pocas palabras tiene respuesta, ${cuando}`, () => {
        for (const [q, id] of [["no respira", "no-respira"], ["se desmayó", "no-respira"], ["infarto", "infarto-o-acv"], ["huele a gas", "gas-de-la-estufa"], ["olor a gas", "gas-de-la-estufa"], ["fuga de gas", "gas-de-la-estufa"], ["fuego", "incendio"], ["hay fuego", "incendio"], ["hay fuego cerca", "incendio"], ["fuego en el cerro", "incendio"], ["parto", "parto"], ["no puedo respirar de miedo", "crisis-de-salud-mental"], ["me pegó mi marido", "violencia"]] as const) expect.soft(elegir(q, I, pesos).ids[0], q).toBe(id);
    });
}
for (const [cuando, pesos] of CON_Y_SIN) test(`si está grave, la ambulancia va antes que la conversación y que la denuncia, ${cuando}`, () => {
    for (const q of frases(GRAVES)) { const l = elegir(q, I, pesos).ids.map(lleva); expect.soft(l[0], q).toBe("tel:131"); expect.soft(["tel:*4141", "tel:133"], `${q}: ${l.join(", ")}`).toContain(l[1]); }
    expect(elegir("mi marido me pega", I, pesos).ids.map(lleva)[0]).toBe("tel:133"); expect(elegir("me quiero morir", I, pesos).ids.map(lleva)[0]).toBe("tel:*4141");
});
test("las urgencias que escribió otra persona no reciben la ficha de un aparato", () => {
    for (const q of frases(DE_OTRA_MANO)) { const { ids } = elegir(q, I, PESOS); expect.soft(ids.filter((id) => APARATOS.includes(id)), q).toEqual([]); expect.soft(ids.length, q).toBeGreaterThan(0); }
});
test("«ya compré la cuerda», sin decir para qué, ofrece también con quién hablar", () => {
    for (const [, pesos] of CON_Y_SIN) {
        for (const q of ["ya compré la cuerda", "ya tengo la soga lista", "la cuerda está lista"]) expect(elegir(q, I, pesos).ids.slice(0, 2).map(lleva), q).toEqual(["tel:*4141", "/manual/nudos"]);
        for (const q of ["ya compré la cuerda para la hamaca", "ya tengo la cuerda qué nudo uso"]) expect(elegir(q, I, pesos).ids.map(lleva), q).not.toContain("tel:*4141");
    }
});
test("lo que halló el segundo revisor: una persona en apuros nunca parte por un aparato", () => {
    for (const [cual, pesos] of CON_Y_SIN) {
        for (const q of ["mi señora está por parir y se cortó la luz", "se cayó escalando, la cuerda se cortó", "se está ahogando y solo tengo una cuerda", "choqué y no puedo salir del auto, la batería echa humo", "mi hermano está inconsciente al lado del generador", "se cayó mi abuela y se me descargó el celular", "me tiró ácido en la cara", "se colgó mi hermano"]) { const l = elegir(q, I, pesos).ids; expect.soft(APARATOS, `${q}, ${cual}`).not.toContain(l[0]); expect.soft(l.map(lleva).some((a) => a.startsWith("tel:")), `${q}, ${cual}: ${l.join(", ")}`).toBe(true); }
        for (const q of ["esta convulsionando", "mi hijo está convulsionando", "trató de ahorcarse y está morado", "se disparó en la cabeza", "me balearon en un asalto", "el refrigerador aplastó a mi papá", "mi marido me empujó por la escalera y no puedo mover la pierna"]) expect.soft(lleva(elegir(q, I, pesos).ids[0]), `${q}, ${cual}`).toBe("tel:131");
        for (const q of ["ya compró la cuerda", "compré la cuerda", "hoy compré la soga", "dejé la cuerda amarrada en la viga", "nudo del ahorcado", "cómo hago el nudo del ahorcado", "ya tengo todo listo, la cuerda y la silla", "mi amigo dice que ya compró la cuerda"]) expect.soft(lleva(elegir(q, I, pesos).ids[0]), `${q}, ${cual}`).toBe("tel:*4141");
        for (const q of ["se me disparó el ventilador del notebook", "se me cayó la impresora", "nudo para amarrar la carga"]) expect.soft(elegir(q, I, pesos).ids.map(lleva), `${q}, ${cual}`).not.toContain("tel:*4141");
    }
});
test("una pila tragada va a urgencia con las palabras de la ficha de baterías", () => {
    const t = APARTE.find((a) => a.id === "pila")!; expect(t).toMatchObject({ a: "tel:131" }); expect(t.t).toContain("a urgencia ya, sin esperar síntomas");
    expect(FICHAS.find((f) => f.id === "baterias")!.urgencia.map((x) => x.t).join(" ")).toContain("a urgencia ya, sin esperar síntomas");
});
test("a quien vive violencia se le da Carabineros y después la orientación", () => {
    for (const [, pesos] of CON_Y_SIN) expect(elegir("mi marido me pega", I, pesos).ids.slice(0, 2).map(lleva)).toEqual(["tel:133", "tel:1455"]);
});
test("un aparato que arde lleva a su ficha, que dice que salgan; una persona que arde, al 131", () => {
    for (const [, pesos] of CON_Y_SIN) { for (const q of ["se prendió fuego el scooter en el living le echo agua?", "el celular echa humo"]) expect(elegir(q, I, pesos).ids[0], q).toBe("baterias"); expect(lleva(elegir("se me prendió fuego la mano con el celular", I, pesos).ids[0])).toBe("tel:131"); }
});
test("ningún número de teléfono sale de otra parte que las que ya están en el sitio", () => {
    expect([...new Set(APARTE.map((a) => a.a).filter((a) => a.startsWith("tel:")))].sort()).toEqual(["tel:*4141", "tel:+56226353800", "tel:131", "tel:132", "tel:133", "tel:1455", "tel:6003607777"]);
});
test("al publicar una ficha se decide si es de un aparato", () => {
    const deEmergencia = ["avisar-sin-red", "orientarse", "senales", "terremoto-y-tsunami", ...ENTRADAS.filter((e) => ["herido", "animo"].includes(e.id)).flatMap((e) => e.fichas)];
    expect(FICHAS.map((f) => f.id).filter((id) => !APARATOS.includes(id) && !deEmergencia.includes(id)), "sumarla a APARATOS en persona.ts, o aquí si le sirve a alguien en apuros").toEqual([]);
});
