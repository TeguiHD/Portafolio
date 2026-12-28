-- Entender una carta (28-12-2026): pública y activa, como en el registro (src/lib/tool-registry.ts). Si ya existe, no se toca.
INSERT INTO "Tool" ("id", "slug", "name", "description", "icon", "category", "isPublic", "isActive", "sortOrder", "createdAt", "updatedAt") VALUES
  ('tool_entender_carta', 'entender-carta', 'Entender una carta', 'Pega o fotografía una carta oficial y te dice hasta cuándo tienes, qué te piden, cuánto y qué pasa si no.', 'entender-carta', 'chile', true, true, 55, NOW(), NOW())
ON CONFLICT ("slug") DO NOTHING;
