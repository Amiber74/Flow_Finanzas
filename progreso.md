# Progreso del Proyecto

> Este archivo es mantenido por `dev-orchestrator` al finalizar cada fase o iteración.

## Repositorio GitHub
- **URL del repositorio:** `https://github.com/Amiber74/Flow_Finanzas`
- **Owner / Repo:** `Amiber74/Flow_Finanzas`
- **Rama principal:** `main`
- **Último push:** `2026-12-05 — Sincronización de skills, documentación, DESIGN.md, tooling raíz y ajustes de configuración`

## Histórico de Fases Archivadas
> El detalle completo de las fases cerradas anteriores se archivó en [docs/archive/fases.md](docs/archive/fases.md) para mantener `progreso.md` liviano.

- **Fase 0 — Base del Template:** Estructura inicial NestJS + Vue 3, `CryptoService` (AES-256-GCM/`scrypt`/Blind Index), Docker parametrizado y asignación de puertos.
- **Fase 1 — Implementación Core de Finanzas Flow:** Sistema multi-moneda (`ARS`/`USD`) por ciclo de sueldo, motor de cuotas/proyección de tarjetas, gastos diarios ≤ 3 clics, cambio de divisa y cálculo maestro de Saldo Libre Real.
- **Fase 2 — Ahorro con Dolarización (`ARS ↔ USD`) y Categorías Personalizables:** Reglas/asignaciones de ahorro cross-currency sin inflar ingresos/gastos y ABM persistente de categorías (`CategoriesModule`).
- **Fase 3 — Rediseño Visual "Obsidian Fintech" y Pulido Mobile-First:** Tema oscuro de alto contraste, clases autocontenidas `.ff-*`, modales `<Teleport to="body">`, cards móviles para cuotas y script `check-ui.mjs`.
- **Fase 4 — Preparación Cloud (Neon PostgreSQL + Render + Cloudflare Pages):** Abstracción `ICollectionStorage` dual (`DB_DRIVER=json|postgres`, tabla `ff_collections` JSONB), `GET /health/db`, blueprint `render.yaml` y migración JSON→Postgres.
- **Fase 5 — Autenticación de Usuario, Cambio de Contraseña y Revocación de Sesiones:** `AuthGuard` global, JWT HS256 con `tokenVersion`, rate limiting `ip:username`, cambio de contraseña temporal y assets PWA.

## Fase 6 — Asesor Financiero Híbrido (Gemini API + Diagnóstico y Tips Personalizados)
- **Estado Actual:** Completado
- **Breve Descripción:** Asesor financiero personal capaz de evaluar la situación real actual del usuario (saldos libres ARS/USD, ahorros, obligaciones pendientes, proyección de tarjetas a 6 meses y categorías de gasto), responder consultas y escenarios concretos ("¿puedo comprar en N cuotas?") y generar tips accionables para mejorar la salud financiera.
- **Decisión:**
  - Arquitectura híbrida con `@google/genai` (Interactions API `ai.interactions.create`, modelo por defecto `gemini-4-hydrogen` configurable por `GEMINI_MODEL`, y `store: false`) más un **motor determinístico local** (`AdvisorInsightsService`) que calcula el puntaje de salud financiera (`0–100`), genera tips priorizados y responde consultas incluso sin `GEMINI_API_KEY` o ante fallos/cuota temporal de Gemini.
  - Almacenar el historial conversacional cifrado en reposo con AES-256-GCM en `advisor-messages.json` (`ff_collections` fila `advisor-messages` en Neon, tope de 60 mensajes por usuario) y excluir toda PII antes de enviar contexto a la IA (sin CBU/CVU/Alias, dígitos de tarjetas, IDs internos ni nombre de usuario).
  - Exponer vista dedicada `/asesor` (`AdvisorView.vue`) con renderizado estructurado libre de `v-html` y tarjeta de tip destacado en `DashboardView.vue`, manteniendo limpios los 5 slots de navegación inferior móvil.
- **Variables de Entorno (.env) requeridas:** Opcionales en `backend`: `GEMINI_API_KEY` (clave gratuita de Google AI Studio) y `GEMINI_MODEL` (`gemini-4-hydrogen` por defecto).
- **Features que se completaron:**
  - **Backend (`backend/src/advisor/`):** `AdvisorModule`, `JsonAdvisorMessageRepository` (`ICollectionStorage` + `CryptoService`), `AdvisorInsightsService` (diagnóstico 0–100, tips priorizados y simulador local de cuotas/ahorro/tarjetas), `GeminiAdvisorClient`, `AdvisorService` y `AdvisorController` (`GET /api/advisor/overview`, `POST /api/advisor/chat`, `DELETE /api/advisor/messages`), integrados en `AppModule`, `app.setup.ts`, `backend/.env.example`, `backend/render.yaml`, `advisor.service.spec.ts` y `finanzas-flow.e2e.spec.ts`.
  - **Frontend (`frontend/src/`):** tipos de asesor en `types/finance.ts`, `advisor.service.ts`, estado y sincronización en `finance.store.ts`, íconos `sparkles`/`send` en `AppIcon.vue`, ruta `/asesor`, accesos en `AppShell.vue`, tarjeta de tip destacado en `DashboardView.vue` y vista completa `AdvisorView.vue`.
