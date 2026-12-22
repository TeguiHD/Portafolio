-- El generador de contraseñas también revisa si una que ya se usa apareció en una filtración (22-12-2026).
UPDATE "Tool" SET description = 'Genera contraseñas o frases de paso al azar y revisa si la que ya usas apareció en una filtración.' WHERE slug = 'claves';
