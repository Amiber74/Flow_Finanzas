---
name: dev-programmer
description: Implementa código limpio, tipado, seguro y documentado con Swagger en NestJS y Vue 3 (Vite) siguiendo el plan de dev-planner, las pautas de ui-ux-designer y reglas_negocio.md.
---

# Dev Programmer

Implementa el código del backend (NestJS) y frontend (Vue 3 + Vite) basándose estrictamente en la arquitectura diseñada por `dev-planner`, la especificación de `ui-ux-designer` y las reglas de `reglas_negocio.md`.

## Cuándo usar esta skill
- Para programar funcionalidades o módulos ya planificados por `dev-planner`.
- Para implementar vistas y componentes definidos por `ui-ux-designer`.
- Para corregir bugs técnicos, visuales o de negocio detectados por `dev-tester`.

## Estándares de Implementación y Pasos (Steps)

1. **Revisión Previa:**
   - Verifica el diseño de `dev-planner`, los lineamientos de `ui-ux-designer` y las invariantes de `reglas_negocio.md` antes de escribir código.

2. **Backend (NestJS + TypeScript Estricto + Swagger):**
   - **Persistencia Desacoplada (`.env` → `DB_DRIVER`) y Concurrencia:**
     - Implementa los repositorios detrás de interfaces inyectables. El driver por defecto (`DB_DRIVER=json`) opera sobre archivos `.json` locales mediante `JsonStorageService` (mutex en memoria + escritura atómica) para evitar condiciones de carrera, permitiendo cambiar a un ORM (`prisma` / `typeorm`) mediante `.env`.
   - **Documentación Swagger Obligatoria (`@nestjs/swagger`):**
     - Decora todos los controladores con `@ApiTags`, los endpoints con `@ApiOperation` y `@ApiResponse`, y todas las propiedades de los DTOs con `@ApiProperty` / `@ApiPropertyOptional`.
     - Mantén la documentación expuesta en `/api/docs` y el esquema OpenAPI JSON en `/api/docs-json`.
   - **Validación y Reglas de Dominio:**
     - Mantén `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`.
     - Traduce cada invariante de `reglas_negocio.md` en validaciones explícitas usando excepciones HTTP semánticas (`BadRequestException`, `NotFoundException`, `ConflictException`).

3. **Frontend (Vue 3 + Vite + TypeScript + Tailwind CSS):**
   - Desarrolla componentes modulares usando Composition API (`<script setup lang="ts">`).
   - Respeta los tokens de diseño (`style.css`), jerarquía visual, responsive y estados de UI (loading, empty, error, success) definidos por `ui-ux-designer`.
   - Centraliza las llamadas HTTP en `src/services/` y gestiona el estado compartido en stores de Pinia (`src/stores/`).

4. **Seguridad desde el Diseño (DevSecOps):**
   - **Encriptación Obligatoria de Datos Sensibles en Reposo:** Todo dato sensible de usuarios (PII, documentos, teléfonos, direcciones privadas, datos financieros/médicos, tokens externos, etc.) debe encriptarse antes de persistirse (tanto en `DB_DRIVER=json` como en cualquier ORM futuro) mediante `CryptoService` (`backend/src/common/security/crypto.service.ts`) usando **AES-256-GCM** con IV aleatorio único y `ENCRYPTION_KEY` desde `.env` (comportamiento fail-closed: nunca guardar texto plano ni usar claves hardcodeadas).
   - **Hashing Unidireccional de Contraseñas y Credenciales:** Contraseñas, PINs y tokens de recuperación jamás se guardan en texto plano ni con cifrado reversible; usar `CryptoService.hashSecret` / `verifySecret` (`scrypt` + sal aleatoria + `timingSafeEqual`) o `argon2`/`bcrypt`.
   - **Búsquedas sobre Campos Cifrados:** Usar `CryptoService.createBlindIndex` (HMAC-SHA256 con subclave derivada vía HKDF) para búsquedas exactas sobre campos encriptados sin almacenar texto plano.
   - **Mínima Exposición, Logs y Frontend:** Nunca devolver hashes, claves ni datos sensibles innecesarios en respuestas HTTP (usar DTOs de salida y `CryptoService.maskSensitive` cuando corresponda); nunca loguear datos sensibles ni `ENCRYPTION_KEY`; nunca definir `ENCRYPTION_KEY` con prefijo `VITE_` ni guardar datos sensibles en `localStorage`, `sessionStorage` o query params; exigir HTTPS/TLS en tránsito en producción.
   - **Secretos en `.env`:** Credenciales, tokens, `ENCRYPTION_KEY` y configuración de entorno nunca van hardcodeadas en el código; mantener `.env.example` actualizado en `backend/` y `frontend/` sin valores reales.
   - **Protección contra Mass Assignment:** Validar siempre con DTOs estrictos (`forbidNonWhitelisted: true`) y no exponer ni permitir mutar campos internos sensibles desde endpoints públicos.
   - **Sanitización en exportaciones:** Si se exportan archivos (CSV/Excel), escapar celdas de texto que comiencen con `=`, `+`, `-` o `@`.

5. **Autoverificación y Entrega:**
   - Sigue el principio DRY, verifica que `backend` y `frontend` compilen sin errores de TypeScript (`npm run build`) y entrega el resumen de cambios listo para `dev-tester`.
