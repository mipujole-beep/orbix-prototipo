# Orbix by Casiopea — prototipo piloto (concurso)
Prototipo local con **datos sintéticos**. No es producción. Reglas normativas inactivas hasta validación jurídica (D02).

Arrancar: `npm run dev` → http://127.0.0.1:5180 · Pruebas: `npx vitest run` (8 pruebas)

Incluye (v2, rediseño estilo Casiopea): ficha viva por sociedad (salud corporativa, matriz de cumplimiento, información general con duración/domicilios/objeto vs SAT/sucursales/cláusula de extranjeros/fedatario, integración del capital, órganos de administración y vigilancia con renovación, directivos y apoderados, beneficiario controlador registrado vs candidatos por cadena), matriz del grupo, lector IA de poderes y constituciones (detecta notario/escritura vs corredor/póliza y alerta incompetencias), sección Aprende (notario vs corredor, glosario, quiz). Antes: sociedades (capital conciliado, cadenas indirectas con detección de ciclos), Corporate Chart (React Flow + ELK),
Relación Poderes (vigente/por vencer/vencido/revocado), **piloto IA de escritura de poder** (motor determinista con citas por línea;
IA local Ollama opcional con verificación de cita; proveedor externo bloqueado hasta D04; aprobación humana obligatoria; texto del documento
tratado como dato), exportación Excel (5 hojas + metadatos, fórmulas neutralizadas, sin inmuebles), ES/EN y bitácora.

Pendiente para después (decisión PO): ADR Vite vs Next.js (SPEC §9), backend/BD con aislamiento por tenant y autenticación, D02 legal,
D04 privacidad, D05 sistema de diseño formal, revisión independiente, OCR/PDF, ancho de tablas en pantallas angostas.

## Pendiente antes del piloto en Vercel + Supabase (orden sugerido)
1. Decidir ADR de arquitectura: seguir en Vite (SPA) + Supabase, o migrar a Next.js (SPEC §9). Recomendado: Vite + Supabase para el piloto.
2. Proyecto Supabase de pruebas (región, plan, costo aprobados por PO) y esquema SQL con migraciones: tenants, sociedades, titularidades, poderes, órganos, asambleas, obligaciones, documentos, bitácora.
3. Autenticación (Supabase Auth) y roles; políticas RLS por tenant y por sociedad; prueba de dos tenants que no se ven entre sí.
4. Reemplazar localStorage por la base de datos (lectura/escritura, aprobaciones con usuario real en bitácora; bitácora no borrable).
5. Almacenamiento de documentos (Supabase Storage privado, por tenant) y lectura de PDF (texto; OCR después).
6. IA: decidir local (Ollama no sirve en Vercel) vs proveedor externo con contrato (sin entrenamiento, retención, región) — revisión de privacidad D04; clave solo en servidor (Edge Function), nunca en el navegador.
7. Importador Excel real con vista previa (sin ejecutar fórmulas), solo cuando 2–4 estén listos.
8. Variables de entorno y secretos en Vercel/Supabase; nada en el repo. Repositorio Git (hoy no hay) + gitleaks.
9. Validación jurídica (D02) del contenido legal y de las reglas de la matriz; hasta entonces quedan como "indicativas".
10. Pruebas mínimas SPEC §10 (aislamiento, revocación, idempotencia, fórmulas maliciosas, bilingüe) y revisión independiente de seguridad.
11. Aviso de privacidad, términos del piloto y consentimiento de los usuarios piloto; datos reales solo con aprobación expresa.
12. Fuentes de marca autoalojadas (OFL) y verificación con el sitio de Casiopea.

## Dependencias añadidas
- pdfjs-dist 6.5.438 (Apache-2.0), aprobada por la PO el 2026-12-11, para leer PDF en el Lector IA. Se carga solo al subir un PDF.
- tesseract.js 7.0.0 (Apache-2.0) y @tesseract.js-data/spa 1.0.0 (MIT), aprobadas por la PO el 2026-12-11, para OCR local de escaneos y fotos. Sus archivos se copian a public/ocr antes de dev/build; no se usa ningún CDN.

## Ajustes e IA (V8)
- **Ajustes**: plazos de aviso, umbral indicativo de BC, OCR (calidad, páginas, auto-rotación, forzar OCR), proveedor de IA y su clave, catálogo de tipos sociales, personas, respaldo/restauración/borrado.
- **IA conectable**: Claude (SDK oficial de Anthropic, modelo por defecto `claude-opus-5-5`), ChatGPT, Gemini, Mistral, OpenRouter, cualquier API compatible con OpenAI y Ollama local. La clave la pone el usuario y vive solo en su navegador. Cada valor propuesto debe traer una cita literal del documento o se descarta.
- La CSP (`vercel.json`) permite `connect-src https:` para admitir proveedores personalizados.
- Pendiente: revisión de privacidad D04 antes de usar proveedores externos con documentos reales.

## Docling y Supabase (V9)
- **Docling** (MIT, `../casiopea-orbix-studio/references/docling-main`) se conecta como servicio externo vía `docling-serve` (`POST /v1/convert/file`, Markdown). Se activa en Ajustes; si no responde, la app usa pdf.js + OCR del navegador. Instalado el 2026-12-11 en `~/docling-env` (docling-serve 1.41.0, MIT); se abre con `~/docling-env/bin/docling-serve run --host 127.0.0.1`. Probado con la póliza sintética: 15/15 campos con cita desde la app local.
- **Supabase**: esquema y RLS en `supabase/migrations/0001_orbix_schema.sql`; exportación SQL desde Ajustes; guía en `docs/SUPABASE-MANUAL.md`. La app todavía no usa Supabase (requiere aprobar `@supabase/supabase-js`).
