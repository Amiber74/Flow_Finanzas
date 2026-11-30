# Reglas de Negocio — Finanzas Flow

> Fuente de verdad del dominio para `dev-orchestrator`, `dev-planner`, `ui-ux-designer`, `dev-programmer` y `dev-tester`. Derivado de `CONTEXT.md`.

## 1. Objetivo del Proyecto
- **Nombre del proyecto:** Finanzas Flow
- **Descripción breve:** Aplicación web/mobile-first de gestión financiera personal proactiva centrada en ciclos de sueldo ("Pay Yourself First"). Al cobrar el sueldo, abre un ciclo mensual, proyecta obligaciones fijas y cuotas de tarjetas de crédito, separa el ahorro inmediato y calcula en tiempo real el **Saldo Libre Real** separado por moneda (`ARS` y `USD`).
- **Público objetivo / Usuarios:** Personas que cobran ingresos mensuales (en ARS y/o USD), administran múltiples cuentas/billeteras y tarjetas de crédito en cuotas, y necesitan claridad inmediata sobre cuánto dinero pueden gastar realmente sin comprometer facturas futuras ni su meta de ahorro.

## 2. Entidades Principales y Reglas de Dominio

### 2.1. Monedas y Precisión
- Monedas soportadas: `ARS` y `USD` de forma nativa y estrictamente separada. **Prohibido mezclar o sumar saldos de distintas monedas automáticamente.**
- Todo cálculo monetario se redondea a 2 decimales (`roundMoney`).
- Fechas ISO (`YYYY-MM-DD`) y períodos (`YYYY-MM`) se operan de forma determinista por componentes calendario sin desfasajes de zona horaria.

### 2.2. Cuentas (`Account`)
- **Campos:** `id`, `name`, `type` (`BANK | VIRTUAL_WALLET | CASH | SAVINGS`), `currency` (`ARS | USD`), `balance` (>= 0), `identifier` (CBU/CVU/Alias opcional, cifrado en reposo), `identifierBlindIndex` (HMAC-SHA256), `isActive`, `createdAt`, `updatedAt`.
- **Invariantes:**
  - Toda operación monetaria especifica cuenta origen/destino en la misma moneda (salvo Cambio de Divisa `ARS <-> USD`).
  - No se permiten saldos negativos en débitos, pagos, transferencias ni gastos en cuenta.
  - **Baja lógica:** `DELETE /api/accounts/:id` desactiva la cuenta (`isActive = false`) únicamente si su `balance === 0` (`409 Conflict` en caso contrario).

### 2.3. Tarjetas de Crédito y Motor de Cuotas (`CreditCard`, `InstallmentPlan`, `CardStatementPayment`)
- **`CreditCard`:** `id`, `name`, `brand` (`VISA | MASTERCARD | AMEX | OTHER`), `lastFourDigits` (4 dígitos cifrados), `closingDay` (1..31), `dueDay` (1..31), `creditLimitArs`, `creditLimitUsd`, `isActive`, `createdAt`, `updatedAt`.
  - **Baja lógica:** `DELETE` desactiva la tarjeta; rechaza con `409 Conflict` si posee planes de cuotas o suscripciones activas con proyección vigente/futura.
- **`InstallmentPlan`:** `id`, `creditCardId`, `planType` (`INSTALLMENTS | SINGLE_PAYMENT | SUBSCRIPTION`), `description`, `category`, `currency` (`ARS | USD`), `purchaseDate` (`YYYY-MM-DD`), `totalAmount`, `installmentAmount`, `totalInstallments` (>= 1), `firstBillingPeriod` (`YYYY-MM`), `firstBillingPeriodOverride` (opcional), `endBillingPeriod` (opcional para suscripciones), `isActive`, `createdAt`, `updatedAt`.
  - **Regla de Imputación Automática:** Compara el día de `purchaseDate` con `effectiveClosingDay = Math.min(closingDay, daysInMonth(year, month))`.
    - Si `day <= effectiveClosingDay` → `firstBillingPeriod` es el período `YYYY-MM` de la compra.
    - Si `day > effectiveClosingDay` → `firstBillingPeriod` es el mes siguiente `addMonthsToPeriod(YYYY-MM, 1)` (cruzando de año correctamente, ej. diciembre 2026 → `2027-01`).
    - Si se indica `firstBillingPeriodOverride`, prevalece el período manual.
  - **Proyección por Período `P`:** Para `INSTALLMENTS` y `SINGLE_PAYMENT`, `cuotaNum = diffMonths(firstBillingPeriod, P) + 1`. Aplica si `1 <= cuotaNum <= totalInstallments`, con cuotas restantes `totalInstallments - cuotaNum` y ajuste de centavos en la última cuota para cuadrar `totalAmount`. Para `SUBSCRIPTION`, aplica si `P >= firstBillingPeriod` (y `<= endBillingPeriod` si existe) dentro del resumen de la tarjeta (sin duplicarse en `CycleObligation`).
