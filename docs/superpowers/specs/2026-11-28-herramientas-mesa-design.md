# Rediseño de las herramientas: mesa de trabajo en el sitio, aplicación nativa en el escritorio

Fecha: 28-11-2026. Proyecto 4 del orden acordado el 25-11 («rediseño de herramientas»), ampliado el 28-11 con las
herramientas de bait.cl que no tenemos.

## Intención

La auditoría del 25-11 encontró que las herramientas son muy buenas en contenido y confianza, pero por dentro son cajas
dentro de cajas, con texto chico y gris, y cada una inventa sus controles (pestañas y chips en el QR, botones
segmentados en el sueldo, íconos y números sin nombre en el JSON). El JSON abre vacío y obliga a pegar algo antes de ver
qué hace. En el celular el resultado del sueldo queda bajo cinco grupos de controles.

El dueño quiere herramientas más simples y modernas, todas con el mismo patrón, y que dentro del modo escritorio se
sientan como programas del PC, no como una página web metida en una ventana.

## Lo que decidió el dueño

- 27-11, maquetas A/B/C (lienzo https://claude.ai/artifact/UoSAgW4vnpaBg6TBRfxQUx): **A «dos lados»** con la **barra
  grande de B** (la barra de proporciones del sueldo, alta y con texto dentro). Las maquetas de referencia son, en ese
  lienzo, «A. Dos lados» (JSON, sueldo, QR, celular) para el sitio y «Nativa dentro del modo escritorio» más «Nativa:
  sueldo / JSON / QR» para el escritorio (en estas tres, lo de adentro de la ventana; la fila de título y la barra del
  sitio no van). Medidas finas que las maquetas no fijen quedan al constructor.
- 28-11: **el aspecto de PC solo dentro del modo escritorio**; en /herramientas va la A como página web. Las herramientas
  dentro del escritorio deben sentirse nativas.
- 28-11: crear las herramientas de bait.cl que no tenemos, «de forma profesional», en este orden: 1) rediseño de las 33
  actuales, 2) Chile y desarrollo, 3) soporte técnico, 4) seguridad, 5) scripts de Windows, 6) visores de archivos.
- 28-11: el clic del escritorio es la grabación de bait.cl, con permiso de su autor (hecho aparte, no es parte de este
  diseño).

## Enfoques considerados

- **A. Dos lados** (elegido): lo que pones a la izquierda, lo que sale a la derecha, separados por una línea; botones con
  nombre arriba de cada lado; el resultado siempre a la vista. Sirve igual para texto (JSON), cálculo (sueldo) y diseño
  (QR).
- **B. Escenario y ajustes**: resultado al centro y ajustes en una columna derecha. Se descartó como patrón general; de
  ella queda la barra grande del resultado numérico.
- **C. Una columna**: lo más simple, pero el resultado queda bajo los campos (el problema que se quería quitar).
- Aspecto de PC en todas partes o solo en el escritorio: el dueño eligió **solo en el escritorio**. Así el sitio sigue
  siendo una página (con su identidad «n.», su SEO y su guía) y el escritorio gana programas que se sienten de Windows.

## Objetivos

1. Un solo vocabulario de mesa para las 33 herramientas y las nuevas: mismos campos, selectores, botones, línea de
   estado y barra de resultado.
2. Dos aspectos del mismo vocabulario, sin duplicar herramientas: **web** en /herramientas/<slug> y **PC** en
   /escritorio/app/<slug>.
3. Cada herramienta abre con un **ejemplo cargado** y un resultado visible, y tiene «Volver al ejemplo».
4. Botones con nombre (ícono opcional al lado, nunca solo ícono), texto de controles a 15–16 px en web.
5. En el celular el resultado va primero (compacto) y los campos debajo.
6. Las ~42 herramientas nuevas nacen con este vocabulario, en olas.

## No objetivos

- No cambia lo que calcula ni lo que hace cada herramienta (solo cómo se presenta). Las pruebas que ya existen siguen
  comprobando lo mismo; las que suponen que la herramienta abre vacía se reescriben para el ejemplo cargado.
- No se toca la carcasa del sitio (cabecera, catálogo, guía, «Cómo se hizo», relacionadas, JSON-LD).
- Las 9 de imágenes conservan su escenario (se trabaja sobre la foto); solo se alinean botones, textos y línea de estado.

## Antiobjetivos (si pasa esto, falló aunque funcione)

- Rótulos en mayúsculas, cajas de aviso, tarjetas dentro de tarjetas, «·» como separador.
- Copiar código, textos o aspecto de bait.cl. Las herramientas nuevas se diseñan y escriben desde cero con fuentes
  primarias (SII, Dirección del Trabajo, INE, RFC, documentación de cada formato).
- Romper los invariantes de `pnpm seo:audit` (TOOL_COUNT, `const SLUG`, buildToolMetadata…).
- Que el escritorio se vea como «la página con otro color»: la ventana no repite el título, ni migas, ni la bajada.
- Peor rendimiento: Lighthouse celular de una herramienta no baja de lo que tiene hoy (96–97).

## Diseño

### Vocabulario compartido

Componentes nuevos en `src/components/tools/mesa/` (junto a los de la mesa de imágenes), cada uno con una sola tarea:
la mesa (dos lados), la fila de acciones de cada lado, el campo con etiqueta y ayuda, el selector segmentado, el campo
de número con unidad y separador de miles (el que ya existe), la línea de estado, la barra de proporciones con su
leyenda, y la acción «Volver al ejemplo». Las herramientas dejan de dibujar sus propias cajas.

