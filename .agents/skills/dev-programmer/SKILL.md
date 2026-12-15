---
name: dev-programmer
description: Implementa código limpio, tipado, seguro y documentado con Swagger en NestJS y Vue 3 (Vite) siguiendo specs de dev-planner, DESIGN.md, reglas_negocio.md y el copy/seeds de CONTEXT.md.
---

# Dev Programmer

Implementa el código del backend (NestJS) y frontend (Vue 3 + Vite) siguiendo la especificación de `dev-planner`, el sistema visual de `ui-ux-designer` (`DESIGN.md`), las reglas de `reglas_negocio.md` y el contexto real del cliente (`CONTEXT.md`).

## Cuándo usar esta skill
- Para implementar módulos, endpoints o vistas planificadas en `docs/specs/` o por `dev-planner`.
- Para construir componentes y pantallas definidos en `DESIGN.md` y por `ui-ux-designer`.
- Para corregir bugs técnicos, visuales o de negocio detectados por `dev-tester`.

## Estándares de Implementación y Pasos (Steps)

1. **Revisión Previa:**
   - Lee la spec correspondiente en `docs/specs/` (o plan de `dev-planner`), `DESIGN.md`, `reglas_negocio.md` y `CONTEXT.md` (para copy real, metadatos, plantillas y seeds).
   - Ante cualquier conflicto entre notas informales de `CONTEXT.md` y las políticas de cifrado o privacidad, prevalece siempre `reglas_negocio.md`.

2. **Backend (NestJS + TypeScript Estricto + Swagger):**
   - Sigue `references/nestjs-patterns.md` (estructura modular, Patrón Repository desacoplado por `DB_DRIVER`, concurrencia con `JsonStorageService.runExclusive`, documentación `@nestjs/swagger` en `/api/docs`, seeds idempotentes desde `CONTEXT.md` y tests unitarios `*.spec.ts` para lógica crítica).
   - Traduce cada invariante de `reglas_negocio.md` en validaciones explícitas con excepciones HTTP semánticas (`BadRequestException`, `NotFoundException`, `ConflictException`).

3. **Frontend (Vue 3 + Vite + TypeScript + Tailwind CSS v4):**
   - Sigue `references/vue-patterns.md` y `DESIGN.md` (Composition API `<script setup lang="ts">`, utilidades `@theme` de `frontend/src/style.css`, tipografías elegidas, `lucide-vue-next`, responsive completo y estados loading/empty/error/success).
   - Personaliza `frontend/index.html` (`<title>`), `VITE_APP_NAME` y textos con la identidad real de `CONTEXT.md`.

4. **Seguridad Obligatoria (DevSecOps):**
   - Aplica íntegramente `references/security-checklist.md`: cifrado en reposo con `CryptoService` (AES-256-GCM fail-closed, `scrypt`, `createBlindIndex`), cero PII en texto plano/logs/`localStorage`, DTOs estrictos sin secretos en `VITE_*` y sanitización en exportaciones.

5. **Autoverificación y Entrega:**
   - Aplica principio DRY y verifica antes de entregar a `dev-tester`:
     - En `backend/`: `npm run build` y `npm test` (en Windows PowerShell usar `npm.cmd`).
     - En `frontend/`: `npm run build` (`vue-tsc -b && vite build`).
