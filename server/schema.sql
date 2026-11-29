-- Script de Inicialización PostgreSQL - AquaChile MVP Psicolaboral
-- Archivo: server/schema.sql
-- Ejecutar: psql -U postgres -d aquachile_db -f schema.sql

DROP TABLE IF EXISTS evaluaciones CASCADE;
DROP TABLE IF EXISTS solicitudes CASCADE;
DROP TABLE IF EXISTS postulaciones CASCADE;
DROP TABLE IF EXISTS ofertas CASCADE;
DROP TABLE IF EXISTS candidatos CASCADE;
DROP TABLE IF EXISTS usuarios CASCADE;

-- 1. Tabla de Usuarios (Crear PRIMERO para evitar errores de FK)
CREATE TABLE usuarios (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,  -- Almacenar hash bcrypt
    rol VARCHAR(50) NOT NULL CHECK (rol IN ('analista', 'evaluador', 'admin')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Tabla de Ofertas Laborales
CREATE TABLE ofertas (
    id SERIAL PRIMARY KEY,
    cargo VARCHAR(150) NOT NULL,
    categoria VARCHAR(100) NOT NULL,           -- Familia de cargo
    ubicacion VARCHAR(100) NOT NULL,
    modalidad VARCHAR(20) NOT NULL CHECK (modalidad IN ('presencial', 'hibrida', 'remota')),
    fecha_publicacion DATE,
    cupos INTEGER NOT NULL DEFAULT 1 CHECK (cupos > 0),
    descripcion TEXT NOT NULL,
    funciones TEXT NOT NULL,
    requisitos TEXT NOT NULL,
    beneficios TEXT NOT NULL,
    sueldo_rango VARCHAR(100) NOT NULL,
    publicada BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Tabla de Candidatos (Internos - para evaluación psicolaboral)
CREATE TABLE candidatos (
    id SERIAL PRIMARY KEY,
    rut VARCHAR(20) UNIQUE NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    cargo VARCHAR(100),
    familia_cargo VARCHAR(100) NOT NULL,
    cv_url VARCHAR(255),
    estado VARCHAR(50) DEFAULT 'Nuevo' CHECK (estado IN ('Nuevo', 'En Proceso', 'Entrevistado', 'Contratado', 'Rechazado', 'Eliminado')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Tabla de Postulaciones (Externas - portal público)
CREATE TABLE postulaciones (
    id SERIAL PRIMARY KEY,
    oferta_id INT REFERENCES ofertas(id) ON DELETE CASCADE,
    rut VARCHAR(20) NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL,
    telefono VARCHAR(30),
    cv_url VARCHAR(255),  -- URL en Google Drive: carpeta "RUT - Nombre"
    estado VARCHAR(50) DEFAULT 'Recibida' CHECK (estado IN ('Recibida', 'En Revisión', 'Entrevista', 'Rechazada', 'Contratada')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(oferta_id, rut)  -- Un postulante no puede postular dos veces a la misma oferta
);

-- 5. Tabla de Solicitudes (Flujo evaluación psicolaboral)
CREATE TABLE solicitudes (
    id SERIAL PRIMARY KEY,
    candidato_id INT REFERENCES candidatos(id) ON DELETE CASCADE,
    analista_id INT REFERENCES usuarios(id) ON DELETE SET NULL,
    usuario_id INT REFERENCES usuarios(id) ON DELETE SET NULL,
    cargo_postulado VARCHAR(100) NOT NULL,
    unidad VARCHAR(100),
    ubicacion VARCHAR(100),
    estado VARCHAR(50) DEFAULT 'Pendiente' CHECK (estado IN ('Pendiente', 'En Proceso', 'Completado', 'Rechazado', 'Finalizada')),
    fecha_solicitud DATE DEFAULT CURRENT_DATE,
    observaciones TEXT
);

-- 6. Tabla de Evaluaciones Psicolaborales
CREATE TABLE evaluaciones (
    id SERIAL PRIMARY KEY,
    solicitud_id INT REFERENCES solicitudes(id) ON DELETE CASCADE,
    evaluador_id INT REFERENCES usuarios(id) ON DELETE SET NULL,
    resultado VARCHAR(50) CHECK (resultado IN ('Recomendado', 'Recomendado con Observaciones', 'No Recomendado')),
    informe_url VARCHAR(255),
    observaciones TEXT,
    fecha_evaluacion DATE DEFAULT CURRENT_DATE
);

-- Índices para performance
CREATE INDEX idx_ofertas_publicada ON ofertas(publicada);
CREATE INDEX idx_ofertas_categoria ON ofertas(categoria);
CREATE INDEX idx_postulaciones_oferta ON postulaciones(oferta_id);
CREATE INDEX idx_postulaciones_rut ON postulaciones(rut);
CREATE INDEX idx_candidatos_rut ON candidatos(rut);
CREATE INDEX idx_solicitudes_candidato ON solicitudes(candidato_id);
CREATE INDEX idx_solicitudes_estado ON solicitudes(estado);
CREATE INDEX idx_evaluaciones_solicitud ON evaluaciones(solicitud_id);

-- ============================================
-- DATOS DE PRUEBA INICIALES
-- ============================================

-- Usuarios (passwords hasheados con bcrypt: "123456")
-- Hash generado: $2a$10$xJwK5q9vJzqVqJ5q9vJzqO (ejemplo, regenerar en seed)
INSERT INTO usuarios (nombre, email, password, rol) VALUES
('Analista de Reclutamiento', 'analista@aquachile.cl', '$2a$10$xJwK5q9vJzqVqJ5q9vJzqO', 'analista'),
('Psicólogo Evaluador', 'psicologo@aquachile.cl', '$2a$10$xJwK5q9vJzqVqJ5q9vJzqO', 'evaluador'),
('Administrador Sistema', 'admin@aquachile.cl', '$2a$10$xJwK5q9vJzqVqJ5q9vJzqO', 'admin');

-- Ofertas de prueba
INSERT INTO ofertas (cargo, categoria, ubicacion, modalidad, fecha_publicacion, cupos, descripcion, funciones, requisitos, beneficios, sueldo_rango, publicada) VALUES
('Operador de Planta', 'Operaciones', 'Puerto Montt', 'presencial', CURRENT_DATE, 3,
 'Operación y mantenimiento de planta de proceso',
 'Operar equipos de producción; Monitorear parámetros de proceso; Reportar incidencias',
 'Enseñanza media completa; Experiencia 1 año en planta industrial; Disponibilidad turnos',
 'Alimentación; Transporte; Seguro complementario; Bonos producción',
 '$650.000 - $800.000', true),

('Supervisor de Calidad', 'Calidad', 'Puerto Montt', 'hibrida', CURRENT_DATE, 1,
 'Supervisión de procesos de calidad en planta',
 'Implementar planes de muestreo; Auditar procesos; Gestionar no conformidades',
 'Técnico nivel superior en Alimentos/Química; Experiencia 2 años HACCP/ISO; Liderazgo',
 'Alimentación; Transporte; Seguro complementario; Capacitación continua',
 '$900.000 - $1.100.000', true),

('Analista de RRHH', 'Administración', 'Puerto Varas', 'remota', CURRENT_DATE, 1,
 'Gestión de reclutamiento y selección',
 'Publicar ofertas; Filtrar CVs; Coordinar entrevistas; Onboarding',
 'Psicólogo o afín; Experiencia 2 años reclutamiento; Manejo ATS',
 'Horario flexible; Trabajo remoto; Día cumpleaños; Capacitación',
 '$800.000 - $950.000', false),

('Mantenedor Mecánico', 'Mantenimiento', 'Quellón', 'presencial', CURRENT_DATE, 2,
 'Mantenimiento preventivo y correctivo de equipos',
 'Ejecutar planes mantenimiento; Diagnosticar fallas; Reportar KPIs',
 'Técnico mecánico industrial; Soldadura; Experiencia 2 años; Turnos 4x3',
 'Alimentación; Transporte; Seguro complementario; Vivienda',
 '$750.000 - $900.000', true);

-- Candidatos de prueba
INSERT INTO candidatos (rut, nombre, email, cargo, familia_cargo, estado) VALUES
('15.420.180-5', 'Roberto Gómez', 'roberto.gomez@correo.cl', 'Jefe de Centro de Cultivo', 'Operaciones', 'Nuevo'),
('18.230.450-K', 'Camila Silva', 'camila.silva@correo.cl', 'Supervisora de Calidad Planta', 'Calidad', 'En Proceso'),
('12.345.678-9', 'Juan Pérez', 'juan.perez@correo.cl', 'Operador de Planta', 'Operaciones', 'Nuevo');

-- Solicitudes de prueba
INSERT INTO solicitudes (candidato_id, analista_id, usuario_id, cargo_postulado, unidad, ubicacion, estado, observaciones) VALUES
(1, 1, 1, 'Jefe de Centro de Cultivo', 'Operaciones', 'Puerto Montt', 'En Proceso', 'Entrevista programada para el 15/12'),
(2, 1, 1, 'Supervisora de Calidad Planta', 'Calidad', 'Puerto Montt', 'Pendiente', 'En espera de documentación');

-- Postulaciones de prueba
INSERT INTO postulaciones (oferta_id, rut, nombre, email, telefono, estado) VALUES
(1, '20.111.222-3', 'Pedro López', 'pedro.lopez@correo.cl', '+56 9 8765 4321', 'Recibida'),
(1, '21.222.333-4', 'María González', 'maria.gonzalez@correo.cl', '+56 9 1234 5678', 'En Revisión'),
(2, '22.333.444-5', 'Carlos Ruiz', 'carlos.ruiz@correo.cl', '+56 9 2345 6789', 'Recibida');