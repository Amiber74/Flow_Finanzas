# Checklist de Migración de Datos (`.json` → SQL) y Rollback

Protocolo seguro para trasladar datos existentes sin pérdida de integridad ni exposición de PII.

## 1. Puertos y Variables de Entorno (`.env`)
- Si el proyecto usará PostgreSQL local en Docker, asigna `DB_PORT` libre desde la raíz `Antigravity/`:
  ```bash
  node ports-manager.mjs assign <Proyecto> --with-db
  ```
- Configura `DATABASE_URL`, `DB_DRIVER=postgres` (o `prisma` / `typeorm`) y `DB_SSL` en `backend/.env` y `.env` raíz (ignorados por Git).
- En `.env.docker.example` y `backend/.env.example`, documenta las variables nuevas **vacías** (ej. `DATABASE_URL=`) sin credenciales reales, y verifica con `npm run safety-check` (`npm.cmd run safety-check` en Windows PowerShell).

## 2. Respaldo Obligatorio Previo
- Antes de ejecutar cualquier migración de datos, copia `backend/data/*.json` a `bkp/` (carpeta ya ignorada en `.gitignore` y `.antigravityignore`) con marca temporal.

## 3. Script de Migración Idempotente Preservando Cifrado
- Lee cada colección `.json` y escribe en SQL dentro de una transacción por lote usando `ON CONFLICT DO NOTHING` / `UPSERT`, permitiendo re-ejecutar el script sin duplicar filas.
- **Preservación de cifrado:** copia los valores ya cifrados (`enc:v1:...`), hashes (`scrypt:v1:...`) e índices ciegos (`*_blind_index`) **tal cual desde `.json` hacia SQL sin descifrarlos ni imprimirlos en logs**.
- Mantén exactamente la misma `ENCRYPTION_KEY` en `.env` para que los registros históricos sigan siendo descifrables por `CryptoService`.

## 4. Verificación Post-Migración y Rollback
- **Conteo y paridad:** compara cantidad de registros entre `backend/data/*.json` y las tablas SQL.
- **Validación funcional y QA:** prueba lectura/descifrado vía API, búsquedas por `blind_index`, escritura concurrente (cupos/stock) y documentación Swagger en `/api/docs`.
- **Plan de rollback:** ante cualquier anomalía crítica en el corte, vuelve `DB_DRIVER=json` en `.env` y reinicia el servicio manteniendo el backup en `bkp/` intacto.
