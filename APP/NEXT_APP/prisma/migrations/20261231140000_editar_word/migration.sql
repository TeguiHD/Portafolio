-- Editar Word (29-12-2026): pública y activa, como en el registro (src/lib/tool-registry.ts). Si ya existe, no se toca.
INSERT INTO "Tool" ("id", "slug", "name", "description", "icon", "category", "isPublic", "isActive", "sortOrder", "createdAt", "updatedAt") VALUES
  ('tool_editar_word', 'editar-word', 'Editar Word', 'Abre un Word, cámbialo y guárdalo o pásalo a PDF, sin instalar nada y sin subirlo a ninguna parte.', 'editar-word', 'documents', true, true, 38, NOW(), NOW())
ON CONFLICT ("slug") DO NOTHING;
