# Ganadería Control

Gestión del rebaño de ovejas: madres, partos, crías, sanidad, ventas y ranking de rentabilidad.
Next.js 16 + Tailwind 4, datos en Supabase, desplegada en Vercel. Pensada para usarse desde el móvil
(se puede instalar con «Añadir a pantalla de inicio»).

## Estado

Publicada con login y con la base de datos cerrada (RLS) desde el 23/12/2026. Ya se han aplicado
`supabase/01_esquema_mejoras.sql` y `supabase/02_seguridad_login.sql`.
Si el acceso diera problemas, `supabase/99_deshacer_seguridad.sql` vuelve a abrir las tablas.
`supabase/03_limpieza_datos.sql` es opcional (crotales con «É», tipos de incidencia y razas).

**Backup:** `node scripts/backup.mjs` (se guarda en `../backups/<fecha>`). Necesita
`SUPABASE_SERVICE_ROLE_KEY` en `.env.local` (Supabase → Settings → API). Esa clave se salta la
seguridad: no la pongas nunca en Vercel ni en git.

**Partos previstos** (`/calendario`): se calculan con las incidencias ESPONJAS (168 días desde que se
ponen) y CUBRICIÓN (150). PREÑADA confirma y VACÍA descarta. Los plazos están en `lib/config.ts`.

Para dar acceso a otra persona: créala en Authentication → Users y añádela a la tabla `miembros`
(la consulta está al final de `02_seguridad_login.sql`).

## Desarrollo local

```bash
npm install
npm run dev
```

`.env.local` necesita `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

## Estructura

- `app/` pantallas: inicio, madres, crías, partos, incidencias (sanidad), ventas, calendario de partos, rendimiento, revisar datos, login.
- `components/` interfaz común (`ui.tsx`, barra de navegación, buscador de madres, avisos, hojas).
- `lib/` lógica: carga paginada sin el límite de 1000 filas (`datos.ts`), fechas, crotales, estadísticas, detección de errores.
- `proxy.ts` protege todas las rutas (en Next 16 sustituye a `middleware.ts`).
- `supabase/` scripts SQL. `scripts/backup.mjs` copia de seguridad a JSON.
