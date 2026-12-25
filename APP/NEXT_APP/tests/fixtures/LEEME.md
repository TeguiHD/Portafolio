# Archivos de prueba

- `voz-esopo-161.ogg`: los primeros 22 s de «El nogal» (fábula 161), de *Las Fábulas de Esopo, volumen 6*, leída por
  Matías Whitney para LibriVox. Dominio público:
  https://archive.org/details/fabulas_esopo_06_librivox (archivo `fabulas_06_161_esopo_64kb.mp3`, sha256
  `5807b9dfedc26128574260661cef8a0a3ea8789ce2c56566f338ae88f6c09a17`), recortado y pasado a Opus de 16 kHz con ffmpeg.
  Lo usan `tests/e2e/ia.spec.ts` y `scripts/capturas-ia.mjs`.
- `foto-celular.heic`: 320 × 240 en HEVC, girada 90° y con colores Display P3, como las de un iPhone. Es un dibujo de cuatro
  colores (rojo, verde, azul y amarillo) y su EXIF es el inventado del sitio (`src/lib/tools/foto-ejemplo.ts`): no es la foto
  de nadie. Se armó con ffmpeg (libx265) y las cajas de ISO-BMFF escritas a mano. La usan `heif-logica.spec.ts` y `heic.spec.ts`.
- `leccion-tulp.jpg`: «La lección de anatomía del Dr. Nicolaes Tulp», de Rembrandt (1632), dominio público, bajada de Wikimedia
  Commons y achicada a 1000 px. Tiene ocho caras a la vista y sirve para probar que se tapan todas. La usa `censura.spec.ts`.
- `voz-dos-personas.ogg`: la misma lectura de «El nogal», con los segundos 7,5 a 15 más graves y lentos (bajados a 11,8 kHz con
  ffmpeg) para que suenen a otra persona. Sirve para probar «Separar por persona» en Voz. La usa `ia-guardado.spec.ts`.
