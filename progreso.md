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
