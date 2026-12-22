-- Tres herramientas chilenas más (22-12-2026): finiquito, días hábiles y reajuste por IPC. Públicas y activas, como en el
-- registro (src/lib/tool-registry.ts). Si ya existen (alguien las creó en el panel), no se tocan.
INSERT INTO "Tool" ("id", "slug", "name", "description", "icon", "category", "isPublic", "isActive", "sortOrder", "createdAt", "updatedAt") VALUES
  ('tool_chile_finiquito', 'finiquito', 'Calculadora de finiquito', 'Calcula tu finiquito según por qué termina el contrato: años de servicio, aviso previo, vacaciones y días por pagar.', 'finiquito', 'chile', true, true, 35, NOW(), NOW()),
  ('tool_chile_dias_habiles', 'dias-habiles', 'Días hábiles y feriados', 'Suma o cuenta días hábiles en Chile y mira los feriados de cada año, con los que hacen fin de semana largo.', 'dias-habiles', 'chile', true, true, 36, NOW(), NOW()),
  ('tool_chile_reajuste_ipc', 'reajuste-ipc', 'Reajuste por IPC', 'Reajusta un arriendo, una pensión u otro monto por el IPC entre dos meses, con el aviso listo para mandar.', 'reajuste-ipc', 'chile', true, true, 37, NOW(), NOW())
ON CONFLICT ("slug") DO NOTHING;
