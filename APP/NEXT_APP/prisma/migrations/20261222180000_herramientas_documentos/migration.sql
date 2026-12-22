-- Diez herramientas más (22-12-2026): siete de documentos, grabar pantalla, comparar textos y crédito hipotecario. Públicas y activas,
-- como en el registro (src/lib/tool-registry.ts). Si ya existen (alguien las creó en el panel), no se tocan.
INSERT INTO "Tool" ("id", "slug", "name", "description", "icon", "category", "isPublic", "isActive", "sortOrder", "createdAt", "updatedAt") VALUES
  ('tool_unir_pdf', 'unir-pdf', 'Unir PDF', 'Junta varios PDF e imágenes en uno solo, en el orden que quieras. No se suben a ninguna parte.', 'unir-pdf', 'documents', true, true, 39, NOW(), NOW()),
  ('tool_organizar_pdf', 'organizar-pdf', 'Ordenar y dividir PDF', 'Mueve, gira o quita páginas de un PDF, saca solo las que necesitas o sepáralo en varios archivos.', 'organizar-pdf', 'documents', true, true, 40, NOW(), NOW()),
  ('tool_comprimir_pdf', 'comprimir-pdf', 'Comprimir PDF', 'Baja el peso de un PDF achicando sus imágenes. El texto se conserva: se puede seguir buscando y copiando.', 'comprimir-pdf', 'documents', true, true, 41, NOW(), NOW()),
  ('tool_firmar_pdf', 'firmar-pdf', 'Firmar PDF', 'Dibuja, escribe o saca de una foto tu firma y ponla en cualquier página de un PDF, con la fecha si quieres.', 'firmar-pdf', 'documents', true, true, 42, NOW(), NOW()),
  ('tool_imagenes_a_pdf', 'imagenes-a-pdf', 'Imágenes a PDF', 'Convierte fotos y escaneos en un PDF, en hoja carta, oficio chileno o A4, una imagen por página.', 'imagenes-a-pdf', 'documents', true, true, 43, NOW(), NOW()),
  ('tool_pdf_a_imagenes', 'pdf-a-imagenes', 'PDF a imágenes', 'Convierte las páginas de un PDF en JPG, PNG o WebP, con calidad para pantalla o para imprimir.', 'pdf-a-imagenes', 'documents', true, true, 44, NOW(), NOW()),
  ('tool_imagen_a_texto', 'imagen-a-texto', 'Imagen a texto', 'Saca el texto de una foto, una captura o un PDF escaneado para copiarlo y corregirlo. Lee en español.', 'imagen-a-texto', 'documents', true, true, 45, NOW(), NOW()),
  ('tool_grabar_pantalla', 'grabar-pantalla', 'Grabar pantalla', 'Graba tu pantalla con tu voz y tu cámara desde el navegador, sin instalar nada, sin marca de agua ni límite.', 'grabar-pantalla', 'dev', true, true, 46, NOW(), NOW()),
  ('tool_comparar_textos', 'comparar-textos', 'Comparar textos', 'Muestra qué cambió entre dos versiones de un texto, un contrato o un código, línea por línea y palabra por palabra.', 'comparar-textos', 'dev', true, true, 47, NOW(), NOW()),
  ('tool_credito_hipotecario', 'credito-hipotecario', 'Crédito hipotecario', 'Calcula tu dividendo en UF y en pesos, cuánto terminas pagando y cuánto ahorras si pagas de más.', 'credito-hipotecario', 'chile', true, true, 48, NOW(), NOW())
ON CONFLICT ("slug") DO NOTHING;
