# Finanzas Flow

Aplicación web/mobile-first de gestión financiera personal proactiva centrada en ciclos de sueldo (**"Pay Yourself First"**). Permite gestionar cuentas y billeteras en **ARS** y **USD** de forma estrictamente separada, proyectar obligaciones fijas y cuotas de tarjetas de crédito, separar ahorro (incluyendo dolarización directa `ARS → USD`), registrar gastos diarios en ≤ 3 clics y consultar un asesor financiero híbrido.

## Estructura del Proyecto

```text
Finanzas Flow/
├── .agents/                    # Reglas, plantilla MCP y 7 skills modulares (SKILL.md + references/)
├── backend/                    # API REST NestJS 10 + Swagger + Repository Pattern (JSON / PostgreSQL-Neon) + Dockerfile
├── docs/
│   ├── adr/                    # Decisiones de arquitectura (ADR-0001 persistencia dual)
│   ├── archive/                # Histórico detallado de fases cerradas (fases 0–5)
│   ├── design-references/      # Moodboard local opcional para ui-ux-designer
│   └── specs/                  # Especificaciones técnicas por feature
├── frontend/                   # SPA Vue 3 + Vite + TypeScript + Tailwind CSS v4 + Pinia + Vue Router + PWA + Nginx
├── scripts/
│   ├── assign-ports.mjs        # Asignación automática de puertos y ENCRYPTION_KEY desde ../ports.json
│   └── check-push-safety.mjs   # Auditoría pre-push de secretos, .env*.example, .gitignore y .agents/mcp_config.json
├── CONTEXT.md                  # Brief funcional y reglas de producto originales
├── DESIGN.md                   # Sistema de diseño Obsidian Fintech y tokens Tailwind v4
├── docker-compose.yml          # Stack parametrizado backend + frontend
├── .env.docker.example         # Variables base para Docker Compose (sin valores sensibles)
├── package.json                # Scripts raíz (check, safety-check, check:ui, build, test:backend)
├── progreso.md                 # Registro vivo de fases activas, repositorio GitHub y pendientes
└── reglas_negocio.md           # Contrato formal de dominio, fórmulas y matriz de cifrado
```

## Capacidades Principales

- **Multi-moneda estricta (`ARS` y `USD`):** Cuentas (`BANK`, `VIRTUAL_WALLET`, `CASH`, `SAVINGS`), transferencias internas, cambio de divisa vinculado sin inflar ingresos ni gastos y **Saldo Libre Real** separado por moneda frente al **Dinero Físico Total**.
- **Ciclos de sueldo e idempotencia (`PayCycle`):** Apertura con cobro de sueldo, clonado idempotente de plantillas fijas (`RecurringExpense`), pago real vs estimado, ingresos extras y cierre con elección explícita (`ROLLOVER` o `SWEEP_TO_SAVINGS`).
- **Tarjetas de crédito y proyección futura:** Imputación automática por día de cierre (con override manual), compras en cuotas, 1 pago y suscripciones, resumen mensual, pago de resumen y proyección de 6 a 12 meses.
- **Ahorro y categorías personalizables:** Reglas `FIXED` o `PERCENTAGE`, separación directa o con conversión `ARS → USD`, y categorías configurables (`EXPENSE`, `INCOME`, `BOTH`) con creación rápida inline.
- **Asesor Financiero Híbrido (`/asesor`):** Motor determinístico local de puntaje de salud financiera (`0–100`), tips accionables y simulación de cuotas, complementado opcionalmente por `@google/genai` (`GEMINI_API_KEY`, `store: false`, sin enviar PII).
- **Seguridad y Autenticación:** Login con `scrypt:v1:...`, tokens JWT HS256 revocables por `tokenVersion`, rate limiting por `ip:username`, `ValidationPipe` estricto y cifrado en reposo **AES-256-GCM** + índices ciegos **HMAC-SHA256** (`CryptoService`) con comportamiento *fail-closed*.

## Verificación Rápida (Raíz)

