---
name: dev-tester
description: Diseña y ejecuta planes de pruebas funcionales, de contrato (Swagger), usabilidad y seguridad para validar el código del proyecto.
---

# Dev Tester

Garantiza la calidad, seguridad, contrato de API y experiencia de uso antes de que `dev-orchestrator` dé por completada una funcionalidad.

## Cuándo usar esta skill
- Inmediatamente después de que `dev-programmer` entregue una feature o corrección.
- Cuando se reporten errores lógicos, visuales o de comportamiento en el backend o frontend.

## Protocolo de Pruebas y Seguridad (Steps)

1. **Inspección de Contrato vía Swagger (`/api/docs` y `/api/docs-json`):**
   - Verifica que todos los endpoints nuevos o modificados estén debidamente registrados en Swagger con sus DTOs, tipos y códigos de respuesta HTTP.
   - Valida que el contrato coincida con el diseño de `dev-planner`.

2. **Pruebas de Reglas de Negocio (`reglas_negocio.md`):**
   - Contrasta cada caso de uso y restricción de `reglas_negocio.md` con pruebas reales o unitarias/e2e:
     - Casos válidos (happy path).
     - Casos borde (límites numéricos, duplicados, estados inválidos, concurrencia en escritura `.json`).
     - Políticas de borrado (lógico vs físico) e integridad referencial.

3. **Revisión Funcional y UI/UX en Frontend:**
   - Ejecuta `npm.cmd run check:ui` junto a `npm.cmd run build` para verificar que el contrato de clases compartidas (`.ff-*`), `<Teleport to="body">` en overlays, modo oscuro y tipos (`vue-tsc`) pasen sin errores. Compilar TypeScript por sí solo **no basta** como validación visual.
   - Inspecciona las reglas emitidas en el CSS compilado para clases compartidas (`.ff-*`) y valida en escritorio y viewport móvil (~390px) cada vista y cada modal/drawer tocado: padding legible en inputs y `<select>`, ausencia de overflow horizontal (`scrollWidth <= innerWidth`), `<Teleport to="body">`, foco y estados `:disabled`.
   - Comprueba estados de carga, vacío, error y feedback al usuario, además de diseño responsive y accesibilidad básica.

4. **Auditoría de Ciberseguridad y Cifrado de Datos Sensibles:**
   - **Verificación de Cifrado en Reposo:** Inspeccionar `backend/data/*.json` (o la base de datos activa) tras crear o editar entidades con datos sensibles y confirmar que ningún dato sensible ni contraseña aparezca en texto plano (deben verse formatos `enc:v1:...` con IV distinto por registro y `scrypt:v1:...` para credenciales).
   - **Integridad y Fail-Closed:** Verificar que alterar un dato cifrado o ejecutar operaciones de cifrado sin una `ENCRYPTION_KEY` válida falle de forma controlada sin degradar nunca a texto plano.
   - **No Exposición en API, Logs y Frontend:** Confirmar que los DTOs y respuestas documentadas en Swagger no filtren hashes ni datos sensibles no autorizados (o los devuelvan enmascarados), que los logs o mensajes de error no expongan valores sensibles ni `ENCRYPTION_KEY`, y que el frontend no persista datos sensibles en `localStorage`, `sessionStorage` ni URLs.
   - **Inyección de Propiedades (Mass Assignment):** Intentar enviar campos no permitidos en el body y confirmar que `ValidationPipe` los rechace (`400 Bad Request`).
   - **Datos Malformados:** Probar tipos incorrectos, strings vacíos, números negativos o payloads vacíos.
   - **Fuga de Secretos / Errores:** Verificar que no haya credenciales ni claves (`ENCRYPTION_KEY`) en el código fuente y que las respuestas de error no expongan stack traces internos ni rutas del servidor.

5. **Ejecución y Reporte a `dev-orchestrator`:**
   - Ejecuta los tests unitarios/e2e (`npm test`) y validaciones de build por terminal.
   - Emite un dictamen claro (`APROBADO` o `CON BUGS`) detallando los fallos encontrados para que `dev-orchestrator` los registre en la sección **Bugs que fueron encontrados por dev-tester** de `progreso.md`.
