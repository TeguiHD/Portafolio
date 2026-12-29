/**
 * Lo que lee la persona en /emergencia/kit. Las cantidades salen de datos.json; aquí van los nombres, qué hacer con cada cosa y a quién preguntar.
 * Diálisis, oxígeno, insulina y guagua no llevan ninguna cifra que no esté en su fuente. Nada promete que con esto baste.
 */
export interface Texto { n: string; /** Qué hacer con eso. */ d?: string; /** Lo que se escribe en el buscador de la tienda: una palabra corriente, nunca una condición de salud. */ b?: string; /** En qué tiendas: Jumbo, Santa Isabel, Tottus, Easy, Falabella. */ t?: string; /** Cómo viene. */ s?: string; /** Lo que tiene que leerse sin abrir el detalle. */ v?: string; /** El detalle sale en el papel: ahí hace falta cuando no hay teléfono. */ papel?: true }

/** Lo que prometería algo que nadie puede asegurar. */
export const PROHIBIDAS = /\b(?:in)?segur[oa]s?\b|\ba salvo\b|sin peligro|garanti[zc]|kit completo|est(?:ás|á|án|amos) preparad/i;

const ADULTA = "Cifra para una persona adulta: a niñas y niños les sobra.", MEZCLA = "Para mezclarla, agua envasada; si no hay, hiérvela al menos un minuto.", ENVASADA = "Para mezclar, agua envasada", CREDENCIAL = "Credencial con nombre, dirección, teléfonos y qué hacer en una crisis", SILLA: Texto = { n: "Parches, cámara, bombín y llaves de la silla", d: "Si hay que salir sin la silla, lleva el cojín." };
export const TEXTOS: Record<string, Texto> = {
    agua_beber: { n: "Agua para beber", d: "Es un piso: con calor o enfermedad se necesita más. De la llave, en botellas limpias y tapadas, no cuesta nada. Cámbiala cada seis meses.", b: "agua 6 litros", t: "jst" },
    agua_uso: { n: "Agua para cocinar y aseo", d: "Para cocinar, lavarse las manos y lo básico. También se cambia cada seis meses.", b: "agua 6 litros", t: "jst" },
    agua_lactancia: { n: "Agua extra para quien amamanta", d: "Ready.gov dice que puede necesitar más, sin decir cuánta. La leche de un día son unos 0,8 litros (EFSA) y aquí va redondeado a uno. Pregunta a tu matrona.", b: "agua 6 litros", t: "jst" },
    agua_guagua_hervido: { n: "Agua para la fórmula y para hervir lo que usa", v: ENVASADA, d: `Tres litros por toma y ocho tomas al día: mezclar, lavarse las manos, limpiar la superficie y lavar los utensilios. ${MEZCLA}`, b: "agua 6 litros", t: "jst", papel: true },
    agua_guagua_desechable: { n: "Agua para la fórmula, con vasos desechables", v: ENVASADA, d: `Por guagua y al día, 2 litros para mezclar y 12 para lavarse las manos y limpiar la superficie: son ocho tomas. ${MEZCLA}`, b: "agua 6 litros", t: "jst", papel: true },
    agua_guagua_mochila: { n: "Agua envasada para mezclar la fórmula" },
    agua_mascota: { n: "Agua para tus animales", d: "Tres cuartos de litro al día por animal. Un perro grande toma más: anota lo que toma de verdad." },
    comida_cereales: { n: "Pan envasado, galletas, avena, arroz o fideos", d: `Que al menos la mitad se coma sin cocinar. ${ADULTA}`, b: "galletas", t: "jst" },
    comida_verduras: { n: "Verduras y legumbres en conserva", d: ADULTA, b: "legumbres en conserva", t: "jst" },
    comida_fruta: { n: "Fruta en conserva o seca y frutos secos", d: ADULTA, b: "fruta en conserva", t: "jst" },
    comida_lacteos: { n: "Leche en caja o queso", d: `La leche en polvo pesa menos, pero gasta agua. ${ADULTA}`, b: "leche en caja", t: "jst" },
    comida_proteina: { n: "Atún, jurel o sardinas en lata", d: ADULTA, b: "atún en lata", t: "jst" },
    comida_grasas: { n: "Aceite o mantequilla de maní", d: ADULTA, b: "aceite", t: "jst" },
    comida_apta: { n: "Comida apta para su dieta", d: "Para 14 días, aunque elijas menos: en una emergencia es lo que menos se encuentra. Guárdala aparte y con su nombre." },
    comida_dialisis: { n: "Comida de su dieta de emergencia", d: "La que le dé su centro de diálisis. La guía federal de Estados Unidos pide comida para seis días.", papel: true },
    abrelatas: { n: "Abrelatas manual", b: "abrelatas", t: "jstef" },
    gas_cocina: { n: "Cartuchos de gas para cocinar", d: "Unos seis por persona a la semana. No hacen falta si la comida se come fría. Cocinilla y parrilla, solo al aire libre.", b: "cartucho de gas", t: "jte" },
    linterna: { n: "Linterna", d: "Mejor una frontal: deja las manos libres. Sin velas.", b: "linterna", t: "jtef" },
    radio: { n: "Radio a pilas o a dínamo", d: "Prueba antes la del teléfono: quizás no tengas que comprarla.", b: "radio a pilas", t: "jtef" },
    pilas: { n: "Pilas de repuesto", s: "Paquetes de 4", d: "Un juego para la linterna y otro para la radio. Mira el tamaño que usa cada una.", b: "pilas", t: "jste" },
    bateria_externa: { n: "Batería para cargar el teléfono", d: "Recárgala cada seis meses.", b: "batería externa", t: "jtef" },
    botiquin: { n: "Botiquín", d: "Guantes, mascarillas, tijera de punta roma, gasas, vendas, tela adhesiva, parches, suero en ampollas y termómetro digital.", b: "botiquín", t: "jtef" },
    remedios: { n: "Remedios de uso diario", d: "Para 14 días, aunque elijas menos. Usa primero los más antiguos y mira las fechas." },
    recetas: { n: "Copia de las recetas y lista de remedios con sus dosis", d: "En papel y dentro de una bolsa. Renuévala cada año." },
    insulina_insumos: { n: "Insulina y todo lo que usa con ella", d: "Agujas, tiras, lancetas, pilas del medidor y algo dulce: los CDC piden para una o dos semanas.\nFuera del refrigerador, entre 15 y 30 °C, frascos y cartuchos duran hasta 28 días según la FDA; algunas insulinas, otra cosa. Pregunta a su equipo de salud cuánto dura la suya.\nSi se congeló, no se usa. Si se calentó y es la única, no la botes antes de tener otra: la FDA y los CDC dicen que puede haber que usarla, y los CDC, que se mida el azúcar seguido. La que está dentro de una bomba y pasó de 37 °C se bota, según la FDA.", papel: true },
    insulina_frio: { n: "Bolso térmico con frío", d: "Que el hielo no toque la insulina: congelada no sirve.", papel: true },
    alergia_rescate: { n: "Su tratamiento de rescate y el plan de acción escrito", d: "El que le indicó su médico, con una carta que diga cómo tratar la reacción. Mira la fecha de vencimiento." },
    lentes_repuesto: { n: "Lentes de repuesto" },
    frazada: { n: "Frazada o saco de dormir", b: "frazada", t: "jtef" },
    muda: { n: "Muda de ropa y zapatos cerrados", d: "Cámbiala con la estación y mira la talla de quienes crecen." },
    papel_higienico: { n: "Papel higiénico", s: "Paquete de 4", b: "papel higiénico", t: "jst" },
    toalla_papel: { n: "Toalla de papel", s: "Paquete de 2", b: "toalla de papel", t: "jst" },
    gel_jabon: { n: "Alcohol gel y jabón", b: "alcohol gel", t: "jst" },
    bolsas_basura: { n: "Bolsas de basura gruesas", d: "También son el baño si se corta el agua: una bolsa dentro del inodoro y arena de gato o aserrín encima.", b: "bolsas de basura", t: "jste" },
    cloro: { n: "Cloro sin aroma", s: "Botella de 1 litro", d: "Para el agua clara que no puedas hervir: 10 gotas por litro, 20 si está turbia, y esperar 30 minutos. Hervirla un minuto va primero. Ninguno de los dos saca metales, sales ni químicos.", b: "cloro tradicional", t: "jst", papel: true },
    toallas_higienicas: { n: "Toallas higiénicas, o lo que use", d: "Dos paquetes de 8 al mes por persona. Con tampones, unos 21." },
    panal_adulto: { n: "Pañales de adulto", d: "Los que usa hoy, para siete días como mínimo." },
    documentos: { n: "Copias de documentos, plan familiar y teléfonos en papel", d: "En una bolsa hermética. Revísalos cada seis meses." },
    llaves: { n: "Copia de llaves" },
    efectivo: { n: "Dinero en efectivo, en billetes chicos", d: "SENAPRED no dice cuánto: decídelo tú." },
    fosforos: { n: "Fósforos o encendedor", b: "fósforos", t: "jst" },
    silbato: { n: "Silbato", b: "silbato", t: "ef" },
    herramientas: { n: "Herramientas básicas", d: "Martillo, guantes, destornilladores, alicate, llave inglesa y cortapluma. Que alguien sepa cortar el gas, el agua y la luz.", b: "herramientas", t: "ef" },
    ollas: { n: "Ollas", d: "Las de siempre." },
    panales: { n: "Pañales", d: "Cien para siete días. Mira la talla cada mes.", b: "pañales", t: "jst" },
    toallitas: { n: "Toallitas húmedas", d: "Doscientas para siete días.", b: "toallitas húmedas", t: "jst" },
    formula_polvo: { n: "Fórmula en polvo, la que ya toma", d: `Dos tarros de 900 gramos para siete días, a los cinco meses. Usa la medida exacta del envase y nunca prepares fórmula casera. ${MEZCLA} Si dudas de cuánta necesita, pregunta en su control.`, papel: true },
    colados: { n: "Papilla o colados en frasco", d: "Las porciones que come hoy.", b: "colados", t: "jst" },
    vasos: { n: "Vasos chicos desechables", d: "Uno nuevo por toma. Sin agua potable para lavarla, los CDC dicen que la mamadera puede ser peligrosa.", b: "vasos desechables", t: "jst" },
    gas_guagua: { n: "Gas para hervir el agua de la guagua", d: "Dos kilos al día. También necesitas olla con tapa, hervidor y pinzas de metal. Siempre al aire libre." },
    ropa_guagua: { n: "Mudas de guagua, con una frazada chica", d: "Mira la talla cada mes." },
    aseo_guagua: { n: "Jabón de glicerina, termómetro, pomada y mudador" },
    portabebe: { n: "Portabebé o fular", d: "Deja las manos libres para salir a pie.", b: "portabebé", t: "tf" },
    carpeta_guagua: { n: "Copia de sus controles y vacunas" },
    protectores: { n: "Protectores de lactancia desechables", d: "Sigue amamantando: los CDC lo aconsejan también en una emergencia." },
    carpeta_embarazo: { n: "Carnet de control, ecografías y vitaminas", d: "Con el teléfono de la matrona y del hospital en papel. Los CDC piden guardar más agua para el embarazo, sin decir cuánta: pregunta a tu matrona." },
    apositos: { n: "Apósitos maternales y una muda para las dos personas" },
    bateria_silla: { n: "Batería extra de la silla, siempre cargada", d: "El manual dice cada cuánto cargarla." },
    silla_respaldo: { n: "Silla manual liviana de respaldo", d: "Si se puede. Enseña a otra persona a armarla y desarmarla." },
    reparar_silla_manual: SILLA, reparar_silla_electrica: SILLA,
    baston_extra: { n: "Bastón o andador de repuesto" },
    vision_kit: { n: "Bastón blanco de repuesto y esta lista en audio, braille o letra grande" },
    pilas_audifono: { n: "Pilas del audífono o del implante" },
    lapiz_papel: { n: "Libreta, lápiz y farol a pilas", d: "El farol sirve para ver señas y leer los labios a oscuras." },
    identificacion_nino: { n: "Pulsera o credencial con nombre y teléfono, para cada niña o niño", d: "Revisa los teléfonos cada seis meses." },
    identificacion_mayor: { n: "Pulsera o credencial con nombre y teléfono, para la persona mayor", d: "Revisa los teléfonos cada seis meses. Repasa también lentes, audífonos y bastón." },
    credencial_tea: { n: CREDENCIAL }, credencial_cognitiva: { n: CREDENCIAL },
    calma: { n: "Un objeto que calma y una colación conocida" },
    oidos: { n: "Audífonos contra el ruido" },
    plan_idioma: { n: "Plan familiar y tarjeta con frases en su idioma", d: "Hay un plan en creole, y Ready.gov tiene listas en 11 idiomas." },
    comida_mascota: { n: "Comida de tus animales", d: "Para siete días, aunque elijas menos.", b: "alimento para mascotas", t: "jst" },
    transporte_mascota: { n: "Jaula o bolso, frazada y plato", d: "Acostúmbralo a entrar antes. Pregunta en tu municipalidad si el albergue recibe animales.", b: "transportador de mascotas", t: "ef" },
    papeles_mascota: { n: "Carnet, chip, foto juntos y correa", d: "Inscríbelo en el registro nacional de mascotas." },
    arena_gato: { n: "Arena y caja", d: "La arena también sirve para el baño de emergencia.", b: "arena para gatos", t: "jst" },
    trabajo: { n: "En el trabajo: agua, comida para un día y zapatos para caminar" },
    auto: { n: "En el auto: pala, extintor, manguera, señales, mapa, linterna, botiquín, frazada, agua y comida" },
    auto_nieve: { n: "En el auto, con nieve: cadenas, cable puente, cinta de tiro, chaleco reflectante y guantes" },
    ropa_incendio: { n: "Ropa que cubra, zapatos cerrados, protección de ojos y un paño", d: "Lista junto a la puerta en temporada de incendios." },
};

