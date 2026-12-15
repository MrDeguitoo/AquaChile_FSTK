-- Migración 002: Cambiar fecha_reunion a TIMESTAMPTZ para manejo correcto de zonas horarias
-- Fecha: 2026-12-14
-- Problema: TIMESTAMP sin zona horaria causa discrepancias entre servidor y cliente

-- Cambiar el tipo de columna de TIMESTAMP a TIMESTAMPTZ
-- Esto preserva la información de zona horaria
ALTER TABLE candidatos
ALTER COLUMN fecha_reunion TYPE TIMESTAMPTZ
USING fecha_reunion AT TIME ZONE 'UTC';

-- Nota: Si los datos existentes fueron guardados como UTC, esto los convierte correctamente.
-- Si fueron guardados en zona horaria local del servidor, usar 'America/Santiago' en su lugar.