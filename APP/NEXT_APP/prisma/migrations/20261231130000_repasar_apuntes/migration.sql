-- Repasar apuntes (28-12-2026): pública y activa, como en el registro (src/lib/tool-registry.ts). Si ya existe, no se toca.
INSERT INTO "Tool" ("id", "slug", "name", "description", "icon", "category", "isPublic", "isActive", "sortOrder", "createdAt", "updatedAt") VALUES
  ('tool_repasar_apuntes', 'repasar-apuntes', 'Repasar apuntes', 'Convierte tus apuntes en preguntas y te las vuelve a hacer justo antes de que las olvides.', 'repasar-apuntes', 'utility', true, true, 56, NOW(), NOW())
ON CONFLICT ("slug") DO NOTHING;
