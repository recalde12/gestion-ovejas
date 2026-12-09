-- =====================================================================
-- 03 · Limpieza de datos (OPCIONAL). Hay backup previo en
--      Desktop/GestionOvejas/backups/2026-12-09_antes-de-mejoras
--
-- Ejecuta primero el bloque "VISTA PREVIA" para ver qué cambiaría.
-- =====================================================================

-- Corrige errores de teclado en crotales: "ÉS24..." → "ES24...", "24¹2" → "2412", "271º" → "271"
create or replace function pg_temp.limpiar_crotal(t text) returns text
language sql immutable as $$
  select upper(regexp_replace(translate(t, 'ÉéÈèÁáÍíÓóÚú¹²³', 'EEEEAAIIOOUU123'), '[^A-Za-z0-9]', '', 'g'))
$$;

-- ---------- VISTA PREVIA (no cambia nada) ----------
select 'madre' as que, id, numero_crotal_adulto as ahora, pg_temp.limpiar_crotal(numero_crotal_adulto) as quedaria,
       exists (select 1 from public.madres o
               where o.numero_crotal_adulto = pg_temp.limpiar_crotal(m.numero_crotal_adulto) and o.id <> m.id) as choca_con_otra
from public.madres m
where numero_crotal_adulto <> pg_temp.limpiar_crotal(numero_crotal_adulto)
union all
select 'cría', id, crotal_nacimiento, pg_temp.limpiar_crotal(crotal_nacimiento), false
from public.crias
where crotal_nacimiento <> pg_temp.limpiar_crotal(crotal_nacimiento)
order by 1, 3;

-- ---------- APLICAR ----------
begin;

-- 1) Madres: solo las que al corregirse no chocan con otra ficha.
--    Las que chocan son duplicados reales: revísalas en la app (Inicio → Revisar datos).
create temp table renombradas on commit drop as
select id, numero_crotal_adulto as antes, pg_temp.limpiar_crotal(numero_crotal_adulto) as despues
from public.madres m
where numero_crotal_adulto <> pg_temp.limpiar_crotal(numero_crotal_adulto)
  and not exists (select 1 from public.madres o
                  where o.numero_crotal_adulto = pg_temp.limpiar_crotal(m.numero_crotal_adulto) and o.id <> m.id);

update public.madres m set numero_crotal_adulto = r.despues from renombradas r where m.id = r.id;

-- 2) Referencias de texto a esas madres (madre biológica de las hijas, crotal_madre de crías e incidencias)
update public.madres m set madre_id = r.despues from renombradas r where m.madre_id = r.antes;
update public.crias c set crotal_madre = r.despues from renombradas r where c.crotal_madre = r.antes;
update public.incidencias i set crotal_madre = r.despues from renombradas r where i.crotal_madre = r.antes;

-- 3) Crotales de crías
update public.crias set crotal_nacimiento = pg_temp.limpiar_crotal(crotal_nacimiento)
where crotal_nacimiento <> pg_temp.limpiar_crotal(crotal_nacimiento);

-- 4) Tipos de incidencia en mayúsculas ("venta" y "VENTA" eran dos tipos distintos)
update public.incidencias set tipo_incidencia = upper(trim(tipo_incidencia))
where tipo_incidencia <> upper(trim(tipo_incidencia));

-- 5) Raza Assaf escrita de varias formas
update public.madres set raza = 'ASSAF'
where upper(trim(raza)) in ('ASSAFF', 'ASSAAFF', 'AASSAF', 'ASAF') ;

commit;

-- Duplicados que quedan para revisar a mano
select pg_temp.limpiar_crotal(numero_crotal_adulto) as crotal, array_agg(id order by id) as ids, array_agg(numero_crotal_adulto) as fichas
from public.madres
group by 1 having count(*) > 1;
