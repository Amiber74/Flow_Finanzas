# Patrones de Backend (NestJS + Repository + Swagger)

## Estructura Modular
Organiza cada módulo de negocio bajo `backend/src/modules/<recurso>/`:
- `dto/` (`create-*.dto.ts`, `update-*.dto.ts`, `*-response.dto.ts`)
- `interfaces/` (`*.repository.interface.ts` con token inyectable `XXX_REPOSITORY`)
- `repositories/` (`json-*.repository.ts` como driver por defecto)
- `<recurso>.controller.ts`, `<recurso>.service.ts`, `<recurso>.module.ts`, `<recurso>.service.spec.ts`

## Patrón Repository Desacoplado (`DB_DRIVER`)
- Nunca acoples los servicios directamente al sistema de archivos ni a un ORM concreto.
- Inyecta el repositorio por interfaz y token (`@Inject(XXX_REPOSITORY)`), seleccionando implementación según `.env` (`DB_DRIVER=json` por defecto, extensible a `prisma` / `typeorm`).
- En `JsonXxxRepository`, inyecta `JsonStorageService` (`backend/src/common/persistence/json-storage.service.ts`) y envuelve toda lectura+escritura mutante dentro de:
  ```ts
  await this.storage.runExclusive('<coleccion>', async () => {
    const items = await this.storage.readCollection<Entity>('coleccion.json');
    // validar invariantes / cupos / duplicados y actualizar
    await this.storage.writeCollection('coleccion.json', updated);
  });
  ```

## Cifrado y Protección con `CryptoService`
Usa `CryptoService` (`backend/src/common/security/crypto.service.ts`):
- Cifra campos sensibles antes de persistir (`encrypt` / `encryptFields`) y descifra solo cuando la operación lo requiera (`decrypt` / `decryptFields`).
- Genera índices ciegos para búsquedas exactas (`createBlindIndex(valorNormalizado, context)`).
- Hashea contraseñas/PINs con `hashSecret` y valida con `verifySecret`.
- Enmascara salidas sensibles en DTOs con `maskSensitive`.

## Validación y Documentación Swagger
- `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` ya está configurado globalmente en `backend/src/main.ts`.
- Decora todos los controladores con `@ApiTags`, los endpoints con `@ApiOperation` y `@ApiResponse`, y cada propiedad de los DTOs con `@ApiProperty({ description, example })` o `@ApiPropertyOptional(...)`.
- Mantén expuestos `/api/docs` y `/api/docs-json`.

## Seeds Iniciales y Tests Obligatorios
- **Seeds desde `CONTEXT.md`:** cuando la colección inicial (ej. catálogo, precios, configuración horaria) esté vacía y existan ejemplos en `CONTEXT.md`, carga seeds idempotentes al iniciar sin sobrescribir datos existentes ni hardcodear secretos.
- **Tests (`*.spec.ts`):** antes de entregar a `dev-tester`, escribe pruebas unitarias con Jest cubriendo invariantes de dominio, cálculos del servidor, máquina de estados y cifrado/enmascaramiento.
