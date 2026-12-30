-- ¿Está libre el nombre de tu negocio? (30-12-2026): pública y activa, como en el registro (src/lib/tool-registry.ts). Si ya existe, no se toca.
INSERT INTO "Tool" ("id", "slug", "name", "description", "icon", "category", "isPublic", "isActive", "sortOrder", "createdAt", "updatedAt") VALUES
  ('tool_nombre_de_negocio', 'nombre-de-negocio', '¿Está libre el nombre de tu negocio?', 'Si el nombre de tu negocio está libre como dominio, marca, empresa y en las redes.', 'nombre-de-negocio', 'chile', true, true, 62, NOW(), NOW())
ON CONFLICT ("slug") DO NOTHING;
