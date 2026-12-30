-- Pistas de una grabación (30-12-2026): pública y activa, como en el registro (src/lib/tool-registry.ts). Si ya existe, no se toca.
INSERT INTO "Tool" ("id", "slug", "name", "description", "icon", "category", "isPublic", "isActive", "sortOrder", "createdAt", "updatedAt") VALUES
  ('tool_pistas_grabacion', 'pistas-grabacion', 'Pistas de una grabación', 'Mide a qué velocidad y distancia pasó un avión por su sonido, y lee la fecha y el lugar del archivo.', 'pistas-grabacion', 'security', true, true, 58, NOW(), NOW())
ON CONFLICT ("slug") DO NOTHING;
