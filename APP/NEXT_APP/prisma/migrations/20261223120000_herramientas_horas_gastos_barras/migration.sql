-- Tres herramientas más (23-12-2026): horas extra, dividir gastos y código de barras. Públicas y activas, como en el registro
-- (src/lib/tool-registry.ts). Si ya existen (alguien las creó en el panel), no se tocan.
INSERT INTO "Tool" ("id", "slug", "name", "description", "icon", "category", "isPublic", "isActive", "sortOrder", "createdAt", "updatedAt") VALUES
  ('tool_horas_extra', 'horas-extra', 'Calculadora de horas extra', 'Calcula cuánto te deben pagar por tus horas extra, con las que hiciste o con tu horario de la semana.', 'horas-extra', 'chile', true, true, 49, NOW(), NOW()),
  ('tool_dividir_gastos', 'dividir-gastos', 'Dividir gastos', 'Divide los gastos de un viaje o un asado y dice quién le paga a quién con las menos transferencias.', 'dividir-gastos', 'utility', true, true, 50, NOW(), NOW()),
  ('tool_codigo_barras', 'codigo-barras', 'Generador de código de barras', 'Crea códigos de barras EAN-13, EAN-8, UPC-A o Code 128, de a uno o en una hoja de etiquetas para imprimir.', 'codigo-barras', 'utility', true, true, 51, NOW(), NOW())
ON CONFLICT ("slug") DO NOTHING;
