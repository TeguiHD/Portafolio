-- ¿Cuántos segundos tendrías? (30-12-2026): pública y activa, como en el registro (src/lib/tool-registry.ts). Si ya existe, no se toca.
INSERT INTO "Tool" ("id", "slug", "name", "description", "icon", "category", "isPublic", "isActive", "sortOrder", "createdAt", "updatedAt") VALUES
  ('tool_segundos_temblor', 'segundos-temblor', '¿Cuántos segundos tendrías?', 'Cuánto pasa entre el primer golpe de un terremoto y lo fuerte, en tu comuna.', 'segundos-temblor', 'chile', true, true, 61, NOW(), NOW())
ON CONFLICT ("slug") DO NOTHING;
