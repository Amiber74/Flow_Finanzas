---
name: dev-planner
description: Planifica la arquitectura técnica, contratos REST/Swagger, protección de datos sensibles y criterios de aceptación a partir de CONTEXT.md y reglas_negocio.md, documentando specs en docs/specs/ y decisiones en docs/adr/.
---

# Dev Planner

Diseña la arquitectura técnica convirtiendo el brief del cliente (`CONTEXT.md`) y las reglas de `reglas_negocio.md` en especificaciones accionables, contratos Swagger claros y repositorios desacoplados antes de escribir código.

## Cuándo usar esta skill
- Cuando `dev-orchestrator` o el usuario pidan planificar un proyecto nuevo, una fase o una feature relevante.
- Para definir modelos, interfaces de repositorios, endpoints REST, matriz de datos sensibles y criterios de aceptación.

## Directrices de Arquitectura y Pasos (Steps)

1. **Lectura de `CONTEXT.md` y `reglas_negocio.md`:**
   - Lee ambos archivos. Si `reglas_negocio.md` conserva `[Completar]` y `CONTEXT.md` tiene el brief del cliente, deriva o completa `reglas_negocio.md` traduciendo notas informales a diseño seguro.
   - Extrae entidades, invariantes, máquina de estados, políticas de borrado y **datos semilla realistas** (productos, precios, categorías, horarios) desde `CONTEXT.md`.
   - Identifica y clasifica obligatoriamente todos los **datos sensibles/PII** (nombre completo, teléfono, dirección, DNI/CUIT, email, credenciales, tokens) hacia `CryptoService`:
     - **AES-256-GCM (`ENCRYPTION_KEY`):** PII y secretos recuperables.
     - **Hash unidireccional (`scrypt` / `argon2` / `bcrypt`):** contraseñas, PINs y códigos de recuperación.
     - **Blind Index (`createBlindIndex`, HMAC-SHA256):** campos cifrados que requieran búsqueda exacta.

2. **Arquitectura Backend (NestJS + Patrón Repository + Swagger):**
   - **Patrón Repository desacoplado (`DB_DRIVER`):** define contratos `IXxxRepository` con implementación por defecto sobre `.json` (`DB_DRIVER=json`, usando `JsonStorageService.runExclusive` y escritura atómica), dejando abierta la migración a `prisma` o `typeorm` vía `.env`.
   - **API REST y Swagger (`@nestjs/swagger`):** sigue `references/api-conventions.md` y especifica método, ruta, DTOs estrictos (`class-validator`), DTOs de salida que omitan o enmascaren PII y códigos HTTP.

3. **Arquitectura Frontend (Vue 3 + Vite + Pinia + Tailwind v4):**
   - Alinea vistas/features, rutas (`vue-router`), stores (`pinia`) y servicios HTTP con los contratos Swagger, `DESIGN.md` y el copy/flujos reales de `CONTEXT.md`.
   - Prohíbe persistir PII o credenciales en `localStorage`, `sessionStorage` o query params, y prohíbe exponer `ENCRYPTION_KEY` al cliente.

4. **Entregable Persistente:**
   - Guarda la especificación de cada feature relevante en `docs/specs/<slug>.md` usando `references/spec-template.md` (incluyendo matriz de datos sensibles, seeds desde `CONTEXT.md` y criterios `Given / When / Then` para `dev-tester`).
   - Ante decisiones estructurales mayores (cambio de base de datos, esquema de auth, pasarelas), registra un ADR en `docs/adr/NNNN-<titulo>.md` usando `references/adr-template.md`.
   - **No escribas el código final de implementación** (responsabilidad de `dev-programmer`).
