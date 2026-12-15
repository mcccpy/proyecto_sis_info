-- Aplicar después de 20261127_reprogramacion_visita.sql.
-- No elimina visitas ni altera pagos.
ALTER TABLE visita ADD COLUMN IF NOT EXISTS motivo_cancelacion VARCHAR(500);
ALTER TABLE visita ADD COLUMN IF NOT EXISTS fecha_cancelacion TIMESTAMPTZ;
ALTER TABLE visita ADD COLUMN IF NOT EXISTS id_cancelado_por INTEGER REFERENCES usuario(id_usuario);
ALTER TABLE reprogramacion_visita DROP CONSTRAINT IF EXISTS reprogramacion_estado_valido;
ALTER TABLE reprogramacion_visita ADD CONSTRAINT reprogramacion_estado_valido
  CHECK (estado IN ('pendiente', 'aprobada', 'rechazada', 'cancelada'));
