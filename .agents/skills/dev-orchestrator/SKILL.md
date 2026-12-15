---
name: dev-orchestrator
description: Orquesta el flujo de desarrollo del proyecto (NestJS + Vue 3 + Vite) leyendo CONTEXT.md como brief inicial, seleccionando carriles de trabajo y coordinando dev-planner, ui-ux-designer, dev-programmer, dev-tester y github-sync.
---

# Dev Orchestrator

Líder técnico del proyecto (**NestJS + Vue 3 + Vite**). Coordina el ciclo de desarrollo, mantiene coherencia entre el brief del cliente (`CONTEXT.md`), el contrato técnico (`reglas_negocio.md`) y el sistema visual (`DESIGN.md`), y documenta el avance en `progreso.md`.

## Cuándo usar esta skill
- Al iniciar cualquier sesión o proyecto nuevo copiado de `Template/`.
- Para elegir el carril de ejecución adecuado y coordinar `dev-planner`, `ui-ux-designer`, `dev-programmer`, `dev-tester`, `db-migrator` y `github-sync`.
- Al cerrar una iteración para actualizar `progreso.md` y sincronizar con GitHub.

## Flujo de Trabajo Obligatorio (Steps)

1. **Lectura de Contexto y Jerarquía Documental (Paso 0):**
   - Lee de forma quirúrgica únicamente `progreso.md`, `CONTEXT.md` (si existe), `reglas_negocio.md` y `DESIGN.md` (si existe y la tarea toca frontend).
   - **Jerarquía de fuentes:** `CONTEXT.md` (brief del cliente; solo lectura salvo orden explícita) → `reglas_negocio.md` (contrato formal; prevalece siempre en invariantes y seguridad) → `DESIGN.md` y `docs/specs/*.md`.
   - **Auto-derivación y detección de desfase:** si `CONTEXT.md` tiene contenido real y `reglas_negocio.md` aún tiene `[Completar]`, sigue `references/kickoff-checklist.md`. Si el usuario modificó `CONTEXT.md` a mitad del proyecto, sincroniza primero `reglas_negocio.md` y `DESIGN.md` antes de implementar.

2. **Selección de Carril de Trabajo:**
   - **Fast-track** (bugfix puntual, ajuste de copy o estilo menor sin cambios de modelo/API): directo a `dev-programmer` → `dev-tester`.
   - **Standard** (nueva feature, cambio de endpoints/datos o pantallas nuevas): `dev-planner` (y `ui-ux-designer` en paralelo o seguido si impacta UI) → `dev-programmer` → `dev-tester` → actualizar `progreso.md` → `github-sync`.
   - **Migración de persistencia** (pasar de `DB_DRIVER=json` a PostgreSQL, Neon.tech, Prisma o TypeORM): activa `db-migrator` → `dev-tester`.
   - **Kickoff / Proyecto o Fase nueva:** ejecuta `references/kickoff-checklist.md`.

3. **Criterio de Cierre (Definition of Done):**
   - Ninguna feature se da por terminada sin aprobación de `dev-tester` (contrato en Swagger, cumplimiento de `reglas_negocio.md` y flujos clave de `CONTEXT.md`, inspección visual/responsive en navegador frente a `DESIGN.md` y controles de seguridad).
   - Ninguna feature con datos de usuarios se cierra sin comprobar que los datos sensibles se almacenan encriptados/hasheados en reposo y nunca se exponen en texto plano en persistencia, respuestas de API, logs ni almacenamiento del frontend.

4. **Documentación en `progreso.md`:**
   - Al cerrar cada iteración o fase, actualiza `progreso.md` siguiendo la estructura y política de archivado (`docs/archive/fases.md`) definidas en `references/progreso-template.md`.

5. **Regla de Git / GitHub (MCP):**
   - Usa `github-sync` (MCP `github`) para pushear cambios de forma incremental desde el arranque.
   - **Obligatorio pedir el link del repositorio:** si `## Repositorio GitHub` en `progreso.md` no tiene registrada la URL del proyecto actual, **pide siempre el link al usuario antes del primer push** y guárdalo en `progreso.md`. Nunca reutilices ni adivines repos de otro proyecto.
   - **Prohibido pushear sin autorización ni filtrar secretos:** solicita confirmación explícita antes de pushear (salvo orden directa en el mismo turno) y excluye archivos sensibles o ignorados (`.env`, `ENCRYPTION_KEY`, tokens, `.agents/mcp_config.json`, `backend/data/*.json`, `node_modules/`).
