-- ¿Quién me contacta? (30-12-2026): pública y activa, como en el registro (src/lib/tool-registry.ts). Si ya existe, no se toca.
INSERT INTO "Tool" ("id", "slug", "name", "description", "icon", "category", "isPublic", "isActive", "sortOrder", "createdAt", "updatedAt") VALUES
  ('tool_quien_me_contacta', 'quien-me-contacta', '¿Quién me contacta?', 'Qué se sabe de un teléfono, un correo, un sitio o una billetera antes de contestar.', 'quien-me-contacta', 'security', true, true, 59, NOW(), NOW())
ON CONFLICT ("slug") DO NOTHING;
