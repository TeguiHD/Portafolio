-- Dos herramientas más (23-12-2026): calculadora de notas y censurar una imagen. Públicas y activas, como en el registro
-- (src/lib/tool-registry.ts). Si ya existen (alguien las creó en el panel), no se tocan.
INSERT INTO "Tool" ("id", "slug", "name", "description", "icon", "category", "isPublic", "isActive", "sortOrder", "createdAt", "updatedAt") VALUES
  ('tool_notas', 'notas', 'Calculadora de notas', 'Pasa el puntaje de una prueba a nota de 1,0 a 7,0 y dice qué nota necesitas para pasar el ramo.', 'notas', 'chile', true, true, 52, NOW(), NOW()),
  ('tool_censurar_imagen', 'censurar-imagen', 'Censurar una imagen', 'Tapa caras, RUT, teléfonos y direcciones en una foto o una captura. Los busca por ti y nada se sube.', 'censurar-imagen', 'images', true, true, 53, NOW(), NOW())
ON CONFLICT ("slug") DO NOTHING;

-- El conversor ahora también abre las fotos HEIC de iPhone, y su línea del catálogo lo dice.
UPDATE "Tool" SET description = 'Convierte fotos HEIC de iPhone, PNG, JPG, WebP, AVIF, GIF o BMP a JPG, PNG o WebP, de a una o en lote.' WHERE slug = 'convertir-imagen';
