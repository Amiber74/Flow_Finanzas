# Progreso del Proyecto

> Este archivo es mantenido por `dev-orchestrator` al finalizar cada fase o iteración.

## Fase 0 — Base del Template
- **Estado Actual:** Completado
- **Breve Descripción:** Estructura inicial del proyecto base con NestJS (Patrón Repository `.json` + Swagger), Vue 3 + Vite + Tailwind CSS + Pinia + Vue Router y skills genéricas con `ui-ux-designer`.
- **Decisión:**
  - Mantener `backend/` y `frontend/` como módulos independientes.
  - Persistencia por defecto con `DB_DRIVER=json` y mutex en memoria + escritura atómica.
  - Encriptación obligatoria en reposo para datos sensibles de usuarios mediante `SecurityModule` (`CryptoService` con AES-256-GCM, `scrypt`, blind index HMAC-SHA256 y enmascaramiento) y directrices explícitas en `reglas_negocio.md` y `.agents/skills/`.
  - Sistema de diseño base con Tailwind CSS y tokens CSS adaptables por proyecto.
- **Variables de Entorno (.env) requeridas:**
  - Backend: `PORT`, `CORS_ORIGIN`, `DB_DRIVER`, `JSON_DB_PATH`, `SWAGGER_ENABLED`, `ENCRYPTION_KEY`
  - Frontend: `VITE_API_URL`, `VITE_APP_NAME`
- **Features que se completaron:**
  - Backend NestJS con `PersistenceModule` (`JsonStorageService`), `SecurityModule` (`CryptoService` + tests unitarios) y `HealthModule` (`GET /health`).
  - Frontend Vue 3 con pantalla base de verificación de conexión al backend.
  - Dockerización parametrizada (`docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf`, `.env.docker.example`) y sistema de control/asignación automática de puertos y `ENCRYPTION_KEY` (`../ports.json`, `../ports-manager.mjs`, `scripts/assign-ports.mjs`) para levantar múltiples proyectos en simultáneo.
  - Especificación obligatoria de encriptación de datos sensibles en `reglas_negocio.md`, `README.md` y las skills (`.agents/skills/`).
- **Bugs que fueron encontrados por dev-tester:** Ninguno.
- **Próximos Pasos / Pendientes:**
  - Definir `reglas_negocio.md` para el nuevo proyecto y comenzar la Fase 1 con `dev-orchestrator`.

## Fase 1 — Implementación Core de Finanzas Flow
- **Estado Actual:** Completado
- **Breve Descripción:** Copia del Template con asignación de puertos (`8081` Docker, `3003` backend, `5175` Vite), documentación de `CONTEXT.md` y `reglas_negocio.md`, e implementación completa del sistema multi-moneda (`ARS`/`USD`) proactivo por ciclo de sueldo ("Pay Yourself First") en NestJS y Vue 3 mobile-first.
- **Decisión:**
  - Todos los endpoints de negocio operan bajo `/api/*` (`frontend/nginx.conf` hace proxy de `/api/`), manteniendo `/health`.
  - Patrón Repository desacoplado vía `FinanceRepositoriesModule` (`DB_DRIVER=json` por defecto) y cifrado obligatorio AES-256-GCM en reposo (`CryptoService`) sobre saldos, identificadores (`identifier` + Blind Index HMAC-SHA256), tarjetas (`lastFourDigits`, límites), cuotas, obligaciones, ahorros, ciclos y transacciones.
  - Fechas ISO (`YYYY-MM-DD`) y períodos (`YYYY-MM`) operados por componentes calendario (`money-date.utils.ts`) sin desfasajes de zona horaria, con redondeo monetario `roundMoney`.
  - Consistencia contable estricta por moneda en `DashboardService`: `Saldo Libre Real` separa `ARS` y `USD`, descuenta obligaciones pagadas/pendientes, resumen de tarjetas (sin doble descuento al pagar el resumen), ahorros separados y gastos diarios, y refleja el cambio de divisa mediante `netExchangeAdjustment` sin inflar ingresos ni gastos.
  - Interfaz mobile-first en Vue 3 con navegación inferior + FAB central `+ Gasto` (≤ 3 clics), sidebar en desktop, tokens en `style.css`, inputs sensibles enmascarados y cero almacenamiento sensible en `localStorage`/`sessionStorage`/URL.
