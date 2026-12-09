# Ganadería Control

Gestión del rebaño de ovejas: madres, partos, crías, sanidad, ventas y ranking de rentabilidad.
Next.js 16 + Tailwind 4, datos en Supabase, desplegada en Vercel. Pensada para usarse desde el móvil
(se puede instalar con «Añadir a pantalla de inicio»).

## Puesta en marcha de la versión con login (hacer en este orden)

1. **Backup** (hecho). El último, con datos y estructura, está en `Desktop/GestionOvejas/backups/2026-12-09_antes-script-01`.
   Para hacer otro: `node scripts/backup.mjs` (se guarda en `../backups/<fecha>`).
2. **Esquema** (aplicado el 9/12/2026). `supabase/01_esquema_mejoras.sql`.
   No rompe la versión que está ahora en Vercel.
3. **Usuario.** Supabase → Authentication → Users → *Add user* (email + contraseña, marca *Auto Confirm User*).
   Y en Authentication → Sign In / Providers desactiva *Allow new users to sign up*.
4. **Desplegar.** Juntar esta rama con `main` y que Vercel publique. Desde ese momento la app pide login.
5. **Seguridad.** Edita el email en `supabase/02_seguridad_login.sql` (línea «CAMBIA ESTO») y ejecútalo.
   A partir de aquí la clave pública ya no deja leer ni tocar nada sin sesión.
   Si algo va mal: `supabase/99_deshacer_seguridad.sql` lo deja como estaba.
   Desde entonces el script de backup necesita `SUPABASE_SERVICE_ROLE_KEY` en `.env.local`
   (Supabase → Settings → API). Esa clave se salta la seguridad: no la pongas nunca en Vercel ni en git.
6. **Opcional.** `supabase/03_limpieza_datos.sql` corrige crotales con «É», tipos de incidencia y razas
   (tiene una vista previa al principio).

Para dar acceso a otra persona: créala en Authentication → Users y añádela a la tabla `miembros`
(la consulta está al final de `02_seguridad_login.sql`).

## Desarrollo local

```bash
npm install
npm run dev
```

`.env.local` necesita `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
Para probar pantallas sin iniciar sesión (solo en `npm run dev` y solo antes de activar la seguridad),
crea `.env.development.local` con `DEV_SIN_LOGIN=1`.

## Estructura

- `app/` pantallas: inicio, madres, crías, partos, incidencias (sanidad), ventas, rendimiento, revisar datos, login.
- `components/` interfaz común (`ui.tsx`, barra de navegación, buscador de madres, avisos, hojas).
- `lib/` lógica: carga paginada sin el límite de 1000 filas (`datos.ts`), fechas, crotales, estadísticas, detección de errores.
- `proxy.ts` protege todas las rutas (en Next 16 sustituye a `middleware.ts`).
- `supabase/` scripts SQL. `scripts/backup.mjs` copia de seguridad a JSON.
