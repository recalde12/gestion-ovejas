-- =====================================================================
-- 99 · DESHACER la seguridad del script 02 (solo si algo va mal).
-- Vuelve a dejar las tablas abiertas con la clave pública, como antes, y quita
-- la clave foránea para que también funcione la versión antigua de la app.
-- =====================================================================
alter table public.madres drop constraint if exists madres_cria_origen_fk;

do $$
declare
  t text;
begin
  foreach t in array array['madres', 'crias', 'incidencias', 'partos_incidencias', 'machos'] loop
    if to_regclass('public.' || t) is null then
      continue;
    end if;
    execute format('drop policy if exists acceso_miembros on public.%I', t);
    execute format('alter table public.%I disable row level security', t);
    execute format('grant select, insert, update, delete on table public.%I to anon, authenticated', t);
  end loop;
end $$;
