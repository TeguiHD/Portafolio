# Un panel que se use, y una IA que se recuerde

**Para qué.** El panel tiene 45 pantallas y casi no se abre: en dos meses, un ingreso y ninguna propuesta, cliente ni movimiento guardado.
No le falta secciones; le falta una razón para volver. Esa razón es guardar algo en dos segundos y encontrarlo después.

**No es.** Más módulos por tener más módulos, ni un rediseño de colores.

## Lo que se midió (25-12-2026)

- «Seguridad» acumula 9.414 incidentes «críticos»: todos son robots pidiendo `/.env` o `/wp-login.php`. Lo grave de verdad no se vería.
- El registro de auditoría dice ser una cadena de sellos, pero las columnas nunca se escribieron.
- Auditoría: el buscador queda tapado por los filtros (58 px de ancho) en escritorio.
- El menú no cabe en 860 px de alto: «Administración» queda cortada sin que se note.
- Una propuesta muestra siete botones iguales, con «Eliminar» al lado de «Editar», y el nombre se parte en dos líneas.
- El buscador no perdona un error de tecleo ni una tilde en los datos, y no mira contratos, gastos, ofertas, avisos ni el texto de las propuestas.
- Los casos de IA olvidan todo al cerrar la pestaña, y el resultado de uno no pasa a otro sin bajarlo y subirlo.

## Caminos considerados

1. *Instalar algo hecho* (Memos, Outline, Paperless). Completo, pero otro contenedor en un servidor de 1,4 GB, otra clave y otro lugar donde buscar.
2. *Solo pulir pantallas.* Barato, y el panel seguiría sin abrirse.
3. **Apuntes propios más un buscador que lo cruza todo, sobre el Postgres que ya está.** Sin servicio nuevo. *Elegido.*

## Entrega 1: el panel

- **Apuntes** (`/admin/apuntes`). Notas, enlaces y código, con etiquetas, fijar y archivar. Se anota desde cualquier pantalla (tecla `n`), desde «Hoy»
  y desde el teléfono con Compartir. Se puede atar a un cliente. Guarda solo mientras se escribe y conserva las versiones anteriores.
- **Reservados.** Un apunte reservado se cifra (AES-256-GCM) y se abre solo tras confirmar identidad. No aparece su contenido en la búsqueda.
- **Buscar** (`/admin/buscar` y Ctrl K). Perdona tildes y errores de tecleo, mira también dentro del texto, y entiende frases como
  «pagos de noviembre», «más de 100 mil» o «mensajes de la semana pasada». Muestra dónde calzó.
- **Seguridad.** Los sondeos de robots se cuentan aparte; lo que pide atención queda solo. Auditoría con sellos encadenados que se pueden comprobar.
  Confirmar identidad (llave o código) para ver reservados, exportar, borrar y cambiar permisos. Revisión de la cuenta con lo que falta.
- **Marco.** Menú que cabe entero, con grupos que se pliegan. Acciones de una propuesta: las dos de siempre a la vista y el resto en un menú.
- **Correcciones** de lo medido arriba.

## Entrega 2: lo que ya hay de IA e investigación

Hoy cada caso parte de cero: lo que se hizo se pierde al cerrar la pestaña y el resultado de uno no entra en otro.

**Lo guardado (`/ia/guardado`).** IndexedDB `devnico-ia`, en el equipo de la persona. Se guarda solo lo que ella pide con «Guardar en este equipo»: en un computador compartido, guardar solo sería dejar a la vista su voz o sus fotos. La página busca en los textos, filtra por caso, baja, sigue en otro caso y borra (uno o todo), y dice cuánto ocupa. No se indexa.

**Seguir en otro caso.** El audio de Limpia pasa a Voz, Tararea o Trino; la grabación de Voz, a Limpia; la foto de Colorea, a Relieve o Recorta; la de Encuentra, a cualquiera de los tres. Se deja en la misma base, se abre el otro caso y este la toma y la borra. Nada va por la dirección ni por el servidor.

**Sin internet.** Cada caso dice qué baja y cuánto pesa. «Dejar listo sin internet» guarda sus archivos en una caché propia, que el service worker usa solo si están; se borran con un toque. Lápiz queda fuera: su lectura la hace un servidor.

**Voz separa quién habla.** Segmentación de pyannote (MIT) y huellas de voz de WeSpeaker (CC BY 4.0), 8 MB entre las dos. Entra solo si acierta con grabaciones reales en español de dos y tres personas; si no, no se publica. Las voces se llaman «Persona 1» y «Persona 2» y se les puede poner nombre.

