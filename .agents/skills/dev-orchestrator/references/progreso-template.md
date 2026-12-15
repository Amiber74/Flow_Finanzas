# Formato y Archivado de `progreso.md`

## Estructura Obligatoria por Fase
Al concluir cada fase o iteración relevante, actualiza `progreso.md` con estos campos:

- **Estado Actual:** `Pendiente` | `En Progreso` | `En Revisión QA` | `Completado`
- **Breve Descripción:** Resumen conciso del alcance de la fase o iteración.
- **Decisión:** Decisiones arquitectónicas, de diseño UI/UX, librerías o reglas de negocio tomadas.
- **Variables de Entorno (.env) requeridas:** Nuevas variables agregadas o modificadas (manteniendo `.env.example` y `.env.docker.example` sincronizados en `backend/` y `frontend/`, documentando claves sensibles como `ENCRYPTION_KEY` sin incluir valores reales).
- **Features que se completaron:** Lista detallada de módulos, endpoints (NestJS) y componentes/vistas (Vue) finalizados.
- **Bugs que fueron encontrados por dev-tester:** Registro de fallos detectados durante las pruebas y su estado de resolución.
- **Próximos Pasos / Pendientes:** Tareas concretas listas para abordar en la siguiente sesión.

## Política de Archivado (Ahorro de Tokens)
- Para evitar que `progreso.md` crezca sin límite y consuma contexto innecesario, cuando existan **más de 3 fases completadas**, mueve el detalle completo de las fases cerradas más antiguas a `docs/archive/fases.md`.
- Deja en `progreso.md` únicamente:
  1. La sección `## Repositorio GitHub`.
  2. Un resumen de **1 línea por fase archivada** (con enlace a `docs/archive/fases.md`).
  3. El detalle completo de la **fase activa**, la última completada y los bugs abiertos.

## Cierre de Sesión (Handoff)
- Antes de despedirte tras cerrar una fase, deja `Próximos Pasos / Pendientes` accionables en `progreso.md` y sugiere al usuario usar `/compact` o abrir una nueva conversación al cambiar de fase.