/**
 * Falso hasta que alguien de urgencias lea lo de diálisis, oxígeno, insulina y fórmula. Mientras tanto la cuenta sigue escrita y probada, pero la página
 * no la ofrece y dice a quién no le basta. Al pasarlo a verdadero, volver a nombrarlas en llms.txt, buscar.json y Privacidad.
 */
export const SALUD_LEIDA: boolean = false;
export const ESPERAN: ReadonlySet<string> = new Set(SALUD_LEIDA ? [] : ["insulina", "dialisis", "concentrador", "cilindro", "oxigeno", "guagua_polvo", "guagua_polvo_hervido", "guagua_polvo_desechable"]);
export const NO_BASTA = "Esta lista no basta para quien se dializa o usa oxígeno o insulina, ni para la guagua que toma fórmula. Pregunta primero a su equipo de salud.";

/** Lo que se puede marcar en «¿Alguien necesita algo especial?», en el orden en que sale. El último valor dice si hay que preguntar cuántas personas. */
export const CONDICIONES = [
    ["Remedios y salud", [["cronicos", "Toma remedios todos los días"], ["insulina", "Usa insulina"], ["dialisis", "Se dializa"], ["concentrador", "Usa un concentrador de oxígeno"], ["cilindro", "Usa oxígeno en cilindro"], ["dieta_especial", "No puede comer de todo: celiaquía, alergia u otra dieta"], ["alergia_grave", "Tiene una alergia grave"], ["incontinencia", "Usa pañales de adulto"], ["menstruacion", "Usa toallas higiénicas o tampones"], ["embarazo", "Está embarazada"], ["lactancia", "Amamanta"]]],
    ["Moverse, ver, oír y entender", [["mayor", "Es una persona mayor"], ["nino", "Es niña o niño"], ["apoyo_marcha", "Usa bastón o andador"], ["silla_manual", "Usa silla de ruedas manual"], ["silla_electrica", "Usa silla de ruedas eléctrica"], ["vision", "Es ciega o ve muy poco"], ["lentes", "No se maneja sin lentes"], ["audicion", "Es sorda, oye poco o usa audífonos"], ["cognitiva", "Tiene demencia o discapacidad intelectual"], ["tea", "Es autista"], ["otro_idioma", "No lee bien español"]]],
    ["La casa, el trabajo y el auto", [["trabajo", "Alguien trabaja o estudia lejos"], ["zona_incendio", "Vivimos en una zona de incendios forestales"], ["auto", "Tenemos auto"], ["invierno_sur", "Manejamos con nieve o hielo"]]],
] as const;
export type Condicion = (typeof CONDICIONES)[number][1][number][0];
/** De estas no se pregunta cuántas: son de la casa. */
export const DE_LA_CASA: ReadonlySet<string> = new Set(["zona_incendio", "auto", "invierno_sur"]);

