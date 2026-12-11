# Subir Orbix a Supabase, a mano (cuando esté aprobado)

Supabase guarda la **base de datos, los documentos y los usuarios**. La app (las pantallas) sigue publicada en **Vercel**. Hoy la app guarda todo en el navegador; estos pasos dejan listo Supabase y suben los datos. El último paso, que la app lea y escriba en Supabase, es un cambio de código que hago yo cuando usted lo apruebe.

## Antes de empezar (aprobaciones)
- Plan y costo de Supabase aprobados (el plan gratuito sirve para un piloto con datos sintéticos).
- Región elegida (para México, la más cercana suele ser `us-east-1` o `us-west-1`).
- **Datos reales: solo después de la revisión de privacidad (D04), el aviso de privacidad y la validación jurídica (D02).** Mientras tanto, solo datos sintéticos.

## Paso 1. Crear el proyecto
1. Entre a supabase.com › **New project**.
2. Nombre: `orbix-piloto`. Elija la región y escriba una contraseña de base de datos fuerte; guárdela en su gestor de contraseñas, no en un documento.
3. Espere a que el proyecto termine de crearse (1–2 minutos).

## Paso 2. Crear las tablas y la seguridad
1. Menú izquierdo › **SQL Editor** › **New query**.
2. Abra el archivo `orbix-chart/supabase/migrations/0001_orbix_schema.sql`, copie todo su contenido y péguelo.
3. Pulse **Run**. Debe decir *Success*.

Esto crea las tablas (sociedades, personas, participaciones, poderes, asambleas, avisos, documentos), la bitácora que no se puede borrar, la carpeta privada `documentos` y las reglas de acceso: cada persona solo ve los datos de su organización.

## Paso 3. Usuarios
1. **Authentication › Sign In / Providers**: deje activo *Email*.
2. **Authentication › Users › Add user**: cree su usuario (y los del piloto).
3. Vincule cada usuario con la organización. Después del Paso 4, en el SQL Editor:
   ```sql
   insert into public.memberships (tenant_id, user_id, role)
   select t.id, u.id, 'admin'
   from public.tenants t, auth.users u
   where u.email = 'SU-CORREO-AQUÍ';
   ```
   Roles: `admin`, `editor` (puede cambiar datos) o `lector` (solo consulta).

## Paso 4. Subir los datos
1. En Orbix › **Ajustes** › *Sus datos*, escriba primero el nombre de su despacho en *General* y guarde.
2. Pulse **Descargar para Supabase (SQL)**. Se descarga `orbix-supabase-AAAA-MM-DD.sql`.
3. Ábralo y revise que solo contenga datos autorizados.
4. Supabase › **SQL Editor** › **New query** › pegue el contenido › **Run**.
5. Revise en **Table Editor** que aparezcan las sociedades, personas y poderes.

El archivo puede correrse de nuevo: actualiza los registros existentes en lugar de duplicarlos.

## Paso 5. Subir los documentos (escrituras y pólizas)
1. **Storage › documentos**.
2. Cree una carpeta con el número de su organización (lo ve en **Table Editor › tenants › id**).
3. Suba ahí los PDF. Ningún archivo es público: solo los miembros de la organización pueden verlos.

## Paso 6. Conectar la app (lo hago yo, con su aprobación)
1. En Supabase › **Project Settings › API** copie la *Project URL* y la clave **publishable / anon**. **Nunca** comparta ni pegue la clave *service_role* (o *secret*): da acceso total.
2. En Vercel › proyecto `orbix-prototipo` › **Settings › Environment Variables** agregue:
   - `VITE_SUPABASE_URL` = la Project URL
   - `VITE_SUPABASE_ANON_KEY` = la clave publishable
3. Necesito su aprobación para instalar `@supabase/supabase-js` (licencia MIT) y cambiar el código para:
   - inicio de sesión;
   - leer y escribir en las tablas en lugar del navegador;
   - registrar cada cambio en la bitácora con el usuario real;
   - guardar los documentos en Storage.
4. Las claves de IA pasarían a una función del servidor (Supabase Edge Function), de modo que ya no vivan en el navegador.
5. Agregar `https://<su-proyecto>.supabase.co` a la política de seguridad (`vercel.json`). Hoy ya lo permite la regla `https:`.

## Comprobación final
- Con dos usuarios de organizaciones distintas, cada uno debe ver solo lo suyo.
- Intente borrar una fila de `audit_log` desde la app: debe ser rechazado.
- Descargue un respaldo desde Supabase (**Database › Backups**) antes de cargar datos reales.

## Estado actual (2026-12-11)
Ya hecho: proyecto `orbix-piloto` creado, pasos 1–3 corridos (incluye `0002_public_demo.sql`) y demo sintética cargada. La app publicada lee esa demo sin cuenta.
