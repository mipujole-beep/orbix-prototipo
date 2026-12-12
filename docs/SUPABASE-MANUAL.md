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
   where t.id = 'ID-DEL-DESPACHO' and u.email = 'SU-CORREO-AQUÍ';
   -- ¡Nunca omitir el filtro por t.id! Sin él la persona queda admin de TODOS los despachos (hallazgo D04 A-01).
   ```
   Roles: `admin`, `editor` (puede cambiar datos) o `lector` (solo consulta).

## Paso 4. Subir los datos
> ⚠ Solo datos sintéticos. Hallazgo D04 C-01: este SQL usa llaves globales y puede escribir sobre filas de otro despacho (incluida la demo pública). No usar con datos reales hasta la migración 0003.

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

## Acceso (login) por invitación — v11 (2026-12-11, solo local, sin desplegar)

La app ya tiene inicio de sesión con Supabase Auth: contraseña, enlace al correo, recuperar contraseña y crear contraseña al aceptar una invitación. **No hay registro público.** Sin sesión se ve la demo pública, igual que antes.

### Configuración en el panel de Supabase (una sola vez, la hace la administradora)
1. **Authentication → Sign In / Providers → Email**: dejar Email activo y **desactivar "Allow new users to sign up"**. Así solo entran las personas invitadas.
2. **Authentication → URL Configuration**:
   - Site URL: `https://orbix-prototipo.vercel.app`
   - Redirect URLs: `https://orbix-prototipo.vercel.app` y `http://localhost:5180`
3. Correo: el servidor de correo incluido en Supabase tiene un límite muy bajo (unos pocos correos por hora). Para el piloto real conviene configurar un SMTP propio (Authentication → Emails → SMTP).

### Invitar a una persona y darle acceso a un despacho
1. **Authentication → Users → Invite user**, con su correo. Le llega un enlace; al abrirlo, Orbix le pide crear su contraseña.
2. En **SQL Editor** (cambia el correo y el nombre del despacho):
```sql
-- crea el despacho (una vez)
insert into public.tenants (name) values ('Despacho de prueba') returning id;
-- da acceso: rol 'admin', 'editor' o 'lector'
insert into public.memberships (tenant_id, user_id, role)
select t.id, u.id, 'admin' from public.tenants t, auth.users u
where t.id = 'ID-QUE-DEVOLVIÓ-EL-INSERT' and u.email = 'persona@ejemplo.com';  -- filtrar siempre por t.id
```
Sin una fila en `memberships`, la persona entra pero no ve ningún dato (RLS).

### Qué hace la app con la sesión
- Al entrar, lee sus despachos (`memberships`) y carga los datos del despacho desde la nube.
- Con un despacho activo, los datos **no se guardan en el navegador** (para no dejar información de clientes en el equipo).
- **Pendiente (siguiente paso):** guardar los cambios en la nube. Requiere antes la migración 0003: hoy las tablas usan `id` como llave única global y dos despachos con la misma clave (p. ej. `E1`) chocarían; la llave debe ser `(tenant_id, id)`.
- Datos reales: no antes de cerrar D04 (privacidad) y la checklist del piloto.

## Estado actual (2026-12-11, v12) — demo fuera de Supabase
- Decisión PO: la demo pública ya **no** usa Supabase; sus datos sintéticos vienen dentro de la app. `orbix-piloto` es ahora el proyecto **privado** del piloto.
- Corridas en `orbix-piloto`: `0003_tenant_keys.sql` (llave `(tenant_id, id)`, bitácora firmada por quien inserta, membresías solo desde panel) y `0004_remove_public_demo.sql` (borra la organización demo, quita la lectura anónima y la columna `is_public_demo`). `0002` queda solo como historia; no volver a correrla.
- Verificado: las 7 tablas tienen llave `(tenant_id, id)`; 0 organizaciones; anónimo recibe `42501 permission denied` al leer o escribir cualquier tabla.
- Auth: registro público **desactivado** (`disable_signup: true`), confirmación de correo activa, Site URL `https://orbix-prototipo.vercel.app`, redirecciones a esa URL y a `http://localhost:5180`.
- Pendiente: invitar a la primera persona y crear su despacho (sección "Invitar a una persona"); SMTP propio para el piloto.