El aspecto se elige con un atributo en la raíz: `data-aspecto="pc"` lo pone `AppHerramienta` (escritorio); sin él, web.
El CSS de cada aspecto va en su propio archivo; el de PC solo lo carga la ruta del escritorio.

### Aspecto web (sitio)

Como la maqueta A: título a la izquierda (migas, h1 de 32 px, bajada de una línea), debajo la mesa a lo ancho con una
línea arriba y otra entre los dos lados, sin fondos de tarjeta. Cada lado tiene su fila con el nombre del lado y sus
botones con nombre. El lado del resultado queda fijo al bajar en pantallas anchas. Abajo una línea de estado («JSON
válido, 10 líneas»). Colores y tipografía del sitio (Inter, teal #5eead4, temas claro y oscuro).

### Aspecto PC (escritorio)

Como la maqueta «Nativa dentro del modo escritorio»: la barra de título de la ventana ya dice el nombre, así que adentro
va directo la **barra de comandos** (botones de 34 px con ícono de 16 px y nombre), los **dos paneles** (el de entrada
con fondo de capa apenas más claro) y la **barra de estado** de 28–30 px con separadores verticales. Fuente del sistema
(`"Segoe UI Variable Text", "Segoe UI", system-ui`), esquinas de 4 px en controles y 8 px en superficies, campos con
línea inferior que se vuelve del color de acento al enfocar, selector segmentado con indicador inferior. Temas claro y
oscuro como los del escritorio.

### Familias y orden de migración (ola 1)

1. Chile: sueldo líquido, boleta de honorarios, IVA, UF/UTM, RUT.
2. Texto y desarrollo: JSON, Base64, JWT, regex, binario, esteganografía con emojis, banner ASCII, Nginx, reverse shell.
3. Diseño y enlaces: QR, enlaces, paleta, ASCII.
4. Redes y seguridad: DNS, subredes, contraseñas.
5. Varias: unidades, sorteos, metadatos.
6. Imágenes (9): alinear botones, textos y estado con el resto.

### Olas de herramientas nuevas

Cada ola tiene su diseño corto propio antes de construir (qué fuente oficial usa, qué calcula, qué ejemplo trae). Cada
herramienta nueva trae: ruta y layout con el patrón SEO, registro y TOOL_COUNT, guía y preguntas, «Cómo se hizo» con
fuentes, app del escritorio, y pruebas.

- Ola 2, Chile y desarrollo: días hábiles (feriados de Chile), finiquito y vacaciones, reajuste por IPC, cotización en
  PDF, UUID, cron, conversor de colores, contador de caracteres, enlaces UTM, metaetiquetas y vista previa.
- Ola 3, soporte técnico: qué equipo tengo, cámara y micrófono, prueba de teclado, píxeles muertos.
- Ola 4, seguridad: cuánto tarda en romperse una contraseña, contraseña filtrada (por rango de hash, la contraseña no sale
  del equipo; pide permiso de CSP), firma de correo, checklist de seguridad para pymes, simulador de phishing, qué tan
  expuesta está tu empresa, costo de una caída; DKIM en el verificador DNS.
- Ola 5, scripts de Windows: limpieza, informe del equipo, revisión de seguridad, respaldo de carpetas, instalar apps,
  reparar la red, perfiles Wi-Fi, ajustes .reg, firmas de Outlook masivas, reglas de firewall, tarea programada. Un solo
  motor de generación con plantillas revisadas.
- Ola 6, visores: PDF, Word, Excel, PowerPoint, Photoshop, Illustrator, AutoCAD, 3D y uno genérico. Antes de construir,
  revisar licencia y peso de cada biblioteca; todo en el navegador, sin subir archivos.

### Decisiones mías (revisión del constructor, 28-11)

- **El ejemplo** se carga en el navegador al abrir, sin pedir nada al servidor. Las que dependen del servidor (DNS, la
  explicación con IA del regex) traen la entrada lista pero consultan solo cuando la persona lo pide. Las de azar
  (contraseñas, sorteos) generan su ejemplo al abrir, en el equipo. Las 9 de imágenes no traen foto de ejemplo (pesaría y
  no ayuda): siguen abriendo con su zona para soltar la imagen.
- **Resultado primero en el celular** solo donde el resultado es corto: las de Chile, QR, paleta, subredes, unidades,
  contraseñas. Las de texto (JSON, Base64, JWT, regex…) dejan la entrada arriba.
- **La cabecera de cada herramienta** (ToolPageHeader) pasa a la izquierda con h1 de 32 px y una bajada; la línea «Funciona
  en tu navegador…» pasa a ser lo primero de la línea de estado. El h1 sigue siendo el nombre (las pruebas de SEO no
  cambian).
- **La barra de proporciones** va donde un monto se reparte: sueldo líquido, boleta de honorarios e IVA.

## Cómo se prueba

- Las pruebas actuales de cada herramienta siguen pasando sin cambiar lo que comprueban (solo nombres de botones si
  cambian, y entonces con el nombre nuevo).
- Por herramienta migrada (salvo las de imágenes): al abrir hay un resultado no vacío (el ejemplo); «Volver al ejemplo» lo restaura; ningún
  botón queda sin nombre accesible; en el celular, en las de resultado corto, el resultado está antes que los campos.
- En el escritorio: la herramienta tiene `data-aspecto="pc"`, usa la fuente del sistema y no muestra título ni migas.
- Capturas a 1440 y 390 px, en claro y oscuro, revisadas antes de cerrar cada familia; Lighthouse celular de una
  herramienta por familia.

## Lo que queda al constructor

Nombres exactos de componentes y archivos, el reparto de CSS entre web y PC, el ejemplo de cada herramienta (real, sin
datos de clientes), y el texto de la línea de estado de cada una.
