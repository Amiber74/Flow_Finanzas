# Checklist de Arranque de Proyecto (Kickoff)

Ejecuta estos pasos al iniciar un proyecto nuevo copiado desde `Template/`:

1. **Control de puertos y `.env`:**
   - Verifica si existe `.env` en la raíz del proyecto y si el proyecto figura registrado en `../ports.json`.
   - Si falta alguno, ejecuta `node scripts/assign-ports.mjs` antes de comenzar la Fase 1 para reservar puertos libres y generar `ENCRYPTION_KEY`.

2. **Lectura y derivación desde `CONTEXT.md`:**
   - Lee `CONTEXT.md` (si existe). **Nunca lo sobrescribas sin orden expresa del usuario.**
   - Si `CONTEXT.md` contiene datos reales y `reglas_negocio.md` todavía conserva `[Completar]`, deriva automáticamente `reglas_negocio.md`:
     - Traduce entidades, reglas operativas, horarios, cupos y flujos del negocio.
     - Convierte cualquier nota informal de prototipo/demo a arquitectura segura (ej. sustituye ideas de guardar PII en `localStorage` por backend + `CryptoService` con AES-256-GCM / Blind Index).
   - Pregunta al usuario **únicamente** lo que falte o sea ambiguo (ej. método de acceso a `/admin`, política de borrado lógico vs físico o excepciones de stock/precios).

3. **Descubrimiento alternativo (si no existe `CONTEXT.md`):**
   - Realiza un descubrimiento breve (5–6 preguntas clave: usuarios, entidades, flujos principales, tono visual, dispositivo prioritario y datos sensibles) para completar `reglas_negocio.md`.

4. **Planificación y diseño base:**
   - Activa `dev-planner` para generar el roadmap/specs iniciales en `docs/specs/`.
   - Activa `ui-ux-designer` usando el rubro, copy real y dispositivo prioritario de `CONTEXT.md` para buscar referencias (Mobbin MCP / Dribbble / `docs/design-references/`) y generar `DESIGN.md` + tokens `@theme` en `frontend/src/style.css`.

5. **Push inicial a GitHub:**
   - Tras validar el arranque base, activa `github-sync` para realizar el push inicial (solicitando obligatoriamente al usuario el link del repositorio antes del primer push).