- **Variables de Entorno (.env) requeridas:**
  - Raíz Docker: `COMPOSE_PROJECT_NAME`, `FRONTEND_PORT`, `BACKEND_PORT`, `CORS_ORIGIN`, `DB_DRIVER`, `SWAGGER_ENABLED`, `VITE_APP_NAME`, `ENCRYPTION_KEY`
  - Backend: `PORT`, `CORS_ORIGIN`, `DB_DRIVER`, `JSON_DB_PATH`, `SWAGGER_ENABLED`, `ENCRYPTION_KEY`
  - Frontend: `VITE_API_URL`, `VITE_PORT`, `VITE_APP_NAME`
- **Features que se completaron:**
  - **Backend (`backend/src/`):**
    - `common/domain/`: tipos de dominio (`finance.types.ts`), utilidades calendario/monetarias (`money-date.utils.ts` + tests) y helpers de cifrado (`crypto-storage.helpers.ts`).
    - `common/persistence/finance-repositories.module.ts`: registro inyectable de los 10 repositorios JSON encriptados.
    - `accounts/`: CRUD con baja lógica (`balance === 0`), Blind Index en CBU/CVU/Alias, enmascaramiento `maskedIdentifier`, transferencia interna (`POST /api/accounts/transfer`) y cambio de divisa ARS ↔ USD (`POST /api/accounts/exchange`).
    - `credit-cards/`: CRUD de tarjetas (`••••1234`), motor de cuotas/1 pago/suscripciones (`POST /api/installments`), previsualización por día de cierre con override manual (`GET /api/credit-cards/:id/preview-billing`), resumen detallado (`GET /api/credit-cards/summary/:period`), proyección futura (`GET /api/credit-cards/projection`) y pago de resumen (`POST /api/credit-cards/:id/pay-statement`).
    - `recurring-expenses/` y `savings/`: plantillas de gastos fijos, reglas de ahorro (`FIXED` / `PERCENTAGE`) y ejecución inmediata `POST /api/savings/allocate`.
    - `pay-cycles/`: apertura con cobro de sueldo y clonado idempotente de obligaciones (`POST /api/pay-cycles`, `POST /api/pay-cycles/:id/sync-obligations`), ingresos extras, pago real vs estimado y reversión de obligaciones, vista previa y cierre (`ROLLOVER` vs `SWEEP_TO_SAVINGS`).
    - `transactions/` y `dashboard/`: gasto diario rápido en cuenta o tarjeta 1/1 (`POST /api/transactions/daily-expense`), reversión segura (`DELETE /api/transactions/:id`) y cálculo maestro en `GET /api/dashboard`.
    - Documentación Swagger completa en `/api/docs` y `/api/docs-json`.
  - **Frontend (`frontend/src/`):**
    - Store `finance.store.ts` y cliente `finance.service.ts` con `AppShell.vue` responsive, `ToastContainer.vue`, `QuickExpenseModal.vue`, `StartCycleModal.vue`, `CloseCycleModal.vue`, `ExtraIncomeModal.vue`, `PayObligationModal.vue`, `CardDetailDrawer.vue` y `ExchangeModal.vue`.
    - Vistas `DashboardView.vue` (`/`), `CreditCardsView.vue` (`/tarjetas` con gráfico de proyección 6/12 meses), `AccountsView.vue` (`/cuentas`) y `PlanView.vue` (`/plan`).
