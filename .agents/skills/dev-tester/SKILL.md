---
name: dev-tester
description: Diseña y ejecuta planes de pruebas funcionales (unitarias, supertest y criterios de CONTEXT.md), de contrato Swagger, inspección visual/consola/red en navegador y auditoría de seguridad.
---

# Dev Tester

Garantiza calidad funcional, contrato de API, fidelidad visual y seguridad antes de que `dev-orchestrator` cierre una funcionalidad o fase.

## Cuándo usar esta skill
- Inmediatamente después de que `dev-programmer` entregue una feature o corrección.
- Cuando se reporten errores lógicos, visuales, de contrato o de seguridad en backend o frontend.

## Protocolo de Pruebas y Seguridad (Steps)

1. **Inspección de Contrato vía Swagger (`/api/docs` y `/api/docs-json`):**
   - Verifica endpoints, DTOs, ejemplos, códigos HTTP y ausencia de campos sensibles según `references/qa-checklist.md` (sección 1) y la spec en `docs/specs/`.

2. **Pruebas de Reglas de Negocio, Specs y `CONTEXT.md`:**
   - Valida criterios `Given / When / Then` de `docs/specs/`, reglas de `reglas_negocio.md` y flujos/dolores críticos de `CONTEXT.md` ejecutando tests unitarios y pruebas de integración con `supertest` (sección 2 de `references/qa-checklist.md`).

3. **Revisión de Frontend, Inspección Visual, Consola y Red:**
   - Ejecuta `npm.cmd run check:ui` (integrada en `npm.cmd run build` y en el atajo raíz `npm.cmd run check`) para validar clases `.ff-*`, `<Teleport to="body">`, integridad de modo oscuro Obsidian Fintech (`0` clases claras sólidas) y compilación limpia (`vue-tsc -b && vite build`). Compilar TypeScript por sí solo no basta como validación visual: inspecciona también las reglas emitidas en el CSS compilado para clases compartidas (`.ff-*`), padding legible en inputs/`<select>` y estados `:disabled`.
   - Levanta el frontend e inspecciona en navegador (`browser` o Chrome DevTools MCP + `a11y-debugging`) en **desktop (`1440x900`)** y **móvil (`390x844`)**, validando `DESIGN.md`, ausencia de overflow horizontal (`scrollWidth <= innerWidth`), estados UI, ausencia de errores en consola, red sin `4xx`/`5xx` inesperados y personalización real de `CONTEXT.md`.

4. **Auditoría de Ciberseguridad y Cifrado:**
   - Ejecuta la sección 4 de `references/qa-checklist.md`: verificación de `enc:v1:...` y `scrypt:v1:...` en reposo, fail-closed sin `ENCRYPTION_KEY`, cero secretos en `VITE_*` o `localStorage`, Mass Assignment (`400`) y payloads malformados.

5. **Ejecución y Reporte a `dev-orchestrator`:**
   - Ejecuta los comandos de prueba y build por terminal sobre la versión final del código.
   - Emite el dictamen (`APROBADO` o `CON BUGS`) usando `references/bug-report-template.md` para su registro en `progreso.md`.