- **`CardStatementPayment`:** Registra el pago real de un resumen (`creditCardId`, `period`, `currency`, `projectedAmount`, `paidAmount`, `accountId`, `transactionId`, `paidAt`), validando moneda coincidente y saldo suficiente.

### 2.4. Plantilla de Gastos Fijos y Obligaciones (`RecurringExpense`, `CycleObligation`)
- **`RecurringExpense`:** `id`, `description`, `category`, `currency`, `estimatedAmount` (> 0), `dueDay` (1..31), `defaultAccountId` (opcional), `isActive`, `createdAt`, `updatedAt`. Baja lógica (`isActive = false`).
- **`CycleObligation`:** `id`, `payCycleId`, `recurringExpenseId` (nullable si es puntual), `description`, `category`, `currency`, `estimatedAmount`, `paidAmount` (nullable), `dueDay`, `dueDate` (`YYYY-MM-DD`), `status` (`PENDING | PAID`), `paymentAccountId`, `transactionId`, `paidAt`.
  - Ordenadas cronológicamente por `dueDate` ascendente.
  - Al marcar `PAID`, el usuario confirma cuenta y monto real `paidAmount` (> 0), debitando la cuenta en esa moneda. Permite `unpay` en ciclo `OPEN` revirtiendo el movimiento y el saldo.

### 2.5. Ciclos de Sueldo (`PayCycle`)
- **`PayCycle`:** `id`, `period` (`YYYY-MM`, único), `status` (`OPEN | CLOSED`), `startDate`, `closedAt`, `initialRolloverArs`, `initialRolloverUsd`, `salaryAmountArs`, `salaryAmountUsd`, `salaryAccountIdArs`, `salaryAccountIdUsd`, `closeAction` (`ROLLOVER | SWEEP_TO_SAVINGS`), `closingRolloverArs`, `closingRolloverUsd`, `sweptToSavingsArs`, `sweptToSavingsUsd`, `sweepTargetAccountIdArs`, `sweepTargetAccountIdUsd`.
- **Invariantes:**
  - Solo puede existir un ciclo `OPEN` a la vez (`409 Conflict` si ya hay uno abierto) y no se permiten períodos duplicados.
  - **Idempotencia:** Actualizar datos del ciclo o ejecutar `sync-obligations` clona únicamente los `RecurringExpense` activos cuyo `id` no exista aún en las obligaciones de ese ciclo. Las cuotas de tarjetas se calculan dinámicamente en tiempo real.

### 2.6. Ahorro y Dolarización (`SavingsRule`, `SavingsAllocation`)
- **`SavingsRule`:** `id`, `name`, `currency` (moneda del aporte), `targetCurrency` (moneda de la cuenta destino), `mode` (`FIXED | PERCENTAGE`), `value` (> 0; <= 100 si `PERCENTAGE`), `sourceAccountId` (opcional, misma moneda `currency`), `targetSavingsAccountId` (cuenta activa `SAVINGS` en `ARS` o `USD`, permitiendo reglas cross-currency ej. `ARS → USD`), `isActive`. Baja lógica.
- **`SavingsAllocation`:** `id`, `payCycleId`, `savingsRuleId` (opcional), `sourceAccountId`, `targetSavingsAccountId`, `currency`, `targetCurrency`, `amount`, `targetAmount`, `exchangeRate`, `exchangeGroupId`, `transactionId`, `executedAt`.
  - Si `source.currency === target.currency`: descuenta y acredita el mismo monto con una transacción `SAVINGS_ALLOCATION`.
  - Si `source.currency !== target.currency` (ej. compra mensual de USD desde monto fijo en ARS hacia cuenta de inversión/ahorro en USD): exige `exchangeRate` o `targetAmount`, convierte atómicamente y registra dos transacciones vinculadas (`SAVINGS_ALLOCATION` en moneda origen y `CURRENCY_EXCHANGE_IN` en cuenta `SAVINGS` destino), reduciendo el `Saldo Libre Real` en la moneda origen e incrementando el ahorro físico en la moneda destino sin inflar ingresos ni gastos.

### 2.7. Categorías Personalizables (`Category`)
- **`Category`:** `id`, `name` (único case-insensitive entre activas), `scope` (`EXPENSE | INCOME | BOTH`), `color`, `isDefault`, `isActive`.
- Se auto-siembra un set inicial de categorías de gastos e ingresos únicamente cuando `categories.json` está vacío. Baja lógica (`isActive = false`).

