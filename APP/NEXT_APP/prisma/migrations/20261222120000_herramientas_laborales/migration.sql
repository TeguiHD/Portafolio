-- Cuatro herramientas chilenas más (22-12-2026): finiquito, días hábiles, reajuste por IPC y feriados. Públicas y activas, como en el
-- registro (src/lib/tool-registry.ts). Si ya existen (alguien las creó en el panel), no se tocan.
INSERT INTO "Tool" ("id", "slug", "name", "description", "icon", "category", "isPublic", "isActive", "sortOrder", "createdAt", "updatedAt") VALUES
  ('tool_chile_finiquito', 'finiquito', 'Calculadora de finiquito', 'Calcula tu finiquito según cómo termina el contrato: años de servicio, aviso, vacaciones y días por pagar.', 'finiquito', 'chile', true, true, 35, NOW(), NOW()),
  ('tool_chile_dias_habiles', 'dias-habiles', 'Días hábiles', 'Suma días hábiles a una fecha o cuenta cuántos hay entre dos, con los feriados de Chile ya descontados.', 'dias-habiles', 'chile', true, true, 36, NOW(), NOW()),
  ('tool_chile_reajuste_ipc', 'reajuste-ipc', 'Reajuste por IPC', 'Reajusta un arriendo, una pensión u otro monto por el IPC entre dos meses, con el aviso listo para mandar.', 'reajuste-ipc', 'chile', true, true, 37, NOW(), NOW()),
  ('tool_chile_feriados', 'feriados', 'Feriados y vacaciones', 'Los feriados de Chile en un calendario y las mejores fechas para pedir vacaciones y descansar más días.', 'feriados', 'chile', true, true, 38, NOW(), NOW())
ON CONFLICT ("slug") DO NOTHING;
