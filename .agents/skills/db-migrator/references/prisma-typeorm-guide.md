# Guía de ORM: Prisma o TypeORM detrás de Repositorios

Criterios para elegir e integrar Prisma o TypeORM manteniendo el desacoplamiento del Template.

## 1. Criterio de Elección
- **`pg` directo:** mínimo peso, cero código generado, máximo control de SQL/locks (`pg_advisory_xact_lock`) y arranque rápido en Neon/PostgreSQL.
- **Prisma:** ideal cuando el modelo tiene muchas relaciones y querés esquema declarativo (`schema.prisma`), tipos generados y migraciones versionadas (`prisma migrate deploy`).
- **TypeORM:** útil cuando el equipo prefiere entidades con decoradores TypeScript integradas con NestJS y migraciones explícitas (`typeorm migration:run`).

## 2. Desacoplamiento Estricto (Regla del Template)
- El ORM vive **exclusivamente** dentro de la implementación del repositorio (`repositories/prisma-*.repository.ts` o `repositories/typeorm-*.repository.ts`), seleccionada por `DB_DRIVER`.
- Los `*.service.ts`, `*.controller.ts`, DTOs de Swagger y pruebas unitarias de dominio siguen dependiendo únicamente de `IXxxRepository` y entidades de dominio puras.

## 3. Seguridad e Integridad con ORM
- Ejecuta `CryptoService.encrypt` / `encryptFields` y `createBlindIndex` en la capa de repositorio o mapper **antes** de llamar al ORM, y `decrypt` / `decryptFields` al reconstruir la entidad de dominio cuando corresponda.
- **Nunca** devuelvas entidades ORM crudas directamente desde controladores HTTP (usa DTOs de salida explícitos para no filtrar hashes ni campos internos).
- En TypeORM o producción, **prohibido usar `synchronize: true`**: versiona los cambios de esquema con migraciones reproducibles.
