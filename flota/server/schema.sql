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
  creado TEXT NOT NULL,
  email TEXT,
  debe_cambiar_pass INTEGER NOT NULL DEFAULT 0,
  totp_secret TEXT,            -- secreto de la app autenticadora (activo)
  totp_pendiente TEXT,         -- secreto mientras se está activando
  totp_activo INTEGER NOT NULL DEFAULT 0,
  totp_respaldo TEXT,          -- JSON con los hashes de los códigos de respaldo
  ultimo_ingreso TEXT
);

CREATE TABLE IF NOT EXISTS sesiones (
  token TEXT PRIMARY KEY,
  usuario_id TEXT NOT NULL,
  expira INTEGER NOT NULL,
  creado TEXT,
  dispositivo TEXT,
  ip TEXT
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

-- Seguridad
CREATE TABLE IF NOT EXISTS intentos (clave TEXT NOT NULL, ts INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS intentos_clave ON intentos (clave, ts);
CREATE TABLE IF NOT EXISTS retos (token TEXT PRIMARY KEY, usuario_id TEXT NOT NULL, tipo TEXT NOT NULL, codigo TEXT, expira INTEGER NOT NULL, usos INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS actividad (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  fecha TEXT NOT NULL,
  usuario TEXT,
  accion TEXT NOT NULL,
  detalle TEXT,
  ip TEXT
);
