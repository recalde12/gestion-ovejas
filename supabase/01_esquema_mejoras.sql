-- =====================================================================
-- 01 · Mejoras de esquema (se puede ejecutar YA: no rompe la versión actual)
-- Supabase → SQL Editor → pegar y "Run". Se puede repetir sin problema.
-- =====================================================================
begin;

-- 1. Vínculo directo entre la ficha de madre adulta y la cría de la que procede.
--    Antes se adivinaba por "misma madre + misma fecha", y con gemelas fallaba.
--    OJO: aquí se crea sin clave foránea a propósito. Con dos relaciones entre
--    madres y crias, la versión antigua de la app no sabría cuál usar y fallaría
--    "Gestionar cría". La clave foránea se añade en 02, con la versión nueva ya publicada.
alter table public.madres
  add column if not exists cria_origen_id integer;

create unique index if not exists madres_cria_origen_uidx
  on public.madres (cria_origen_id) where cria_origen_id is not null;

-- 2. Rellenar el vínculo de las recrías que ya existen.
--    Se emparejan por madre biológica + fecha de nacimiento; si hay gemelas,
--    por orden de alta (la primera cría con la primera ficha, etc.).
with c as (
  select c.id,
         m.numero_crotal_adulto as crotal_madre_bio,
         c.fecha_nacimiento,
         row_number() over (partition by m.numero_crotal_adulto, c.fecha_nacimiento order by c.id) as n
  from public.crias c
  join public.madres m on m.id = c.id_madre_vinculada
  where c.destino = 'Recria'
    and not exists (select 1 from public.madres x where x.cria_origen_id = c.id)
),
a as (
  select id, madre_id, fecha_nacimiento,
         row_number() over (partition by madre_id, fecha_nacimiento order by id) as n
  from public.madres
  where madre_id is not null and cria_origen_id is null
)
update public.madres m
set cria_origen_id = c.id
from a
join c on c.crotal_madre_bio = a.madre_id and c.fecha_nacimiento = a.fecha_nacimiento and c.n = a.n
where m.id = a.id and m.cria_origen_id is null;

-- 3. Índices para que las consultas por madre vayan rápidas.
create index if not exists crias_id_madre_idx on public.crias (id_madre_vinculada);
create index if not exists crias_destino_idx on public.crias (destino);
create index if not exists crias_fecha_nac_idx on public.crias (fecha_nacimiento);
create index if not exists incidencias_id_madre_idx on public.incidencias (id_madre_vinculada);
create index if not exists madres_madre_id_idx on public.madres (madre_id);

commit;

-- Comprobación: cuántas recrías han quedado enlazadas
select count(*) filter (where cria_origen_id is not null) as recrias_enlazadas,
       count(*) filter (where madre_id is not null and cria_origen_id is null) as hijas_sin_enlace
from public.madres;
