/**
 * Lo que puede salir en «Cinco letras». Elegidas a mano: palabras que se usan en Chile, sin plurales, sin verbos conjugados y sin
 * groserías. Van con su tilde, que se muestra al final; para jugar, las tildes no cuentan y la ñ es otra letra.
 */
export const COMUNES = `
mundo lugar nuevo amigo mujer bueno parte razón tarde noche madre padre gente clase calle libro orden perro cielo viaje libre largo sueño dolor negro
mente campo hotel mitad vista línea carta novio traje siete barco prisa suelo capaz broma media dulce avión papel deseo junto salud señal honor corte carne lindo
cargo baile reina causa banco norte llave radio calma hogar fondo pista nivel color bolsa banda santo golpe nueve bomba vuelo valor doble calor brazo pesar subir
turno leche trago árbol ruido lucha reloj hielo pared silla verde bajar playa total serie mando época magia nariz paseo envío carga oeste cerdo líder grave
humor marca dueño pollo menor video cinta costa polvo ángel débil pecho crear guapo primo genio queso gordo toque techo truco salón sucio firma curso disco lunes
falso corto tarea móvil vacío plato borde nieve fecha siglo pieza legal reino clave bravo bolso ritmo socio motor ruego carro venta regla copia metro grado pizza
plata suave arena mover canal torre virus aviso ducha actor salsa tribu ciego junta julio patio lento pasta deuda nadar piano museo huevo cable marco ronda metal
botón espía crema flota placa sabor unión punta pulso frase moral noble letra arroz plaza hueso caída salto barra trozo rueda grano rumbo valle animo clima túnel
rubia tarta breve robot aldea circo texto barba ideal lanza falla cañón votar grita drama cueva abril solar casco bello junio tigre indio monte rollo rango jaula
dosis trono canto costo besar lavar villa nieto motel etapa fruta pesca plano queja horno logro rifle macho grito rumor oreja ratón marzo feria parto selva digno
rezar otoño autor rabia cabra dieta grasa cajón cuero temor aguja sello sabio poema tenis pluma fallo duelo radar gesto susto enero diosa barón araña lápiz salva
vital preso licor ídolo globo curar tabla poeta manta abuso ópera nacer girar danza balón bingo signo ácido barro multa aéreo sordo bahía jabón hueco burro suite
vapor furia falda norma bicho torpe enano cerro torta pegar negar zorro criar cobra pacto rubio mosca curva limón jamón cruce pausa ciclo recto altar láser rival
tinta delta árabe boxeo marea buzón gallo sudor riñón ruina plaga frito farsa varón anual culto notar manga ático bruto trece molde plomo monja monje clavo peste
panel botín letal valla brisa freno hondo dicha vagón aroma misil latín tutor oveja asado blues palma cobre mudar sutil libra trigo suero tenso ancho blusa burla
penal abeja naval lecho labor yerno feroz racha buque poste ficha acera fibra hábil finca trama tango timón fruto medir veloz gorro tesis tropa banca flaco cuota
élite rodeo crudo tacto audio barca cifra mango gasto himno jarra perla usual flora audaz sueco carpa mutuo trapo tinto pilar terco horca sorda agudo brote farol
cobro roble sudar fresa pañal brujo coral pisar balsa cofre motín pinto choza flojo caldo vicio bledo pulpo cisne polar guiar momia chivo balde litro sauna soplo
tibia verso ancla bulto huida yegua zanja ganga lente manía ético prado funda hongo picar sable vejez manto melón torso tarro ánima zurdo rocío bufón rural honda
bambú talón fénix rugby guiso malta necio canoa callo sodio jerga simio oasis tórax pinza vigor palco átomo rigor titán tripa mecha oliva vasto fango cisco épico
dardo remar senda nasal polen óxido andén ámbar turbo sidra cesto dique vocal potro puñal gramo tacón denso atlas guiño tibio tapón cacao cupón porte cojín peaje
navío fluir gozar tejer rasgo pedal pelar tinte rapto lucro ostra cloro osado sumar bache oruga tallo fémur malla pulir chapa mural cerco verbo beige arnés podio
icono ayuno faena arado anexo musgo tieso yerba sedán riego lapso álamo aleta toser fobia alzar fauna tenaz tejón dócil avaro pulga látex pardo éxodo tecla edema
ozono garbo tenor arpón erizo tenue clero morsa nevar banal gruta polio batea visor astro litio latón boina larva trote arete furor lirio censo bruma magma pavor
grato diván nitro tótem labia mueca impar fideo tanda pudor calza liceo mamut gemir panal palmo lince zumba jarro tosco miope ápice bongó parca voraz agrio vivaz
pompa cutis caoba pauta rugir zafar tacho obeso gamba caspa cedro pulpa rubor burra mixto trazo cocer bidón ajuar podar nicho perno noria plebe nogal alado avena
silbo tordo aliso sauce tiara cetro busto rampa mambo salmo prosa cebra copla rosca toldo cocoa
`.trim().split(/\s+/);