export const TOMAS = [["pecho", "Solo pecho"], ["hervido", "Fórmula en polvo, y podemos hervir todo"], ["desechable", "Fórmula en polvo, con vasos desechables y agua envasada"]] as const;

/** Las que se ofrecen hoy. Sin la parte de salud, la fórmula queda sin cuenta y se dice. */
export const TOMAS_HOY: readonly (readonly [string, string])[] = SALUD_LEIDA ? TOMAS : [TOMAS[0], ["", "Fórmula"]];
export const FALTA_GUAGUA = SALUD_LEIDA ? "Falta la de la guagua: di qué toma, porque cambia mucho." : "Falta la de la guagua si toma fórmula: pregunta en su control cuánta juntar y cómo prepararla sin luz ni agua de la llave.";

/** Se pregunta solo si están las dos marcas: quien se dializa ya come lo que le indicó su centro, y sin esto se descontaba dos veces y otra persona quedaba sin comida. */
export const OTRA_DIETA = "Es otra persona, no la que se dializa";
/** Va en «Para llevar» cuando alguien usa oxígeno. Sin cifra: la da la empresa. */
export const OXIGENO_PORTATIL = "Su cilindro de oxígeno portátil, si se lo dieron";

/** Lo que va antes que cualquier compra. `si`: con qué condiciones sale. `abierto`: de eso depende seguir con vida, y se lee sin tocar nada. */
export interface Tramite { id: string; abierto?: true; si: string[]; n: string; d: string; enlace?: [string, string]; fuentes: string[] }
export const TRAMITES: Tramite[] = [
    { id: "electro", abierto: true, si: ["concentrador"], n: "Inscribe a quien usa el concentrador como electrodependiente", d: "Pide el certificado a su médico y llena el formulario. La empresa eléctrica debe prestarte un equipo de respaldo, reponer la luz con prioridad y avisar los cortes programados con cinco días hábiles. Dura dos años, o menos si el certificado lo dice.", enlace: ["Formulario de la SEC", "https://www.sec.cl/pacientes-electrodependientes/"], fuentes: ["ley21304", "ds65"] },
    { id: "cilindro", abierto: true, si: ["oxigeno"], n: "Pide un cilindro de respaldo a la empresa de oxígeno", d: "Pregúntale, y también a su médico, cuántas horas dura con el flujo que le indicaron. Ese flujo solo lo cambia su equipo de salud. Nada de velas, cigarros ni cocinilla cerca.", fuentes: ["super_oxigeno", "aspr_oxigeno", "ready_discapacidad"] },
    { id: "dialisis", abierto: true, si: ["dialisis"], n: "Pide a su centro de diálisis la dieta de emergencia, un segundo centro y un teléfono que contesten", d: "No juntes agua para que tome más. Si falta a una sesión, tiene que tomar menos líquido que siempre: su centro le dice cuánto. Cuéntales si además amamanta o tiene una alergia u otra dieta.\nSi se dializa en la casa, pregunta a su equipo cuántos días de insumos guardar: la guía de Estados Unidos dice de 5 a 7. Avisa también a las empresas de agua y luz.", fuentes: ["nkf", "cdc_dialisis", "cms_dialisis"] },
    { id: "vaso", abierto: true, si: ["guagua_polvo"], n: "Aprende a darle la fórmula en un vaso chico", d: "Así no dependes de lavar mamaderas. Si tiene menos de dos meses, nació antes de tiempo o tiene las defensas bajas, pregunta hoy a su médico qué hacer si no puedes hervir el agua.", fuentes: ["cdc_vaso", "cdc_polvo"] },
    { id: "receta", si: ["cronicos", "insulina"], n: "Pide que la receta diga «uso crónico» o por cuánto tiempo es", d: "Así se puede retirar por partes hasta un año después de su fecha. Los remedios controlados se entregan de una sola vez.", fuentes: ["res1143"] },
    { id: "vecinos", si: ["mayor", "apoyo_marcha", "silla_manual", "silla_electrica", "vision", "audicion", "cognitiva", "tea"], n: "Acuerda con dos vecinos quién avisa, quién ayuda a salir y por dónde", d: "Ensáyenlo una vez.", fuentes: ["ready_discapacidad", "mcf_movilidad", "senadis"] },
    { id: "alarma", si: ["audicion"], n: "Instala un detector de humo con luz o vibración", d: "Pruébalo cada mes.", fuentes: ["mcf_audicion"] },
];
export const CONCENTRADOR = "Este kit no cubre tres días con un concentrador de oxígeno. Sin luz el equipo se apaga, y ni un cilindro portátil ni una batería chica alcanzan. Lo primero: inscribir a quien lo usa como electrodependiente y pedir un cilindro de respaldo.";

