-- Mi cara en internet (30-12-2026): pública y activa, como en el registro (src/lib/tool-registry.ts). Si ya existe, no se toca.
INSERT INTO "Tool" ("id", "slug", "name", "description", "icon", "category", "isPublic", "isActive", "sortOrder", "createdAt", "updatedAt") VALUES
  ('tool_mi_cara_en_internet', 'mi-cara-en-internet', 'Mi cara en internet', 'Busca tu propia cara en los buscadores de rostros y pide que te saquen de ellos.', 'mi-cara-en-internet', 'security', true, true, 60, NOW(), NOW())
ON CONFLICT ("slug") DO NOTHING;