```bash
npm run safety-check   # Audita secretos, .env*.example, .gitignore y ausencia de .agents/mcp_config.json
npm run check          # Ejecuta safety-check + build backend + tests Jest + check:ui + build frontend
```

*(En Windows PowerShell usá `npm.cmd run check` y `npm.cmd run safety-check`.)*

## Desarrollo Local (sin Docker)

Configurá `backend/.env` (desde `backend/.env.example`) y `frontend/.env` (desde `frontend/.env.example`), asegurando una `ENCRYPTION_KEY` de 64 caracteres hexadecimales y `AUTH_ADMIN_INITIAL_PASSWORD` si aún no existe `backend/data/users.json`.

### Backend (NestJS)
```bash
cd backend
npm install
npm run start:dev
```
- API: `http://localhost:3003`
- Swagger UI (si `SWAGGER_ENABLED=true`): `http://localhost:3003/api/docs`
- Healthcheck básico: `http://localhost:3003/health`
- Healthcheck de almacenamiento (`JSON` o `PostgreSQL/Neon`): `http://localhost:3003/health/db`

### Frontend (Vue 3 + Vite)
```bash
cd frontend
npm install
npm run dev
```
- App: `http://localhost:5175`

## Ejecución con Docker

```bash
cp .env.docker.example .env
# Completar ENCRYPTION_KEY y AUTH_ADMIN_INITIAL_PASSWORD en .env
docker compose up --build -d
```

- **App (Nginx + SPA + Proxy `/api`):** `http://localhost:8081`
- **API directa:** `http://localhost:3003`
- Los datos locales (`DB_DRIVER=json`) persisten en `./backend/data`.

## Despliegue Cloud y Base de Datos Dual (`JSON` / `PostgreSQL Neon`)

El backend desacopla la persistencia detrás de `ICollectionStorage` (ver [ADR-0001](docs/adr/0001-persistencia-dual-json-postgres.md)):
- **`DB_DRIVER=json`:** almacenamiento local atómico en `backend/data/*.json` para desarrollo y pruebas.
- **`DB_DRIVER=postgres` (o `neon`):** `PostgresStorageService` persiste las colecciones cifradas en la tabla `ff_collections` (`JSONB`) con TLS y `enableChannelBinding` automático cuando `DATABASE_URL` incluye `channel_binding=require|prefer`.
- **Migración opcional desde JSON local:** `npm --prefix backend run db:migrate-json`.
- **Blueprints y hosting:** `backend/render.yaml` para Render (API Node 22) y `frontend/public/_headers` para Cloudflare Pages (`frontend/dist`).

## Seguridad y Cifrado de Datos Sensibles

- **`CryptoService` (`backend/src/common/security/crypto.service.ts`):**
  - **AES-256-GCM (`enc:v1:...`):** cifrado autenticado en reposo con IV aleatorio único sobre saldos, identificadores (CBU/CVU/Alias), últimos 4 dígitos y límites de tarjetas, cuotas, obligaciones, ahorros, ciclos, movimientos y mensajes del asesor.
  - **`scrypt` + `timingSafeEqual` (`scrypt:v1:...`):** hashing unidireccional de contraseñas.
  - **Blind Index (`HMAC-SHA256` vía HKDF):** búsquedas exactas de `username` e `identifier` sin texto plano.
  - **Enmascaramiento:** exposición segura en API y UI (`••••1234`), sin almacenar secretos ni saldos en `localStorage` ni en `VITE_*`.
- **Generar `ENCRYPTION_KEY`:** `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

## Integración con GitHub (MCP)

Este proyecto utiliza la skill `.agents/skills/github-sync/SKILL.md` y la regla `.agents/rules/github-mcp.md` para sincronización segura con `Amiber74/Flow_Finanzas`:
- La configuración activa del servidor MCP `github` debe vivir únicamente en `~/.gemini/config/mcp_config.json` (referencia portable sin secretos en `.agents/mcp_config.example.json`).
- `.agents/mcp_config.json`, `.env`, `backend/.env`, `frontend/.env` y `backend/data/*.json` están bloqueados en `.gitignore`, `.antigravityignore` y `scripts/check-push-safety.mjs`.