/** Dónde las guías no dicen lo mismo, y qué quedó aquí. */
export const DIFIEREN: { t: string; fuentes: string[]; /** Va con la parte de salud que falta leer. */ salud?: true }[] = [
    { t: "Agua por persona al día: SENAPRED pide 2 litros y otros 2 adicionales; Alemania, 2; Japón y el Reino Unido, 3; Suecia, de 3 a 5; Estados Unidos, casi 4. La agencia sanitaria británica buscó en las revisiones publicadas hasta junio de 2023 y ninguna encontró estudios que fijen el mínimo: aquí va como piso.", fuentes: ["senapred_kit", "bbk", "kantei", "reino_unido", "mcf_agua", "cdc_agua", "reino_unido_minimo"] },
    { t: "Cloro por litro de agua clara: el MINSAL dice 10 gotas y Ready.gov, unas 3. Aquí va la del MINSAL.", fuentes: ["minsal_agua", "ready_agua"] },
    { t: "Mamadera: SENAPRED la pone en su lista. Los CDC dicen que sin agua potable para lavarla puede ser peligrosa, y proponen un vaso.", fuentes: ["senapred_manual", "cdc_vaso"], salud: true },
    { t: "Animales: SENAPRED pide autonomía para 7 días y comida para 2; Suecia, comida para una semana; los CDC, para dos. Aquí van 7 días.", fuentes: ["senapred_manual", "mcf_mascotas", "cdc_mascotas"] },
    { t: "Velas: Suecia, Alemania y Japón las incluyen y SENAPRED pide no usarlas en invierno. Aquí no van.", fuentes: ["mcf_basico", "bbk", "kantei", "senapred_invierno"] },
    { t: "Peso de la mochila: la ciudad japonesa de Sendai pone un máximo de 15 kilos para hombres y 10 para mujeres; la prefectura de Tokushima sugiere de 10 a 15 y de 5 a 10. SENAPRED pide un peso acorde a la persona, sin cifra. Lleva lo que puedas cargar a pie.", fuentes: ["peso_sendai", "peso_tokushima", "senapred_manual"] },
    { t: "El orden de la lista es decisión nuestra: primero lo que más sirvió o más faltó después del huracán Ian, y lo que sostiene a quien depende de algo.", fuentes: ["cdc_ian"] },
];
export const SIN_PRUEBA = "No encontramos un estudio que mida si tener un kit cambia lo que pasa después. Las guías lo aconsejan igual.";
export const PRECIOS = "Los precios son por envase y no se suman. SERNAC: el menor y el mayor en Santiago. ODEPA: el tramo del medio en supermercados de nueve regiones, con licencia CC BY 4.0. A los 60 días dejan de mostrarse.";
export const COTIZADOR = "https://www.sernac.cl/app/cotizador-precios/cotizador_alimentos";
export const TIENDAS: Record<string, [string, string]> = { j: ["Jumbo", "https://www.jumbo.cl/busqueda?ft="], s: ["Santa Isabel", "https://www.santaisabel.cl/busqueda?ft="], t: ["Tottus", "https://www.tottus.cl/tottus-cl/buscar?Ntt="], e: ["Easy", "https://www.easy.cl/search/"], f: ["Falabella", "https://www.falabella.com/falabella-cl/search?Ntt="] };