### 2.8. Movimientos (`Transaction`)
- **Tipos:** `PRIMARY_SALARY`, `EXTRA_INCOME`, `OBLIGATION_PAYMENT`, `DAILY_EXPENSE`, `SAVINGS_ALLOCATION`, `INTERNAL_TRANSFER`, `CURRENCY_EXCHANGE_OUT`, `CURRENCY_EXCHANGE_IN`, `CARD_STATEMENT_PAYMENT`, `CYCLE_SWEEP_TO_SAVINGS`.
- Registra cuenta origen/destino, moneda, monto, descripción, fecha, `payCycleId` (opcional), `exchangeRate` y `exchangeGroupId` (para cambio de divisa).

### 2.9. Fórmula Maestra del Dashboard (por moneda `C ∈ {ARS, USD}`)
1. **Dinero Físico Total en Cuentas[C]** = Suma de `balance` de todas las cuentas activas en moneda `C` (`spendingAccountsBalance[C] + savingsAccountsBalance[C]`).
2. **Saldo Libre Real[C]** =
   `(initialRollover[C] + salaryCollected[C] + extraIncome[C] + netExchangeSpending[C]) - (netSavingsSeparated[C] + obligationsPaid[C] + obligationsPending[C] + creditCardsCycleTotal[C] + dailyCashDebitExpenses[C])`
   - `initialRollover[C]`: suma de saldos de cuentas operativas (`type !== 'SAVINGS'`) al abrir el ciclo antes del cobro de sueldo.
   - `netExchangeSpending[C]`: impacto neto en cuentas operativas por cambios de divisa `ARS <-> USD` (mantiene la trazabilidad real sin inflar ingresos ni gastos).
   - `creditCardsCycleTotal[C]`: total de cuotas/consumos/suscripciones de tarjetas proyectados para `cycle.period` (cuando un resumen fue pagado, usa el monto pagado más cualquier consumo posterior no cubierto).

## 3. Flujos Clave
1. **Pay Yourself First (Cobro de Sueldo):** Registrar cobro en cuenta sueldo → calcular `initialRollover` de cuentas operativas → acreditar sueldo → clonar plantillas fijas ordenadas por vencimiento → presentar separación rápida de ahorro → mostrar Saldo Libre Real y Dinero Físico Total.
2. **Tarjetas y Proyección Futura:** Alta de compra en cuotas o 1 pago → cálculo automático del período de imputación según `closingDay` (con opción de override manual) → vista de detalle del resumen actual + línea de tiempo proyectada de 6 a 12 meses.
3. **Gastos Diarios Ágiles (≤ 3 clics):** Monto + moneda → categoría → cuenta o tarjeta (si es tarjeta en 1 pago crea `SINGLE_PAYMENT 1/1` con imputación por cierre; si es efectivo/débito descuenta en el acto).
4. **Cambio de Divisa (`ARS <-> USD`):** Debita cuenta origen, acredita cuenta destino, registra par de movimientos enlazados con `exchangeRate`, ajustando saldos físicos y disponibilidad por moneda sin inflar ingresos ni gastos.
5. **Cierre de Ciclo:** Vista previa de remanentes operativos → elección explícita entre `ROLLOVER` (arrastrar saldo al siguiente ciclo) o `SWEEP_TO_SAVINGS` (enviar todo el remanente operativo a cuentas `SAVINGS` dejando disponible en 0 para iniciar el próximo ciclo solo con el sueldo entrante).

## 4. Identidad Visual y Experiencia de Usuario (para `ui-ux-designer`)
- **Temática / Tono:** **Obsidian Fintech** — modo oscuro de alto contraste, preciso, moderno y pensado para uso diario tanto en celular como en escritorio ("claridad antes de gastar").
- **Dispositivos prioritarios:** **Mobile-first** (navegación inferior fija con `safe-area` + botón central destacado `+ Gasto`, modales `.ff-modal-panel` con `max-height: 90dvh` y scroll vertical, vista en cards apiladas para planes en cuotas en móvil, áreas táctiles cómodas ≥ 44px, sin scroll horizontal) con adaptación fluida a **Desktop** (sidebar lateral fija + grillas bimoneda).
- **Paleta y Tipografía (`color-scheme: dark`):**
  - Fondo `#090d16`, superficies `#111827` (`.ff-card`) y `#172033` (`.ff-card-subtle`), inputs `#0d1424` (`.ff-input`), texto principal `#f8fafc` y secundario `#94a3b8`, bordes `rgba(255, 255, 255, 0.09)`.
  - Primario / ARS: Esmeralda `#10b981` (`#34d399` hover, gradiente hero `.ff-hero-ars`).
  - Acento USD: Sky Blue `#38bdf8` (`#0284c7` sólido en botones, gradiente hero `.ff-hero-usd`).
  - Estados semánticos: Éxito `#34d399`, Alerta `#fbbf24`, Peligro `#fb7185`.
  - Números monetarios siempre con `font-variant-numeric: tabular-nums`.
