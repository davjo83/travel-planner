-- Migración 002 (28-11-2026): seguridad tipo OMNI sobre una base creada con el esquema v1.
ALTER TABLE usuarios ADD COLUMN email TEXT;
ALTER TABLE usuarios ADD COLUMN debe_cambiar_pass INTEGER NOT NULL DEFAULT 0;
ALTER TABLE usuarios ADD COLUMN totp_secret TEXT;
ALTER TABLE usuarios ADD COLUMN totp_pendiente TEXT;
ALTER TABLE usuarios ADD COLUMN totp_activo INTEGER NOT NULL DEFAULT 0;
ALTER TABLE usuarios ADD COLUMN totp_respaldo TEXT;
ALTER TABLE usuarios ADD COLUMN ultimo_ingreso TEXT;
ALTER TABLE sesiones ADD COLUMN creado TEXT;
ALTER TABLE sesiones ADD COLUMN dispositivo TEXT;
ALTER TABLE sesiones ADD COLUMN ip TEXT;
CREATE TABLE IF NOT EXISTS intentos (clave TEXT NOT NULL, ts INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS intentos_clave ON intentos (clave, ts);
CREATE TABLE IF NOT EXISTS retos (token TEXT PRIMARY KEY, usuario_id TEXT NOT NULL, tipo TEXT NOT NULL, codigo TEXT, expira INTEGER NOT NULL, usos INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS actividad (id INTEGER PRIMARY KEY AUTOINCREMENT, fecha TEXT NOT NULL, usuario TEXT, accion TEXT NOT NULL, detalle TEXT, ip TEXT);
