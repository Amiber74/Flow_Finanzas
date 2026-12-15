# Checklist de QA, Funcionalidad y Ciberseguridad

Matriz ejecutable de validación para `dev-tester`:

> **Atajo raíz:** ejecutá `npm run check` (`npm.cmd run check` en Windows PowerShell) desde la raíz del proyecto para correr en un solo paso la auditoría pre-push (`check-push-safety.mjs`), los builds de backend/frontend y los tests Jest.

## 1. Contrato de API y Swagger (`/api/docs` y `/api/docs-json`)
- Confirma que todos los endpoints nuevos o modificados estén documentados en Swagger con sus DTOs, tipos, ejemplos y códigos HTTP.
- Valida que el contrato coincida con la spec en `docs/specs/` (o diseño de `dev-planner`) y no exponga campos internos ni sensibles.

## 2. Reglas de Negocio, Specs y `CONTEXT.md`
- Contrasta cada criterio `Given / When / Then` de `docs/specs/` y restricción de `reglas_negocio.md` mediante pruebas unitarias (`npm test`) e integración/e2e con `supertest`:
  - **Happy path** completo.
  - **Casos borde:** límites numéricos, duplicados, transiciones de estado inválidas (`409`), concurrencia en escritura `.json`, baja lógica e integridad referencial.
- **Validación contra `CONTEXT.md`:**
  - Verifica que los flujos y dolores clave del cliente funcionen de punta a punta (ej. cálculos de precios/señas en servidor, horarios/cupos, formato exacto de mensajes ej. WhatsApp).
  - Confirma que no queden textos genéricos del template (`Template App`, `Base Template`) en vistas o títulos.

## 3. Frontend, Navegador y Accesibilidad
- Verifica compilación sin errores (`npm run build` → `vue-tsc -b && vite build`; usar `npm.cmd` en Windows PowerShell).
- **Inspección visual y funcional en navegador** (subagente `browser` o Chrome DevTools MCP + skill `a11y-debugging`):
  - Revisa la UI renderizada en **desktop (`1440x900`)** y **móvil (`390x844`)**.
  - Comprueba alineación, jerarquía tipográfica, contraste WCAG AA, ausencia de desbordamiento horizontal, estados de interfaz (loading, empty, error, success) y fidelidad a `DESIGN.md`.
  - Verifica **consola sin errores** (JS/Vue) y **red sin fallos `4xx`/`5xx` inesperados**.

## 4. Auditoría de Ciberseguridad y Cifrado de Datos Sensibles
- **En reposo:** inspecciona `backend/data/*.json` (o DB activa) tras crear o editar entidades con PII y confirma formatos `enc:v1:...` (IV distinto por registro) y `scrypt:v1:...` para credenciales (cero texto plano).
- **Integridad y fail-closed:** comprueba que alterar un dato cifrado o operar sin `ENCRYPTION_KEY` válida falle controladamente sin degradar jamás a texto plano.
- **No exposición y chequeo estático rápido:** confirma que no haya secretos en variables `VITE_*`, ni PII en `localStorage`/`sessionStorage`/URL/logs, ni stack traces o rutas internas en respuestas de error; verifica que las respuestas devuelvan datos enmascarados cuando corresponda.
- **Inyección de propiedades (Mass Assignment) y datos malformados:** intenta enviar campos no permitidos, tipos inválidos, strings vacíos, números negativos o payloads vacíos y confirma rechazo `400 Bad Request` por `ValidationPipe`.
