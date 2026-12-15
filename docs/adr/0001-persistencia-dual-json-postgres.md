# ADR-0001: Persistencia Dual JSON Local y PostgreSQL/Neon vía `ICollectionStorage`

- **Fecha:** 2026-11-28
- **Estado:** Aceptado

## Contexto
Finanzas Flow comenzó en Fase 1 persistiendo 10+ colecciones locales en `backend/data/*.json` mediante `JsonStorageService`, cifrando cada campo sensible con `CryptoService` (AES-256-GCM e índices ciegos HMAC-SHA256). Al preparar el despliegue gratuito en la nube (**Render** + **Neon PostgreSQL**) en Fase 4, se necesitó persistencia duradera fuera del filesystem efímero del contenedor sin duplicar la lógica criptográfica ni romper la operación local offline con `DB_DRIVER=json` y los tests E2E.

## Decisión
Abstraer el almacenamiento detrás de la interfaz `ICollectionStorage` (`COLLECTION_STORAGE` en `backend/src/common/persistence/collection-storage.interface.ts`), compartida por `JsonStorageService` (`DB_DRIVER=json`) y `PostgresStorageService` (`DB_DRIVER=postgres` / `postgresql` / `neon`):
- `PostgresStorageService` gestiona un `pg.Pool` (con TLS automático para `neon.tech`/`render.com` y `enableChannelBinding: true` cuando `DATABASE_URL` especifica `channel_binding=require|prefer`) sobre la tabla `ff_collections (collection_name TEXT PRIMARY KEY, data JSONB, updated_at TIMESTAMPTZ)`.
- Los 13 repositorios (`FinanceRepositoriesModule` + `JsonUserRepository` + `JsonAdvisorMessageRepository`) siguen ejecutando `CryptoService` antes de `writeCollection` y después de `readCollection`, preservando `enc:v1:...`, `scrypt:v1:...` y `*_blind_index` intactos en `JSONB`.
- `GET /health` responde sin consultar la base de datos para no despertar instancias serverless de Neon en los healthchecks periódicos de Render; la conectividad real se verifica bajo demanda en `GET /health/db`.

## Alternativas Consideradas
- **Opción A (Reescribir los 13 repositorios en SQL/Prisma/TypeORM desde el inicio):** Mayor costo de migración y riesgo de introducir desfases entre el driver JSON usado en desarrollo/tests y las tablas relacionales en producción.
- **Opción B (Persistir solo en SQL eliminando `DB_DRIVER=json`):** Dificultaría levantar el proyecto y correr pruebas locales sin base de datos externa o contenedor PostgreSQL.

## Consecuencias
- **Positivas:** Cero duplicación de reglas de cifrado, paridad total entre `DB_DRIVER=json` y `DB_DRIVER=postgres`, arranque cero-fricción en desarrollo y migración directa de datos con `npm run db:migrate-json` (`backend/scripts/migrate-json-to-postgres.mjs`).
- **Compromisos / Riesgos:** Las consultas y exclusiones siguen operando a nivel de colección dentro de `runExclusive` (lock en memoria por instancia); si en el futuro el volumen de datos o la concurrencia multi-réplica creciera, se podrá migrar repositorio por repositorio a tablas SQL normalizadas usando `db-migrator` y manteniendo las mismas interfaces `IXxxRepository`.
