-- Comparar tu CV con un aviso (26-12-2026): la parte de Postulaciones que sirve a cualquiera, pública y sin guardar datos.
-- Igual que en el registro (src/lib/tool-registry.ts). Si ya existe (alguien la creó en el panel), no se toca.
INSERT INTO "Tool" ("id", "slug", "name", "description", "icon", "category", "isPublic", "isActive", "sortOrder", "createdAt", "updatedAt") VALUES
  ('tool_comparar_cv', 'comparar-cv', 'Comparar tu CV con un aviso', 'Compara tu CV con un aviso de trabajo: qué cubres, qué te falta y qué conviene mostrar. Nada se sube.', 'comparar-cv', 'utility', true, true, 54, NOW(), NOW())
ON CONFLICT ("slug") DO NOTHING;
