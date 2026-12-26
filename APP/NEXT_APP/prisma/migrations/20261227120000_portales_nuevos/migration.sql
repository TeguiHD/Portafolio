-- Dos portales más en la búsqueda de ofertas (src/lib/empleos/portales.ts).
ALTER TYPE "JobSource" ADD VALUE IF NOT EXISTS 'WEWORKREMOTELY';
ALTER TYPE "JobSource" ADD VALUE IF NOT EXISTS 'WORKINGNOMADS';
