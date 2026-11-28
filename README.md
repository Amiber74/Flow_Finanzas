# Project Template (NestJS + Vue 3 + Vite)

Plantilla base reutilizable para nuevos proyectos web full-stack con arquitectura desacoplada, Patrón Repository (`.json` por defecto), encriptación obligatoria de datos sensibles (`SecurityModule` / `CryptoService`), Swagger, Tailwind CSS, Pinia, Vue Router y un flujo de trabajo asistido por skills en `.agents/skills/`.

## Estructura

```text
Template/
├── .agents/skills/       # Skills genéricas (Orquestador, Planner, UI/UX Designer, Programmer, Tester)
├── backend/              # API REST con NestJS 10 + Swagger + Repository Pattern (.json) + Dockerfile
├── frontend/             # SPA con Vue 3 + Vite + TypeScript + Tailwind CSS + Pinia + Router + Nginx Dockerfile
├── scripts/
│   └── assign-ports.mjs  # Asignación automática de puertos desde ../ports.json
├── docker-compose.yml    # Stack parametrizado para correr múltiples proyectos en simultáneo
├── .env.docker.example   # Variables base de Docker Compose
├── progreso.md           # Registro vivo de fases, decisiones y bugs
└── reglas_negocio.md     # Reglas de negocio específicas de cada nuevo proyecto
```

## Cómo iniciar un nuevo proyecto desde este Template

### Opción A — Recomendada (automática con asignación de puertos)

Desde la carpeta raíz `Antigravity/`, ejecutá:

```bash
node ports-manager.mjs create MiNuevoProyecto
# Con nombre legible y puerto opcional para base de datos:
node ports-manager.mjs create MiNuevoProyecto --app-name "Mi Nuevo Proyecto" --with-db
```

Esto copia `Template/` a `MiNuevoProyecto/` (omitiendo `node_modules/` y artefactos de build), reserva puertos libres en `../ports.json`, genera una `ENCRYPTION_KEY` única para el proyecto y configura automáticamente `.env`, `.env.docker.example`, `backend/.env`, `frontend/.env`, `package.json`, `index.html` y `health`.

### Opción B — Copia manual

1. Copia la carpeta `Template` con el nombre de tu nuevo proyecto.
2. Dentro de la carpeta del proyecto nuevo, ejecutá:
```bash
node scripts/assign-ports.mjs
```
3. Completa `reglas_negocio.md` con los requerimientos del nuevo proyecto.

## Gestión centralizada de puertos (`../ports.json`)

El registro `../ports.json` controla los puertos asignados a cada proyecto para evitar colisiones al levantar varios proyectos a la vez:

```bash
# Desde la carpeta raíz Antigravity/
node ports-manager.mjs list              # Ver tabla de proyectos y puertos asignados
node ports-manager.mjs list --check-os   # Ver además qué puertos están escuchando en el host
node ports-manager.mjs next --with-db    # Consultar los próximos puertos libres disponibles
node ports-manager.mjs check             # Auditar colisiones, desfases en .env o proyectos sin registrar
node ports-manager.mjs release MiProyecto # Liberar puertos de un proyecto eliminado
```

## Ejecución con Docker (simultánea entre proyectos)

Cada proyecto generado usa su propio `COMPOSE_PROJECT_NAME`, `FRONTEND_PORT` y `BACKEND_PORT` en `.env`, por lo que podés levantar varios proyectos en paralelo sin conflictos:

```bash
docker compose up --build -d
```

- **App (Nginx + SPA + Proxy `/api`):** `http://localhost:<FRONTEND_PORT>`
- **API directa (opcional):** `http://localhost:<BACKEND_PORT>`
- **Healthcheck:** `http://localhost:<FRONTEND_PORT>/health`

Los archivos `.json` de datos persisten en `./backend/data` montada como volumen en `/app/data`.

## Desarrollo local (sin Docker)

Instala dependencias y levanta ambos servidores con los puertos asignados en `backend/.env` y `frontend/.env`:

### Backend (NestJS)
```bash
cd backend
npm install
npm run start:dev
```
- API: `http://localhost:<PORT>`
- Swagger UI: `http://localhost:<PORT>/api/docs`
- Healthcheck: `http://localhost:<PORT>/health`

### Frontend (Vue 3 + Vite)
```bash
cd frontend
npm install
npm run dev
```
- App: `http://localhost:<VITE_PORT>`

## Seguridad y Encriptación de Datos Sensibles

Este template exige por diseño que **todos los datos sensibles de los usuarios se almacenen encriptados** (nunca en texto plano en `backend/data/*.json`, bases de datos, logs ni almacenamiento del navegador).

- **`SecurityModule` (`CryptoService` en `backend/src/common/security/crypto.service.ts`):**
  - **Cifrado autenticado en reposo (`encrypt` / `decrypt`, `encryptFields` / `decryptFields`):** usa **AES-256-GCM** con IV aleatorio de 96 bits por operación (`enc:v1:...`) y comportamiento *fail-closed* si falta `ENCRYPTION_KEY`.
  - **Hashing de contraseñas y credenciales (`hashSecret` / `verifySecret`):** usa **`scrypt`** con sal aleatoria de 16 bytes (`scrypt:v1:...`) y comparación en tiempo constante (`timingSafeEqual`).
  - **Búsquedas exactas sin texto plano (`createBlindIndex`):** genera índices ciegos con **HMAC-SHA256** sobre una subclave derivada vía HKDF.
  - **Enmascaramiento en API/UI (`maskSensitive`):** oculta los valores sensibles dejando solo los últimos dígitos visibles cuando corresponda (`••••1234`).
- **Configuración de `ENCRYPTION_KEY`:**
  - Debe ser una clave hexadecimal de 32 bytes (64 caracteres hex).
  - `node ports-manager.mjs create` y `node scripts/assign-ports.mjs` generan automáticamente una clave única por proyecto en `.env` y `backend/.env` (si ya existe, la preservan para no invalidar datos cifrados).
  - Si necesitás generar una manualmente: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
  - **Nunca** versionar `.env` ni `ENCRYPTION_KEY`, ni exponerla en el frontend (no usar prefijo `VITE_`).

## Optimización de Tokens (Antigravity)
- **Una tarea = una conversación nueva (`Ctrl+N`):** Evita arrastrar historial largo entre features o bugs distintos. Si una sesión crece mucho, usá `/compact`.
- **Contexto quirúrgico (`@`):** Mencioná archivos o símbolos puntuales (ej. `@backend/src/health/health.controller.ts`) en vez de pedir revisar todo el proyecto.
- **Modo según complejidad:** Usá modelos livianos/rápidos para cambios simples (estilos, textos, refactors chicos) y planificación profunda solo para arquitectura o debugging complejo.
- **Exclusiones y reglas:** `.antigravityignore` excluye `node_modules/`, `dist/`, lockfiles y binarios; `.agents/rules/token-optimization.md` mantiene respuestas concisas y ediciones puntuales sin romper el *Prompt Caching*.

