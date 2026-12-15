# Convenciones de API REST (NestJS + Swagger)

## Rutas y Nomenclatura
- Prefijo `/api/<recurso>` en plural y `kebab-case` (ej. `/api/catalog-items`, `/api/orders`); conservar `/health` como endpoint base de salud.
- Acciones de transición de estado claras y explícitas (ej. `PATCH /api/orders/:id/status`).

## Paginación y Filtros
- En listados de colecciones que puedan crecer, aceptar query params estándar:
  - `?page=1&limit=20&search=&sort=`
- Devolver estructura consistente:
  - `{ items, total, page, limit }`

## Códigos HTTP Semánticos
- `200 OK`: consulta o actualización exitosa.
- `201 Created`: creación de recurso.
- `204 No Content`: acción sin cuerpo de retorno.
- `400 Bad Request`: error de validación DTO, payload malformado o campo no permitido (`forbidNonWhitelisted: true`).
- `401 Unauthorized`: token/credencial ausente o expirada.
- `403 Forbidden`: usuario autenticado sin permiso sobre el recurso.
- `404 Not Found`: recurso inexistente.
- `409 Conflict`: duplicado, cupo agotado o transición de estado inválida.
- `429 Too Many Requests`: límite de intentos alcanzado en endpoints protegidos.

## Formato de Error Uniforme
- Usar excepciones HTTP nativas de NestJS (`BadRequestException`, `NotFoundException`, `ConflictException`, `UnauthorizedException`, `ForbiddenException`).
- Mantener la estructura estándar `{ statusCode, message, error }` sin exponer stack traces, rutas internas del servidor ni datos sensibles.

## Políticas Transversales
- **Baja lógica por defecto:** en entidades referenciadas por histórico (ej. productos en órdenes), usar `archived: true` / `deletedAt` en lugar de borrado físico.
- **Seguridad en rutas privadas (`/admin` o usuarios):** especificar guard, verificación de rol/ownership, rate limiting en login y credenciales configuradas por `.env`.
