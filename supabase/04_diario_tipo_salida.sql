-- 04 · Tipo de movimiento "Salida" para el diario (aplicado el 23/12/2026).
-- La cría ya no está en la finca y no se sabe qué fue de ella (pantalla Dar salida).
alter type public.tipo_evento add value if not exists 'Salida';
