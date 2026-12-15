# Guía de Migración a PostgreSQL y Neon.tech (`pg`)

Patrones para implementar persistencia SQL sin romper los contratos de repositorio ni la seguridad de `CryptoService`.

## 1. Resolución de Driver (`DB_DRIVER`)
- Mantén `DB_DRIVER=json` totalmente operativo para desarrollo rápido y tests unitarios.
- Acepta `DB_DRIVER=postgres` (y alias `neon` → `postgres`) en `backend/src/common/persistence/` para seleccionar la implementación SQL detrás de cada interfaz `IXxxRepository` mediante `useFactory` o provider dinámico.

## 2. Conexión Segura con `pg` (`Pool`) y Neon.tech
- Exige `DATABASE_URL` en `.env` cuando `DB_DRIVER=postgres|neon`. **Nunca loguees `DATABASE_URL` completa ni credenciales**; registra únicamente `host/dbName`.
- **TLS / SSL:** detecta automáticamente hosts `*.neon.tech` o parámetro `sslmode` en la URL para habilitar SSL (`ssl: { rejectUnauthorized }`), permitiendo override mediante `DB_SSL` (`true`/`false`) y `DB_SSL_REJECT_UNAUTHORIZED` (`true` por defecto; si es `false`, elimina `sslmode` de la URL para evitar conflictos).
- **Neon Channel Binding:** si `DATABASE_URL` incluye `channel_binding=require` o `prefer`, activa `enableChannelBinding: true` en la configuración de `pg.Pool`.
- **Orden de arranque seguro (evitar boot race):** expón `ensureInitialized()` idempotente con una `initPromise` compartida en `PostgresService` para que cualquier módulo dependiente (`OnModuleInit` de seeds, configuración o auth) espere a que el pool y el esquema estén listos antes de consultar.
- Cierra el pool limpiamente en `OnModuleDestroy` (`await this.pool.end()`).

## 3. Concurrencia y Atomicidad (Reemplazo de `runExclusive`)
- Sustituye `JsonStorageService.runExclusive(lockKey, ...)` por transacciones SQL (`BEGIN` / `COMMIT` / `ROLLBACK`) ejecutadas sobre un `PoolClient` dedicado:
  - Usa `SELECT ... FOR UPDATE` sobre la fila crítica, o
  - Usa `SELECT pg_advisory_xact_lock(hashtext($1))` al inicio de la transacción para serializar cupos diarios, stock o numeración secuencial sin sobreventa concurrente.

## 4. Esquema e Índices con `CryptoService`
- Almacena los payloads cifrados (`enc:v1:...`) y credenciales hasheadas (`scrypt:v1:...`) en columnas `TEXT` sin alterarlos.
- Crea índices B-Tree o `UNIQUE` sobre columnas `*_blind_index` (`VARCHAR(64)`) generadas con `CryptoService.createBlindIndex(...)` para búsquedas exactas rápidas sin guardar texto plano.
