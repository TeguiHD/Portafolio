-- Herramientas rediseñadas el 22-12-2026 que además hacen algo nuevo: su línea del catálogo lo dice.
UPDATE "Tool" SET description = 'Genera contraseñas o frases de paso al azar y revisa si la que ya usas apareció en una filtración.' WHERE slug = 'claves';
UPDATE "Tool" SET description = 'Sortea ganadores con una ruleta, reparte una lista de nombres en grupos o saca números al azar.' WHERE slug = 'aleatorio';
UPDATE "Tool" SET description = 'Crea enlaces de WhatsApp con mensaje, de correo, de calendario y de cómo llegar, con su QR y botón web.' WHERE slug = 'enlaces';
UPDATE "Tool" SET description = 'Calcula red, máscara y rango en IPv4 o IPv6, divide una red en partes o repártela por equipos (VLSM).' WHERE slug = 'subredes';
UPDATE "Tool" SET description = 'Muestra lo que una foto dice de ti (lugar, fecha, equipo, si es de IA) y descarga copias sin esos datos.' WHERE slug = 'metadatos';
UPDATE "Tool" SET description = 'Esconde un mensaje en los píxeles de una imagen, con contraseña si quieres, y lee el que trae otra.' WHERE slug = 'esteganografia-imagen';
UPDATE "Tool" SET description = 'Convierte una imagen o tu cámara en vivo en arte ASCII o braille, y descárgalo en PNG, texto o HTML.' WHERE slug = 'ascii';
UPDATE "Tool" SET description = 'Crea un código QR, o cien de una lista, con tu diseño y en PNG o SVG. También lee uno antes de abrirlo.' WHERE slug = 'qr';
