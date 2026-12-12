<div align="center">

<img src="public/brand/orbix-logo-primary.svg" alt="Orbix by Casiopea" height="64" />

### Gobierno corporativo vivo para grupos empresariales mexicanos

**[▶ Abrir la demo](https://orbix-prototipo.vercel.app)** · sin registro · datos 100 % sintéticos

<img src="docs/img/ficha-viva.png" alt="Ficha viva de una sociedad en Orbix, con el recorrido guiado abierto" width="900" />

</div>

---

## El problema

En un grupo empresarial, la verdad corporativa de cada sociedad está regada en escrituras, pólizas, actas, libros y hojas de Excel. Nadie puede contestar rápido preguntas básicas:

- ¿Quién es dueño de qué, directa e indirectamente?
- ¿Quién puede firmar hoy, con qué facultades y hasta cuándo?
- ¿Cuándo vence el consejo o el comisario? ¿Qué asambleas faltan?
- ¿Quién es el beneficiario controlador?

Juntar esa información para una auditoría, un crédito o un trámite toma días, y los errores (un poder vencido, un aumento de capital sin inscribir, porcentajes que no cuadran) pasan inadvertidos.

## La solución

Orbix convierte los documentos corporativos en una **ficha viva** por sociedad y en un **Corporate Chart** del grupo, siempre al día.

| | |
|---|---|
| 🗂️ **Ficha viva** | Cada sociedad en una página: qué está en orden, qué hay que atender y el siguiente paso. El semáforo sale de los datos y su evidencia. |
| 🕸️ **Corporate Chart** | Cadena de propiedad con porcentajes directos e indirectos, detección de ciclos y beneficiario controlador explicado paso a paso. |
| 📄 **Lector IA con citas** | Sube un PDF o una foto de una escritura o póliza. La IA propone cada dato **con su cita literal**; si no hay cita, se descarta. Una persona aprueba antes de guardar. |
| ✍️ **Poderes** | Quién puede firmar y hasta cuándo: vigente, por vencer, vencido o revocado. |
| 📊 **Exportar a Excel** | El Corporate Chart completo en un clic, con fórmulas neutralizadas. |
| 🧾 **Bitácora** | Cada cambio queda registrado con fecha y autor. |

## Pruébalo en 60 segundos

1. Abre **https://orbix-prototipo.vercel.app** — un **recorrido guiado** de 5 pasos te lleva por lo esencial.
2. En **Corporate Chart**, haz clic en una sociedad para abrir su ficha.
3. En **Lector IA**, usa la **póliza sintética de ejemplo** y mira cómo cada dato llega con su cita.
4. Pulsa **⌘K** (o **Ctrl K**) para saltar a cualquier sociedad o sección.
5. **Exportar Excel**, arriba a la derecha.

## Cómo está hecho

```
Documento (PDF / foto)
   │  pdf.js · OCR en el navegador (Tesseract) · Docling opcional
   ▼
Texto ──► IA elegida por el usuario (Claude, ChatGPT, Gemini, Mistral, Ollama…)
   │        └─ cada valor debe traer su cita literal, o se descarta
   ▼
Aprobación humana ──► Ficha viva · Corporate Chart · Poderes · Bitácora
   ▼
Supabase (Postgres + RLS por organización) · Exportación a Excel
```

- **Frontend:** React 19 + TypeScript + Vite, organigrama con React Flow + ELK. Publicado en Vercel.
- **Datos:** la demo pública usa datos sintéticos incluidos en la app (no toca ninguna base de datos). El piloto usa Supabase con Row Level Security por despacho y acceso solo por invitación: sin sesión y membresía no se lee ni escribe nada.
- **IA:** el usuario conecta el proveedor que quiera; la clave vive solo en su navegador. Claude vía el SDK oficial de Anthropic.
- **Documentos:** pdf.js y OCR local (nada sale del navegador si no se activa la IA); conector opcional a Docling para escaneos difíciles.

## Principios

- **La IA propone, las personas aprueban.** Ningún dato entra sin cita y sin revisión.
- **Sin datos inventados.** Lo que no tiene evidencia se marca como pendiente, no como cumplido.
- **Privacidad primero.** Esta demo usa solo datos sintéticos. Las reglas normativas quedan inactivas hasta su validación jurídica.

## Correrlo localmente

```bash
npm install
npm run dev      # http://localhost:5180
npm test         # pruebas con Vitest
```

Esquema de base de datos en [`supabase/migrations`](supabase/migrations) y guía en [`docs/SUPABASE-MANUAL.md`](docs/SUPABASE-MANUAL.md). Notas técnicas del prototipo en [`docs/NOTAS-TECNICAS.md`](docs/NOTAS-TECNICAS.md).

---

<div align="center"><sub>Orbix by Casiopea · prototipo piloto · datos sintéticos</sub></div>
