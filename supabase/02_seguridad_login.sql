-- =====================================================================
-- 02 · Seguridad: solo los usuarios autorizados pueden ver y tocar datos
--
-- EJECUTAR SOLO DESPUÉS DE:
--   1) Desplegar en Vercel la versión con pantalla de login.
--   2) Crear tu usuario en Supabase → Authentication → Users → "Add user"
--      (marca "Auto Confirm User").
--   3) Cambiar el email de la línea marcada con  <<< CAMBIA ESTO  más abajo.
--
-- Si algo va mal, supabase/99_deshacer_seguridad.sql lo deja como estaba.
-- =====================================================================
begin;

-- Clave foránea del vínculo cría → madre adulta (columna creada en 01).
-- Va aquí porque la versión antigua de la app fallaría con ella.
update public.madres m set cria_origen_id = null
where cria_origen_id is not null and not exists (select 1 from public.crias c where c.id = m.cria_origen_id);
alter table public.madres drop constraint if exists madres_cria_origen_fk;
alter table public.madres
  add constraint madres_cria_origen_fk foreign key (cria_origen_id) references public.crias (id) on delete set null;

-- El diario de movimientos solo admitía Parto, Baja, Enfermedad, Vacunación y Venta:
-- rechazaba (sin avisar) los pases a recría, los regalos y las vueltas a finca.
alter type public.tipo_evento add value if not exists 'Recria';
alter type public.tipo_evento add value if not exists 'Regalo';
alter type public.tipo_evento add value if not exists 'Finca';

-- Lista de usuarios con acceso al rebaño
create table if not exists public.miembros (
  user_id   uuid primary key references auth.users (id) on delete cascade,
  nombre    text,
  creado_en timestamptz not null default now()
);
alter table public.miembros enable row level security;
drop policy if exists ver_mi_fila on public.miembros;
create policy ver_mi_fila on public.miembros
  for select to authenticated using (user_id = (select auth.uid()));
revoke all on table public.miembros from anon;

-- ¿El usuario que hace la consulta está en la lista?
create or replace function public.es_miembro()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.miembros where user_id = (select auth.uid()));
$$;
revoke all on function public.es_miembro() from public, anon;
grant execute on function public.es_miembro() to authenticated;

-- Activar RLS en todas las tablas del rebaño, borrar las políticas antiguas
-- (podían dejar entrar a cualquiera) y permitir solo a los miembros.
do $$
declare
  t text;
  p record;
begin
  foreach t in array array['madres', 'crias', 'incidencias', 'partos_incidencias', 'machos'] loop
    if to_regclass('public.' || t) is null then
      continue;
    end if;
    for p in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
      execute format('drop policy %I on public.%I', p.policyname, t);
    end loop;
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    execute format(
      'create policy acceso_miembros on public.%I for all to authenticated
         using ((select public.es_miembro())) with check ((select public.es_miembro()))', t);
  end loop;
end $$;

grant usage, select on all sequences in schema public to authenticated;

-- Darte acceso a ti                                                  <<< CAMBIA ESTO
insert into public.miembros (user_id, nombre)
select id, 'Administrador' from auth.users where email = 'CAMBIA-ESTE-EMAIL@ejemplo.com'
on conflict (user_id) do nothing;

-- Seguro: si no hay ningún miembro, se deshace todo para no dejarte fuera.
do $$
begin
  if not exists (select 1 from public.miembros) then
    raise exception 'No se ha añadido ningún miembro: revisa el email de la línea "CAMBIA ESTO" (el usuario debe existir en Authentication → Users).';
  end if;
end $$;

commit;

-- Comprobación: salen TODAS las tablas del proyecto y todas deben tener rls_activado = true.
-- Si aparece alguna en false que no sea de las de arriba, sigue abierta a cualquiera.
select c.relname as tabla, c.relrowsecurity as rls_activado
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind in ('r', 'p')
order by 2, 1;

-- Para dar acceso a otra persona más adelante (créala antes en Authentication → Users):
-- insert into public.miembros (user_id, nombre)
-- select id, 'Nombre' from auth.users where email = 'su-email@ejemplo.com';
