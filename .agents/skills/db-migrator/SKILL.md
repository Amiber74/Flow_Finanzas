---
name: db-migrator
description: Migra la persistencia del proyecto desde DB_DRIVER=json hacia PostgreSQL, Neon.tech, Prisma o TypeORM preservando interfaces de repositorio, concurrencia transaccional, Swagger y el cifrado de CryptoService.
---

# DB Migrator

Guía la transición segura desde archivos `.json` locales (`DB_DRIVER=json`) hacia una base de datos SQL real sin romper el Patrón Repository ni exponer datos sensibles.

## Cuándo usar esta skill
- Cuando un proyecto necesite pasar de `DB_DRIVER=json` a PostgreSQL, Neon.tech, Prisma o TypeORM.
- Cuando se requiera soportar múltiples drivers configurables por `.env` (`DB_DRIVER`).

## Flujo Obligatorio (Steps)

1. **Diagnóstico y ADR (`CONTEXT.md`, `reglas_negocio.md` y `docs/adr/`):**
   - Revisa `CONTEXT.md`, `reglas_negocio.md` (entidades, concurrencia y matriz de datos sensibles) y las colecciones existentes en `backend/data/*.json`.
   - Elige el motor/estrategia (`pg` directo, Prisma o TypeORM) y registra un ADR en `docs/adr/NNNN-migracion-db.md` usando la plantilla de `dev-planner`.

2. **Implementación de Repositorios Desacoplados (`DB_DRIVER`):**
   - Mantén intactas las interfaces `IXxxRepository`, los services, DTOs y documentación Swagger (`/api/docs`).
   - Implementa el nuevo driver detrás de `DB_DRIVER` conservando `DB_DRIVER=json` operativo para desarrollo y tests:
     - Para `pg` directo o Neon.tech: sigue `references/postgres-neon-guide.md` (SSL/`channel_binding`, `ensureInitialized()` contra boot race, transacciones con `FOR UPDATE` o `pg_advisory_xact_lock`, e índices sobre `*_blind_index`).
     - Para Prisma o TypeORM: sigue `references/prisma-typeorm-guide.md`.

3. **Migración Segura de Datos y `.env`:**
   - Ejecuta `references/data-migration-checklist.md`: asigna `DB_PORT` (`--with-db`) si aplica, resguarda `backend/data/*.json` en `bkp/`, migra de forma idempotente preservando `enc:v1:...`, `scrypt:v1:...` y `*_blind_index` sin descifrar ni loguear PII, y mantén vacías las claves sensibles en `.env*.example`.

4. **Validación Técnica y Cierre QA:**
   - Ejecuta `npm run check` (`npm.cmd run check` en Windows PowerShell) incluyendo tests Jest del nuevo repositorio (`safety-check`, builds y suites).
   - Transfiere a `dev-tester` para verificar cifrado en reposo en SQL, concurrencia, contrato Swagger y flujo completo de UI.