- **Bugs que fueron encontrados por dev-tester:**
  - *Resuelto:* `CryptoService.maskSensitive(lastFourDigits, 4)` devolvía `••••` en cadenas de 4 dígitos; se corrigió con `formatMaskedCard` para mostrar `••••4512`.
  - *Resuelto:* `@ApiResponse` en `POST /api/pay-cycles/:id/sync-obligations` declaraba `200` en lugar de `201`.
  - *Resuelto:* Importación CommonJS de `supertest` y validación determinista de manipulación de ciphertext en `finanzas-flow.e2e.spec.ts`.
  - *Dictamen final:* `APROBADO` — `4/4` suites y `24/24` tests en verde (`npm.cmd test`), compilación limpia en backend (`nest build`) y frontend (`vue-tsc -b && vite build`), y verificación de `backend/data/` sin archivos residuales.
- **Próximos Pasos / Pendientes:**
  - Levantar el stack con `docker compose up --build -d` o en local (`backend`: `npm.cmd run start:dev`, `frontend`: `npm.cmd run dev`) para uso y exploración interactiva en navegador.

## Fase 2 — Ahorro con Dolarización (`ARS ↔ USD`) y Categorías Personalizables
- **Estado Actual:** Completado
- **Breve Descripción:** Soporte nativo para reglas y asignaciones de ahorro/inversión multi-moneda con conversión en un solo paso (`ARS → USD`) y módulo persistente de categorías configurables e inline (`EXPENSE` / `INCOME` / `BOTH`).
- **Decisión:**
  - Permitir que `SavingsRule` apunte a cualquier cuenta `SAVINGS` (`targetCurrency` independiente de `currency`) manteniendo retrocompatibilidad con reglas y asignaciones previas almacenadas en `backend/data/*.json`.
  - Cuando `SavingsService.allocate` opera entre monedas distintas, exige `exchangeRate` o `targetAmount`, realiza la transferencia atómica y registra `SAVINGS_ALLOCATION` en la moneda origen + `CURRENCY_EXCHANGE_IN` en la cuenta `SAVINGS` destino (compartiendo `exchangeGroupId`), preservando intacta la Fórmula Maestra sin inflar ingresos ni gastos.
  - Persistir categorías en `categories.json` (`CategoriesModule`) con auto-siembra única al iniciar vacío y baja lógica (`isActive: false`) para no re-sembrar categorías eliminadas.
- **Variables de Entorno (.env) requeridas:** Sin cambios respecto a la Fase 1 (`PORT`, `CORS_ORIGIN`, `DB_DRIVER`, `JSON_DB_PATH`, `SWAGGER_ENABLED`, `ENCRYPTION_KEY`, `VITE_API_URL`, `VITE_PORT`, `VITE_APP_NAME`).
- **Features que se completaron:**
  - **Backend (`backend/src/`):**
    - `savings/`: soporte cross-currency en `SavingsRule` (`targetCurrency`) y `SavingsAllocation` (`targetCurrency`, `targetAmount`, `exchangeRate`, `exchangeGroupId`), con cifrado AES-256-GCM en `JsonSavingsAllocationRepository`.
    - `dashboard/`: extensión de `SavingsRuleStatusDto` (`targetCurrency`, `requiresExchange`, `targetAccountName`, `allocatedTargetAmountInCycle`).
    - `categories/`: nuevo módulo (`GET/POST/PATCH/DELETE /api/categories`), validación de unicidad case-insensitive (`409 Conflict`), carga inicial por defecto y documentación Swagger (`@ApiTags('categories')`).
  - **Frontend (`frontend/src/`):**
    - `AllocateSavingsModal.vue`: modal para ejecutar separaciones y dolarizaciones con cálculo bidireccional entre tipo de cambio y monto acreditado en destino.
    - `CategorySelector.vue`: selector en formato chips o select con creación rápida `+ Nueva categoría` inline.
    - Actualización de `DashboardView.vue` (reglas con badge `ARS → USD` y botón `+ Separar / Dolarizar`), `PlanView.vue` (reglas hacia cuentas `SAVINGS` de cualquier moneda y nueva pestaña `Categorías` con ABM completo), `QuickExpenseModal.vue`, `CreditCardsView.vue` y `ExtraIncomeModal.vue`.
