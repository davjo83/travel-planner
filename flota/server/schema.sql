-- Base de datos de Control de Flota (Cloudflare D1)
CREATE TABLE IF NOT EXISTS usuarios (
  id TEXT PRIMARY KEY,
  usuario TEXT NOT NULL UNIQUE,
  nombre TEXT NOT NULL,
  rol TEXT NOT NULL CHECK (rol IN ('admin', 'operador', 'propietario')),
  vehiculos TEXT NOT NULL DEFAULT '[]', -- para propietarios: ids de vehículos que puede ver
  pass_hash TEXT NOT NULL,
  pass_salt TEXT NOT NULL,
  activo INTEGER NOT NULL DEFAULT 1,
  creado TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sesiones (
  token TEXT PRIMARY KEY,
  usuario_id TEXT NOT NULL,
  expira INTEGER NOT NULL
);

-- Vehículos, conductores, liquidaciones y ajustes se guardan como documentos JSON
CREATE TABLE IF NOT EXISTS docs (
  coleccion TEXT NOT NULL,
  id TEXT NOT NULL,
  data TEXT NOT NULL,
  actualizado TEXT NOT NULL,
  actualizado_por TEXT,
  PRIMARY KEY (coleccion, id)
);

-- Fotos (comprimidas en el celular antes de subirlas)
CREATE TABLE IF NOT EXISTS fotos (
  id TEXT PRIMARY KEY,
  tipo TEXT NOT NULL,
  data TEXT NOT NULL, -- base64
  creado TEXT NOT NULL,
  creado_por TEXT
);
