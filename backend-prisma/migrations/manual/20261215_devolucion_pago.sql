-- Adaptación al esquema activo: no modifica la relación visita.id_servicio.
CREATE TABLE IF NOT EXISTS public.devolucion_pago (
  id_devolucion serial PRIMARY KEY,
  id_pago integer NOT NULL REFERENCES public.pago(id_pago) ON DELETE RESTRICT,
  monto numeric(12,2) NOT NULL CHECK (monto > 0),
  motivo text NOT NULL CHECK (length(trim(motivo)) >= 5),
  creado_en timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_devolucion_pago_id_pago ON public.devolucion_pago(id_pago);