- **Bugs que fueron encontrados por dev-tester:**
  - Se corrigieron dos propiedades de timestamp faltantes (`createdAt`/`updatedAt`) en el fixture unitario `advisor.service.spec.ts` durante las pruebas iniciales; todas las suites y builds posteriores pasaron sin fallos.
- **Próximos Pasos / Pendientes:**
  - Configurar `GEMINI_API_KEY` en Render (y opcionalmente en `backend/.env`) si se desea habilitar respuestas generativas con Gemini además del motor financiero local, y subir la Fase 6 a GitHub (`origin/main`) previa confirmación del usuario.

## Fase 7 — Sincronización de Skills, Documentación y Estándares del Template
- **Estado Actual:** Completado
- **Breve Descripción:** Revisión integral tras actualizar `.agents/` desde `Template/`, restauración de guardrails específicos de Finanzas Flow (`.ff-*`, `<Teleport to="body">`, `check:ui`), incorporación de `package.json` raíz, `scripts/check-push-safety.mjs`, `DESIGN.md`, estructura `docs/`, actualización de `README.md`/Docker y mejoras puntuales de Neon `channel_binding` y `prefers-reduced-motion`.
- **Decisión:**
  - Conservar en `.agents/skills/db-migrator/` y `nestjs-patterns.md` el enfoque real de Finanzas Flow (`ICollectionStorage` + `PostgresStorageService` sobre `ff_collections`), evitando referencias inexistentes en este repo (`db-driver.util.ts`, `backend/sql/schema.sql`).
  - Restaurar en `.agents/skills/ui-ux-designer/SKILL.md` y `.agents/skills/dev-tester/SKILL.md` las reglas propias de Finanzas Flow (`AppIcon.vue`, contrato `.ff-*`, `<Teleport to="body">`, `grid-cols-1 sm:grid-cols-2` con `min-w-0` y `npm.cmd run check:ui`).
  - Excluir sufijos no secretos (`_TTL`, `_TTL_HOURS`, `_HEADER`, etc.) en `scripts/check-push-safety.mjs` para evitar falso positivo sobre `AUTH_TOKEN_TTL_HOURS=12` sin relajar el bloqueo de claves sensibles reales.
  - Archivar Fases 0–5 en `docs/archive/fases.md` y documentar `PostgresStorageService` vs `JsonStorageService` en `docs/adr/0001-persistencia-dual-json-postgres.md`.
- **Variables de Entorno (.env) requeridas:** Sin nuevas variables de negocio; `docker-compose.yml` y `.env.docker.example` quedaron alineados con todas las variables de Fases 4–6 (`DATABASE_URL`, `DATABASE_SSL`, `PG_POOL_MAX`, `AUTH_ADMIN_USERNAME`, `AUTH_ADMIN_INITIAL_PASSWORD`, `AUTH_TOKEN_TTL_HOURS`, `JWT_SECRET`, `GEMINI_API_KEY`, `GEMINI_MODEL`) dejando vacías las claves sensibles.
- **Features que se completaron:**
  - **Skills y exclusiones:** restauración de guardrails en `.agents/skills/ui-ux-designer/SKILL.md` y `.agents/skills/dev-tester/SKILL.md`, protección de `.agents/mcp_config.json` en `.gitignore` y `.antigravityignore` (habilitando `!docs/design-references/**`).
  - **Tooling y scripts raíz:** `package.json` (`check`, `safety-check`, `check:ui`, `build`, `test:backend`, `ports`) y `scripts/check-push-safety.mjs`.
  - **Documentación y arquitectura:** creación de `DESIGN.md`, `docs/archive/fases.md`, `docs/adr/0001-persistencia-dual-json-postgres.md`, `README`s de `docs/`, actualización completa de `README.md` y limpieza de textos residuales en `docker-compose.yml`.
  - **Ajustes técnicos:** detección automática de `channel_binding=require|prefer` en `PostgresStorageService` (+ test unitario en `postgres-storage.service.spec.ts`) y soporte `@media (prefers-reduced-motion: reduce)` en `frontend/src/style.css`.
- **Bugs que fueron encontrados por dev-tester:**
  - *Resuelto:* Falso positivo inicial de `check-push-safety.mjs` sobre `AUTH_TOKEN_TTL_HOURS=12` en `backend/.env.example`; corregido mediante `NON_SECRET_ENV_KEY_RE`.
  - *Verificación integral (`npm.cmd run check`):*
    - `safety-check`: `0 error(es), 0 advertencia(s)`.
    - `build:backend`: `nest build` exitoso (código `0`).
    - `test:backend`: `7/7` suites y `39/39` tests en verde (`jest --runInBand`, incluyendo el nuevo test de `enableChannelBinding`).
    - `build:frontend`: `check:ui` (`3/3`), `vue-tsc -b` y `vite build` (`74` módulos) exitosos (código `0`).
- **Próximos Pasos / Pendientes:**
  - Mantener `docs/specs/` y `DESIGN.md` actualizados al planificar futuras funcionalidades (ej. reportes exportables, presupuestos por categoría o mejoras del Asesor).