**Investigación.** Cada estudio dice cómo citarlo (APA y BibTeX, con copiar). En los que la persona participa, sus respuestas se guardan en su equipo si quiere, y se bajan en CSV.

## Entrega 3: casos de IA nuevos

Con modelo de licencia libre, útil en la vida diaria, y que se pueda probar aquí de verdad. Candidatos: traducir sin internet, preguntarle a tus
documentos (responde con la cita, no inventa), la letra chica de un contrato según la ley chilena, y medir cuánto se dobla una articulación.
El que no pase la prueba de calidad no se publica.

**Traduce** quedó con el motor y los modelos de Firefox más un glosario chileno. **Subraya** (preguntarle a los documentos) pasó por tres vueltas:

| Qué busca | XQuAD, 199 preguntas | Código del Trabajo, 39 | Ley del Consumidor, 26 |
| --- | --- | --- | --- |
| Solo palabras (BM25) | | 44 / 56 | 19 / 42 |
| multilingual-e5-small, por sentido | 86 / 95 | 49 / 69 | 38 / 65 |
| paraphrase-multilingual-MiniLM | 69 / 84 | 56 / 82 | 38 / 46 |
| e5 y un glosario de lo cotidiano a lo legal | 91 / 97 | 69 / 87 | 31 / 58 |
| e5 y palabras, y mmarco-mMiniLMv2 relee 15 | 91 / 99 | 54 / 85 | 54 / 65 |

Cada celda es el porcentaje de veces que lo correcto salió primero y entre los tres primeros. Las preguntas de las leyes están escritas como se
las haría cualquiera, y las del consumidor se escribieron después de elegir las reglas. El glosario se descartó por eso: subía en la ley con que se
escribió y nada en la otra. Se publica la última fila.

**Letra chica** (`src/modules/ia/letra-chica/`) lee un contrato y pone la ley al lado. Los números (horas, plazos, porcentajes) los comparan reglas;
de qué habla cada cláusula y si se parece a las que dan problemas lo dice un modelo de palabras de 437 KB, entrenado en 2 segundos con
`scripts/letra-chica/entrenar.mjs`. Un modelo de sentido (87 MB) subía la detección de 66 a 74 %: no valía la descarga.

| Contratos inventados | Malas marcadas | Marcadas o con la ley al lado | Marcas correctas |
| --- | --- | --- | --- |
| Primera vuelta, los que vi al escribir las reglas | 96 % | | |
| Primera vuelta, a ciegas | 48 % | | |
| Segunda vuelta, a ciegas (24 contratos, 74 cláusulas malas) | 68 % | 88 % | 94 % |

La primera vuelta enseñó que medir con lo mismo que se ajusta engaña. Por eso el examen de la segunda se escribió aparte, se rindió una vez y no se
mira para corregir: `tests/fixtures/letra-chica-examen.json` es solo para notar si algo empeora. Y por eso hay tres niveles: lo seguro se marca, y lo
dudoso solo muestra el artículo. También se corrió sobre 13 contratos públicos reales para encontrar falsas alarmas. La página nunca dice «ilegal».
La ley del consumidor vigente es el texto refundido (DFL 3, norma 1160403); la 19.496 de la norma 61438 quedó vieja.

**Ángulo** (`src/modules/ia/angulo/`) mide en la imagen, no en las tres dimensiones que estima el modelo: con esas, la rodilla saltaba de un cuadro al
otro. Por eso pide verse de lado, y avisa cuando no. El modelo grande de Google no se usó: el chico (5,8 MB) tarda 20 ms por cuadro sin tarjeta
gráfica. Se guardan los puntos de cada cuadro y no la imagen, así elegir otra articulación no repite el video. El tobillo quedó fuera por ruidoso.
Qué tan bien mide contra un goniómetro lo dice un estudio ajeno (unos 15° de error), y la página lo cita.

## Decisiones mías

- Sin archivos adjuntos por ahora: el respaldo diario sale por correo y una base con archivos deja de caber. Los enlaces sí.
- La búsqueda se calcula al momento, sin índice aparte: son miles de filas, no millones, y así nunca queda desactualizada.
- Un apunte reservado se cifra en el servidor, no en el navegador: si se pierde la llave de acceso, el dueño no pierde sus notas. A cambio, quien
  tenga a la vez la base y la clave de cifrado podría leerlas; por eso la clave vive fuera de la base.

## Terminado cuando

Cada pieza tiene su prueba, el panel se revisó en teléfono y escritorio, claro y oscuro, y las páginas públicas siguen en 97 o más en Lighthouse móvil.