- **Bugs que fueron encontrados por dev-tester:**
  - Ninguno en la ejecución E2E; se validó la retrocompatibilidad de datos existentes en `backend/data/*.json` preservándolos sin alteraciones.
  - *Dictamen final:* `APROBADO` — `4/4` suites y `24/24` tests en verde (`npm.cmd test`), `nest build` y `vue-tsc -b && vite build` (65 módulos) con código `0`.
- **Próximos Pasos / Pendientes:**
  - Reiniciar o levantar los servidores para operar con los nuevos endpoints y vistas (`backend`: `npm.cmd run start:dev`, `frontend`: `npm.cmd run dev`, o `docker compose up --build -d`).

## Fase 3 — Rediseño Visual "Obsidian Fintech" y Pulido Mobile-First
- **Estado Actual:** Completado
- **Breve Descripción:** Implementación completa del estilo visual **Obsidian Fintech** (modo oscuro elegante de alto contraste) elegido por el usuario en todo el frontend Vue 3, junto con mejoras ergonómicas mobile-first para uso diario.
- **Decisión:**
  - Mantener intactos todos los contratos REST, lógica de negocio, validaciones, fórmulas bimoneda y archivos de datos en `backend/data/*.json`.
  - Definir tokens globales oscuros y clases utilitarias en `frontend/src/style.css` (`.ff-card`, `.ff-card-subtle`, `.ff-hero-ars`, `.ff-hero-usd`, `.ff-modal-panel`, `.ff-input`, `.ff-btn-primary`, `.ff-btn-usd`, `.ff-btn-secondary`) con `html { color-scheme: dark; }` y contraste legible para controles `<select>` y `<input type="date" / "month">` en Windows y móviles.
  - Sustituir la tabla de planes en cuotas por cards apiladas en pantallas móviles (`md:hidden`) conservando la vista tabular en escritorio (`hidden md:block`), y limitar todos los modales a `max-height: 90dvh; overflow-y: auto` con `pb-safe`.
- **Variables de Entorno (.env) requeridas:** Sin cambios respecto a la Fase 1.
- **Features que se completaron:**
  - **Base visual (`frontend/index.html`, `frontend/src/style.css`, `AppShell.vue`, `ToastContainer.vue`, `CategorySelector.vue`):** Tema oscuro `#090d16` / `#111827`, esmeralda ARS (`#10b981`) y sky blue USD (`#38bdf8`), sidebar y bottom nav oscuros con FAB `+` destacado.
  - **Modales y Drawer:** `QuickExpenseModal.vue`, `AllocateSavingsModal.vue`, `StartCycleModal.vue`, `CloseCycleModal.vue`, `ExtraIncomeModal.vue`, `PayObligationModal.vue`, `ExchangeModal.vue` y `CardDetailDrawer.vue` adaptados al diseño oscuro sin clases claras residuales.
  - **Vistas:** `DashboardView.vue`, `CreditCardsView.vue`, `AccountsView.vue` y `PlanView.vue` actualizadas con héroes bimoneda degradados, gráficos de proyección oscuros y layout mobile-first para cuotas activas.
- **Bugs que fueron encontrados por dev-tester:**
  - *Resuelto (UX/CSS en modales y formularios):* Al abrir `PayObligationModal` ("Pagar" en Obligaciones Fijas), los campos `<select>`/`<input>` y botones se desbordaban y quedaban sin relleno ni ancho consistente porque `.ff-input` y `.ff-btn-*` en `frontend/src/style.css` carecían de `display`, `width: 100%`, `min-width: 0`, `padding`, `font-size` y `:disabled`, y los modales se renderizaban dentro de `space-y-5` sin `<Teleport to="body">`.
    - *Corrección:* Se hicieron autocontenidas `.ff-input`, `.ff-btn-primary`, `.ff-btn-usd`, `.ff-btn-secondary` y `.ff-modal-panel` en `style.css`, se añadieron `<Teleport to="body">` y grillas `grid-cols-1 sm:grid-cols-2` con `min-w-0` a los 8 modales/drawers (`PayObligationModal`, `ExtraIncomeModal`, `ExchangeModal`, `AllocateSavingsModal`, `StartCycleModal`, `CloseCycleModal`, `QuickExpenseModal`, `CardDetailDrawer`).
    - *Prevención futura:* Se agregó el script automático `frontend/scripts/check-ui.mjs` (`npm.cmd run check:ui`, integrado en `npm.cmd run build`) para validar contratos `.ff-*`, `<Teleport to="body">` y cero clases claras sólidas, además de reforzar las reglas en `.agents/skills/ui-ux-designer/SKILL.md` y `.agents/skills/dev-tester/SKILL.md`.
  - Escaneo estricto y `npm.cmd run check:ui`: `3/3` verificaciones en verde (`0` clases claras residuales).
  - Compilación de producción frontend (`npm.cmd run build` — `check:ui`, `vue-tsc -b` y `vite build`): exitoso con código de salida `0`.
