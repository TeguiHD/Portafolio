-- ¿Dónde es esta foto? (30-12-2026): pública y activa, como en el registro (src/lib/tool-registry.ts). Si ya existe, no se toca.
INSERT INTO "Tool" ("id", "slug", "name", "description", "icon", "category", "isPublic", "isActive", "sortOrder", "createdAt", "updatedAt") VALUES
  ('tool_ubicar_foto', 'ubicar-foto', '¿Dónde es esta foto?', 'Estima en qué zona del mundo se tomó una foto y busca de qué página salió.', 'ubicar-foto', 'images', true, true, 57, NOW(), NOW())
ON CONFLICT ("slug") DO NOTHING;
