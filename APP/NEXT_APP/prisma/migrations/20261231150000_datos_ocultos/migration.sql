-- La herramienta de metadatos ahora lee también documentos, PDF, video y audio: su nombre y su línea del catálogo lo dicen.
UPDATE "Tool" SET name = 'Datos ocultos de un archivo' WHERE slug = 'metadatos' AND name = 'Extractor de metadatos EXIF';
UPDATE "Tool" SET description = 'Lo que una foto, un Word, un PDF o un video cuentan de ti sin que se vea.' WHERE slug = 'metadatos';