- **Próximos Pasos / Pendientes:**
  - Levantar o recargar el frontend para probar el nuevo tema oscuro y, si el usuario lo aprueba, hacer `git push` de la Fase 3 a GitHub (`Amiber74/Flow_Finanzas`).

## Fase 4 — Preparación Cloud (Neon PostgreSQL + Render + Cloudflare Pages)
- **Estado Actual:** Completado
- **Breve Descripción:** Adaptación completa del stack para desplegar en la nube gratuita con **Neon** (PostgreSQL administrado), **Render** (Web Service NestJS) y **Cloudflare Pages** (frontend Vue 3 + Vite), preservando intactos el cifrado AES-256-GCM en reposo y el modo local `.json`.
- **Decisión:**
  - Introducir la interfaz `ICollectionStorage` (`COLLECTION_STORAGE`) compartida por `JsonStorageService` y el nuevo `PostgresStorageService` (`pg` `Pool` + tabla `ff_collections` con columna `JSONB`), evitando reescribir los 11 repositorios y preservando todos los payloads cifrados (`enc:v1:...`) e índices ciegos HMAC-SHA256.
  - Mantener `GET /health` sin consulta a base de datos para no despertar innecesariamente Neon con los healthchecks de Render, y exponer `GET /health/db` para verificar conectividad real bajo demanda (`SELECT 1`).
  - Registrar listener `pool.on('error')`, habilitar `app.enableShutdownHooks()`, enlazar HTTP en `0.0.0.0`, normalizar barras finales en `CORS_ORIGIN` y `VITE_API_URL`, añadir ruta fallback en Vue Router y cabeceras `public/_headers` en Cloudflare Pages (sin `_redirects` raíz para evitar bucles infinitos).
- **Variables de Entorno (.env) requeridas:**
  - **Backend (Render):** `NODE_VERSION=22`, `DB_DRIVER=postgres`, `DATABASE_URL` (connection string Neon con `?sslmode=require`), `DATABASE_SSL` (opcional), `PG_POOL_MAX=5`, `CORS_ORIGIN` (URL de Cloudflare Pages sin barra final), `SWAGGER_ENABLED=false`, `ENCRYPTION_KEY` (64 hex chars, obligatoria fail-closed).
  - **Frontend (Cloudflare Pages):** `VITE_API_URL` (URL HTTPS del servicio Render sin `/api` final), `VITE_APP_NAME=Finanzas Flow`.
- **Features que se completaron:**
  - **Backend (`backend/`):** `ICollectionStorage`, `PostgresStorageService`, `PostgresStorageService` unit tests (`postgres-storage.service.spec.ts`), `PersistenceModule` / `FinanceRepositoriesModule` dual-driver, `GET /health/db`, `app.listen(port, '0.0.0.0')` + shutdown hooks, script de migración opcional `scripts/migrate-json-to-postgres.mjs` (`npm run db:migrate-json`) y blueprint `render.yaml`.
  - **Frontend (`frontend/`):** normalización de `VITE_API_URL` en `src/services/api.ts`, fallback de rutas en `src/router/index.ts`, cabeceras de seguridad en `public/_headers`, `engines` en `package.json` y mensaje amigable de cold start en `DashboardView.vue`.