/** Palabras de aquí, con lo que significan. */
export const CHILENAS: Readonly<Record<string, string>> = {
    palta: "El fruto del palto. En otros países le dicen aguacate.",
    huaso: "Persona de campo, buena para andar a caballo.",
    chela: "Una cerveza.",
    guata: "La barriga.",
    pucho: "Un cigarrillo, o lo poco que queda de algo.",
    cueca: "El baile nacional.",
    micro: "El bus de la ciudad.",
    luche: "Un alga que se come, y también el juego de saltar en un pie.",
    piure: "Marisco rojo y de sabor fuerte que vive pegado a las rocas.",
    choro: "Un mejillón. También, alguien atrevido.",
    pebre: "Salsa de cilantro, cebolla, tomate y ají.",
    chupe: "Guiso espeso con pan y queso, de mariscos o de guatitas.",
    cacho: "Un problema. También, el vaso de cuero para tirar los dados.",
    lucas: "Miles de pesos: diez lucas son diez mil.",
    quina: "Quinientos pesos.",
    cabro: "Un niño o alguien joven.",
    bacán: "Muy bueno.",
    cuico: "De clase alta, o que se comporta como si lo fuera.",
    jaiba: "Un cangrejo.",
    macha: "Marisco de playa que se come a la parmesana.",
    maqui: "Fruto morado y chico del sur, que mancha los dientes.",
    murta: "Fruto rojo del sur. Se hace mermelada con membrillo.",
    boldo: "Árbol de hoja dura. Con sus hojas se hace agüita para la guata.",
    litre: "Árbol que le da alergia a quien se le acerca.",
    peumo: "Árbol nativo de hojas perfumadas y frutos rojos.",
    quila: "Caña enredada del bosque del sur.",
    raulí: "Árbol del sur, de madera rojiza.",
    notro: "Arbolito del sur con flores rojas. También le dicen ciruelillo.",
    diuca: "Pajarito gris que canta de madrugada.",
    loica: "Pájaro de pecho rojo.",
    peuco: "Ave rapaz de los campos.",
    coipo: "Roedor grande que nada en ríos y esteros.",
    ñandú: "Ave que corre y no vuela. Vive en la Patagonia y en el altiplano.",
    guiña: "Gato salvaje, el más chico de América.",
    minga: "Trabajo entre vecinos que se agradece con comida. En Chiloé, hasta para mover una casa.",
    machi: "Autoridad espiritual y de la salud del pueblo mapuche.",
    lonco: "Quien encabeza una comunidad mapuche.",
    piñón: "La semilla de la araucaria.",
    pisco: "Aguardiente de uva del norte.",
    garúa: "Llovizna fina.",
    pampa: "La llanura seca del norte.",
    salar: "Una laguna seca cubierta de sal.",
    quena: "Flauta de los Andes.",
    fonda: "Donde se come y se baila en Fiestas Patrias.",
    chala: "Una sandalia.",
    parka: "Chaqueta abrigada, casi siempre con gorro.",
    paila: "Sartén chica de dos asas. La marina trae mariscos.",
    yunta: "Tu mejor amigo o amiga.",
    harto: "Mucho.",
    leseo: "Una broma o una molestia.",
    penca: "Malo, decepcionante. También, un tallo que se come con limón y sal.",
    rasca: "Ordinario, de mala calidad.",
    pique: "Una caminata larga. Uno «se pega el pique».",
    berma: "La orilla del camino, donde uno se detiene.",
    chute: "Una patada fuerte a la pelota.",
    combo: "Un golpe con el puño.",
    chuño: "Almidón de papa. Sirve para espesar.",
};
/** Se aceptan como intento aunque el diccionario no las traiga. */
export const TAMBIEN = "pucha paltas chelas polla lolos lolas tutos chuta chaya";
