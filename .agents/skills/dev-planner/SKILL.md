---
name: dev-planner
description: Planifica la arquitectura, contratos de API (Swagger), repositorios desacoplados y tareas técnicas del proyecto antes de escribir código.
---

# Dev Planner

Diseña la arquitectura técnica dividiendo los requerimientos de `reglas_negocio.md` en tareas procesables, contratos de datos claros y componentes desacoplados.

## Cuándo usar esta skill
- Cuando `dev-orchestrator` o el usuario pidan estructurar una nueva funcionalidad o módulo.
- Para diseñar modelos de datos, interfaces de repositorios, flujos de negocio o endpoints REST.

## Directrices de Arquitectura y Pasos (Steps)

1. **Verificación de Reglas de Negocio (`reglas_negocio.md`):**
   - Lee `reglas_negocio.md` para identificar entidades, validaciones, estados permitidos, invariantes de integridad, políticas de borrado (lógico vs físico) y requisitos de protección de datos.
   - Identifica de forma obligatoria todos los **datos sensibles de usuarios** y clasifica cómo proteger cada uno:
     - **Cifrado autenticado reversible en reposo (AES-256-GCM vía `CryptoService` y `ENCRYPTION_KEY`):** para PII y datos recuperables (documentos, teléfonos, direcciones privadas, datos bancarios/médicos, tokens externos).
     - **Hash unidireccional con sal aleatoria (`CryptoService.hashSecret` / `argon2` / `bcrypt`):** para contraseñas, PINs y códigos de recuperación.
     - **Blind Index (`CryptoService.createBlindIndex`, HMAC-SHA256):** cuando un campo cifrado requiera búsqueda exacta por igualdad sin almacenar texto plano.
   - Detecta ambigüedades o casos borde antes de pasar a implementación.

2. **Backend (NestJS + Patrón Repository + Swagger):**
   - **Patrón Repository configurable por `.env` (`DB_DRIVER`):**
     - Nunca acoplar los servicios directamente a archivos `.json` ni a un ORM específico.
     - Definir interfaces/contratos (`IXxxRepository`) y proveer por defecto la implementación sobre `.json` (`DB_DRIVER=json`) con bloqueo de concurrencia (`JsonStorageService.runExclusive`) y escritura atómica, dejando abierta la posibilidad de cambiar a `prisma` o `typeorm` desde `.env`.
     - Planificar el cifrado antes de persistir (tanto en `DB_DRIVER=json` como en cualquier ORM futuro) y el descifrado/enmascaramiento solo cuando corresponda.
   - **Diseño de API con Swagger (`@nestjs/swagger`):**
     - Especificar para cada endpoint: Método HTTP, Ruta, DTO de entrada (con validaciones `class-validator`), DTO de salida que omita o enmascare datos sensibles y códigos de estado (`200`, `201`, `400`, `404`, `409`).

3. **Frontend (Vue 3 + Vite + TypeScript + Tailwind + Pinia):**
   - Definir vistas, rutas (`vue-router`), stores (`pinia`), servicios HTTP tipados y componentes reutilizables (`<script setup lang="ts">`) alineados con los DTOs de Swagger y la especificación de `ui-ux-designer`.
   - Exigir que no se almacenen datos sensibles en `localStorage`, `sessionStorage` ni parámetros de URL, y que nunca se exponga `ENCRYPTION_KEY` al cliente.

4. **Entregable:**
   - Lista de tareas técnicas paso a paso, variables `.env` necesarias, matriz de datos sensibles (campo, mecanismo de protección: AES-256-GCM / hash / blind index, y política de exposición en DTOs), contratos de interfaces/repositorios, modelos de datos y tabla de endpoints para Swagger **sin proveer el código final de implementación** (responsabilidad de `dev-programmer`).