- **Bugs que fueron encontrados por dev-tester:**
  - Ninguno. Verificación completa tras la Fase 4:
    - Backend (`npm.cmd test`): `5/5` suites y `30/30` tests en verde (`postgres-storage.service.spec.ts`, `finanzas-flow.e2e.spec.ts`, `crypto.service.spec.ts`, `health.controller.spec.ts`, `money-date.utils.spec.ts`).
    - Backend (`npm.cmd run build`): `nest build` exitoso (código `0`).
    - Frontend (`npm.cmd run build`): `check:ui` (`3/3`), `vue-tsc -b` y `vite build` (`65` módulos) exitosos (código `0`).
- **Próximos Pasos / Pendientes:**
  - Subir cambios a GitHub (con autorización del usuario), crear proyecto en Neon, desplegar `render.yaml` en Render, crear proyecto Cloudflare Pages apuntando a `frontend/dist` y completar `CORS_ORIGIN` + `VITE_API_URL`.

## Fase 5 — Autenticación de Usuario, Cambio de Contraseña y Revocación de Sesiones
- **Estado Actual:** Completado
- **Breve Descripción:** Protección global de todos los endpoints `/api/*` mediante login de usuario, contraseña inicial temporal sembrada al arranque, cambio obligatorio sugerido de contraseña y revocación inmediata de sesiones por `tokenVersion`.
- **Decisión:**
  - Usar hashing `scrypt:v1:...` con sal aleatoria y `timingSafeEqual` junto a cifrado AES-256-GCM de `username` y blind index HMAC-SHA256 en la colección `users.json` (`ff_collections` en Neon).
  - Firmar JWT HS256 nativos con `node:crypto` usando `JWT_SECRET` o subclave derivada HKDF (`CryptoService.deriveSubkey('auth-session-token:v1')`), incluyendo `tokenVersion` (`ver`) para invalidar al instante sesiones anteriores al cambiar contraseña o hacer `logout`.
  - Añadir rate limiting en memoria por `ip:username` (`8` fallos / `15` min → `429 Too Many Requests`) y comparación constante con hash dummy cuando el usuario no existe.
- **Variables de Entorno (.env) requeridas:** `AUTH_ADMIN_USERNAME` (`admin`), `AUTH_ADMIN_INITIAL_PASSWORD` (obligatoria cuando la colección de usuarios está vacía), `AUTH_TOKEN_TTL_HOURS` (`12`) y opcional `JWT_SECRET`.
- **Features que se completaron:**
  - **Backend (`backend/src/`):** `CryptoService.deriveSubkey`, `AuthModule` (`JsonUserRepository`, `TokenService`, `AuthService`, `AuthGuard` global vía `APP_GUARD`, `AuthController`, `@Public()` en `/health` y rutas de login), `Authorization` en CORS/Bearer Auth en Swagger, y actualización de `render.yaml`, `.env.example`, `backend/.env` local y `finanzas-flow.e2e.spec.ts`.
  - **Frontend (`frontend/src/` y `frontend/public/`):** `auth.service.ts`, `auth.store.ts`, manejo de `Bearer` token y `401` en `api.ts`, `LoginView.vue`, `ChangePasswordModal.vue`, banner y acciones en `AppShell.vue`, integración raíz en `App.vue`, más manifiesto PWA (`manifest.webmanifest`), `favicon.svg`, `apple-touch-icon.png` e íconos PNG (`192x192`, `512x512` y `512x512 maskable`) enlazados en `index.html`.
- **Bugs que fueron encontrados por dev-tester:**
  - Ninguno. Verificación completa tras la Fase 5:
    - Backend (`npm.cmd test`): `6/6` suites y `35/35` tests en verde (`auth.service.spec.ts`, `postgres-storage.service.spec.ts`, `finanzas-flow.e2e.spec.ts`, `crypto.service.spec.ts`, `health.controller.spec.ts`, `money-date.utils.spec.ts`).
    - Backend (`npm.cmd run build`): `nest build` exitoso (código `0`).
    - Frontend (`npm.cmd run build`): `check:ui` (`3/3`), `vue-tsc -b` y `vite build` (`71` módulos) exitosos (código `0`).
