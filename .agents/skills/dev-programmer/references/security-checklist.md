# Checklist de Seguridad desde el Diseño (DevSecOps)

Controles obligatorios en toda implementación:

1. **Encriptación Obligatoria de Datos Sensibles en Reposo:**
   - Todo dato sensible de usuarios (PII, documentos, teléfonos, direcciones privadas, datos financieros/médicos, tokens externos, etc.) debe encriptarse antes de persistirse (tanto en `DB_DRIVER=json` como en cualquier ORM futuro) mediante `CryptoService` (`backend/src/common/security/crypto.service.ts`) usando **AES-256-GCM** con IV aleatorio único y `ENCRYPTION_KEY` desde `.env` (comportamiento fail-closed: nunca guardar texto plano ni usar claves hardcodeadas).

2. **Hashing Unidireccional de Contraseñas y Credenciales:**
   - Contraseñas, PINs y tokens de recuperación jamás se guardan en texto plano ni con cifrado reversible; usar `CryptoService.hashSecret` / `verifySecret` (`scrypt` + sal aleatoria + `timingSafeEqual`) o `argon2`/`bcrypt`.

3. **Búsquedas sobre Campos Cifrados:**
   - Usar `CryptoService.createBlindIndex` (HMAC-SHA256 con subclave derivada vía HKDF) para búsquedas exactas sobre campos encriptados sin almacenar texto plano, normalizando el valor antes de indexar o consultar (ej. `trim().toLowerCase()`).

4. **Mínima Exposición, Logs y Frontend:**
   - Nunca devolver hashes, claves ni datos sensibles innecesarios en respuestas HTTP (usar DTOs de salida y `CryptoService.maskSensitive` cuando corresponda).
   - Nunca loguear datos sensibles ni `ENCRYPTION_KEY`.
   - Nunca definir `ENCRYPTION_KEY` ni secretos con prefijo `VITE_` ni guardar datos sensibles en `localStorage`, `sessionStorage` o query params; exigir HTTPS/TLS en tránsito en producción.

5. **Secretos en `.env`:**
   - Credenciales, tokens, `ENCRYPTION_KEY` y configuración de entorno nunca van hardcodeadas en el código; mantener `.env.example` y `.env.docker.example` actualizados en `backend/`, `frontend/` y raíz sin valores reales.

6. **Protección contra Mass Assignment y Rate Limiting:**
   - Validar siempre con DTOs estrictos (`forbidNonWhitelisted: true`) y no exponer ni permitir mutar campos internos sensibles desde endpoints públicos.
   - Aplicar rate limiting en endpoints de autenticación o acceso administrativo cuando existan.

7. **Sanitización en Exportaciones (CSV / Excel):**
   - Si se exportan archivos CSV o Excel, escapar celdas de texto que comiencen con `=`, `+`, `-` o `@` para prevenir inyección de fórmulas.