- **Estados de UI:** Skeleton/loading oscuros, empty states accionables (onboarding guiado para crear cuentas e iniciar el primer ciclo), error states con reintento y toasts oscuros de confirmación.

## 5. Seguridad y Protección de Datos Sensibles
> **Regla obligatoria del Template:** Todos los datos sensibles de los usuarios deben almacenarse **encriptados** en reposo (`CryptoService`, AES-256-GCM con IV aleatorio único por operación y comportamiento *fail-closed* si falta `ENCRYPTION_KEY`).

| Entidad / Archivo `.json` | Campos cifrados con AES-256-GCM | Blind Index (HMAC-SHA256) | Exposición en API / UI |
| --- | --- | --- | --- |
| `accounts.json` | `balance`, `identifier` (CBU/CVU/Alias) | `identifierBlindIndex` (búsqueda exacta sin texto plano) | `balance` numérico en DTO autenticado del dashboard; `identifier` solo como `maskedIdentifier` (`••••1234`), nunca en texto plano |
| `credit-cards.json` | `lastFourDigits`, `creditLimitArs`, `creditLimitUsd` | — | `maskedCard` (`••••1234`) |
| `installment-plans.json` | `description`, `totalAmount`, `installmentAmount` | — | DTO tipado sin exponer claves ni payloads cifrados |
| `card-statement-payments.json` | `projectedAmount`, `paidAmount` | — | DTO tipado de resumen |
| `recurring-expenses.json` | `description`, `estimatedAmount` | — | DTO tipado de plantilla |
| `savings-rules.json` | `value` | — | DTO tipado de regla |
| `savings-allocations.json` | `amount`, `targetAmount`, `exchangeRate` | — | DTO tipado de asignación |
| `pay-cycles.json` | `initialRolloverArs`, `initialRolloverUsd`, `salaryAmountArs`, `salaryAmountUsd`, `closingRolloverArs`, `closingRolloverUsd`, `sweptToSavingsArs`, `sweptToSavingsUsd` | — | DTO tipado de ciclo |
| `cycle-obligations.json` | `estimatedAmount`, `paidAmount` | — | DTO tipado de obligación |
| `transactions.json` | `amount`, `description`, `exchangeRate` | — | DTO tipado de movimiento |
| `users.json` | `username` (`enc:v1:...`), `passwordHash` (`scrypt:v1:...` unidireccional) | `usernameBlindIndex` (`HMAC-SHA256`, contexto `auth:username`) | `AuthUserDto` (nunca expone `passwordHash` ni blind index) |
| `advisor-messages.json` | `content` (`enc:v1:...`) | — | Historial conversacional autenticado solo para el `userId` propietario (hasta 60 mensajes por usuario) |

- **Controles adicionales obligatorios:**
  - Autenticación global obligatoria en `/api/*` (`AuthGuard`, excepciones explícitas con `@Public()` solo en `/health`, `/health/db`, `GET /api/auth/status` y `POST /api/auth/login`), tokens firmados **HS256** (`sub`, `ver`, `iat`, `exp`) revocables instantáneamente al incrementar `tokenVersion` (`change-password` / `logout`), y *rate limiting* por `ip:username` (`8` intentos por ventana de 15 min → `429`).
  - `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` contra Mass Assignment.
  - Nunca exponer `ENCRYPTION_KEY`, `JWT_SECRET`, `AUTH_ADMIN_INITIAL_PASSWORD` ni `GEMINI_API_KEY` en logs, errores o variables `VITE_*`.
  - Privacidad del Asesor Financiero: el contexto enviado a Gemini omitirá siempre identificadores personales (`CBU`/`CVU`/Alias, `maskedIdentifier`, dígitos de tarjetas `maskedCard`/`lastFourDigits`, `userId`, `username` e IDs internos) y utilizará `store: false` en `ai.interactions.create` para evitar retención en la nube de Google.
  - En el frontend: inputs sensibles (`identifier`, `lastFourDigits`, contraseñas) con `type="password"` y botón mostrar/ocultar; prohibido guardar saldos, identificadores o datos financieros sensibles en `localStorage`, `sessionStorage` o query params (solo el token de sesión temporal se guarda en `sessionStorage` para sobrevivir recargas de pestaña).