- **Próximos Pasos / Pendientes:**
  - Subir los cambios a GitHub (`origin/main`) y configurar `AUTH_ADMIN_INITIAL_PASSWORD` en Render antes del primer despliegue.

## Fase 6 — Asesor Financiero Híbrido (Gemini API + Diagnóstico y Tips Personalizados)
- **Estado Actual:** Completado
- **Breve Descripción:** Asesor financiero personal capaz de evaluar la situación real actual del usuario (saldos libres ARS/USD, ahorros, obligaciones pendientes, proyección de tarjetas a 6 meses y categorías de gasto), responder consultas y escenarios concretos ("¿puedo comprar en N cuotas?") y generar tips accionables para mejorar la salud financiera.
- **Decisión:**
  - Arquitectura híbrida con `@google/genai` (Interactions API `ai.interactions.create`, modelo por defecto `gemini-4-hydrogen` configurable por `GEMINI_MODEL`, y `store: false`) más un **motor determinístico local** (`AdvisorInsightsService`) que calcula el puntaje de salud financiera (`0–100`), genera tips priorizados y responde consultas incluso sin `GEMINI_API_KEY` o ante fallos/cuota temporal de Gemini.
  - Almacenar el historial conversacional cifrado en reposo con AES-256-GCM en `advisor-messages.json` (`ff_collections` fila `advisor-messages` en Neon, tope de 60 mensajes por usuario) y excluir toda PII antes de enviar contexto a la IA (sin CBU/CVU/Alias, dígitos de tarjetas, IDs internos ni nombre de usuario).
  - Exponer vista dedicada `/asesor` (`AdvisorView.vue`) con renderizado estructurado libre de `v-html` y tarjeta de tip destacado en `DashboardView.vue`, manteniendo limpios los 5 slots de navegación inferior móvil.
- **Variables de Entorno (.env) requeridas:** Opcionales en `backend`: `GEMINI_API_KEY` (clave gratuita de Google AI Studio) y `GEMINI_MODEL` (`gemini-4-hydrogen` por defecto).
- **Features que se completaron:**
  - **Backend (`backend/src/advisor/`):** `AdvisorModule`, `JsonAdvisorMessageRepository` (`ICollectionStorage` + `CryptoService`), `AdvisorInsightsService` (diagnóstico 0–100, tips priorizados y simulador local de cuotas/ahorro/tarjetas), `GeminiAdvisorClient`, `AdvisorService` y `AdvisorController` (`GET /api/advisor/overview`, `POST /api/advisor/chat`, `DELETE /api/advisor/messages`), integrados en `AppModule`, `app.setup.ts`, `backend/.env.example`, `backend/render.yaml`, `advisor.service.spec.ts` y `finanzas-flow.e2e.spec.ts`.
  - **Frontend (`frontend/src/`):** tipos de asesor en `types/finance.ts`, `advisor.service.ts`, estado y sincronización en `finance.store.ts`, íconos `sparkles`/`send` en `AppIcon.vue`, ruta `/asesor`, accesos en `AppShell.vue`, tarjeta de tip destacado en `DashboardView.vue` y vista completa `AdvisorView.vue`.
- **Bugs que fueron encontrados por dev-tester:**
  - Se corrigieron dos propiedades de timestamp faltantes (`createdAt`/`updatedAt`) en el fixture unitario `advisor.service.spec.ts` durante las pruebas iniciales; todas las suites y builds posteriores pasaron sin fallos.
- **Próximos Pasos / Pendientes:**
  - Configurar `GEMINI_API_KEY` en Render (y opcionalmente en `backend/.env`) si se desea habilitar respuestas generativas con Gemini además del motor financiero local, y subir la Fase 6 a GitHub (`origin/main`) previa confirmación del usuario.
