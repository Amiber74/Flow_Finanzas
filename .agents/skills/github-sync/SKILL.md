---
name: github-sync
description: Gestiona la sincronización y push incremental hacia GitHub mediante el servidor MCP de GitHub desde el inicio del proyecto, auditando secretos y solicitando obligatoriamente el link del repositorio antes del primer push.
---

# GitHub Sync (MCP)

Gestiona el versionado remoto en GitHub usando el servidor MCP `github` (`@modelcontextprotocol/server-github`) de forma incremental desde la Fase 0, evitando filtrar secretos o archivos ignorados.

## Cuándo usar esta skill
- Al iniciar un proyecto nuevo creado desde `Template` (push inicial tras configurar puertos y arranque).
- Al cerrar cada fase o iteración validada por `dev-tester` y registrada por `dev-orchestrator`.
- Cuando el usuario solicite subir cambios, crear ramas o abrir Pull Requests.

## Prerrequisito del MCP `github`
- Configurado globalmente en `~/.gemini/config/mcp_config.json` (plantilla portable en `.agents/mcp_config.example.json`; en macOS/Linux usar `npx` en lugar de `npx.cmd`).
- Si las herramientas (`list_commits`, `get_file_contents`, `create_or_update_file`, `push_files`, `create_branch`, `create_pull_request`, `create_repository`) no están disponibles en otra máquina, indica cómo copiar `.agents/mcp_config.example.json` a `~/.gemini/config/mcp_config.json` con su PAT personal, sin versionar credenciales ni crear `.agents/mcp_config.json` en el repo.

## Flujo Obligatorio (Steps)

1. **Guardia y solicitud obligatoria del link del repositorio:**
   - Si la carpeta activa es `Template/`, detente y pide confirmación explícita del usuario.
   - Lee `## Repositorio GitHub` en `progreso.md` (y revisa `reglas_negocio.md`).
   - Si la URL no existe o figura `[Pendiente]`, **pide obligatoriamente al usuario el link del repositorio de GitHub** del proyecto actual (acepta URL, `.git`, SSH o `owner/repo`) y confirma la rama destino (`main` por defecto). Ofrece `create_repository` solo si el usuario aún no lo creó y lo autoriza.
   - Parsea `owner` y `repo` (nunca reutilices ni adivines repos de otro proyecto) y regístralos en `progreso.md`.

2. **Verificación remota y manejo de repositorio vacío:**
   - Consulta `list_commits` (o `get_file_contents` sobre `README.md`) para comprobar acceso y commits existentes.
   - **Repositorio vacío (0 commits):** `push_files` falla si la rama aún no existe; inicializa primero `main` creando un archivo base (ej. `.gitignore` o `README.md`) con `create_or_update_file` antes de continuar con `push_files`.

3. **Auditoría de seguridad e higiene previa al push (OBLIGATORIA):**
   - Excluye archivos ignorados, generados, locales o binarios: `.env`, `.env.local`, `.env.*.local`, `backend/.env`, `frontend/.env`, `.agents/mcp_config.json`, `backend/data/*.json`, `backend/data/*.tmp`, `bkp/`, `node_modules/`, `dist/`, `build/`, `coverage/`, `.vite/`, `.git/`, `.vscode/`, `.idea/`, `*.log`, `*.tsbuildinfo` y binarios/imágenes (`*.png`, `*.jpg`, `*.jpeg`, `*.webp`, `*.gif`, `*.ico`, `*.pdf`, `*.zip`, `*.tar.gz`, incluidas las capturas locales en `docs/design-references/`).
   - **Sí se versionan** `CONTEXT.md`, `DESIGN.md`, `reglas_negocio.md`, `docs/specs/` y `docs/adr/`, pero **audita antes del push** que `CONTEXT.md` y demás docs no incluyan credenciales privadas (PINs reales de admin, tokens, contraseñas o PII privada de terceros).
   - Confirma ausencia total de `ENCRYPTION_KEY` real, tokens (`ghp_`, `github_pat_`) o PII en texto plano, y verifica `ENCRYPTION_KEY=` vacío en `.env.docker.example`, `backend/.env.example` y `frontend/.env.example`.
   - Ejecuta `node scripts/check-push-safety.mjs` (o `npm run safety-check` / `npm.cmd run safety-check` en Windows PowerShell) para automatizar esta auditoría antes del push.

4. **Confirmación, Estrategia y Push (`references/git-workflow.md`):**
   - Antes de escribir en GitHub (salvo autorización explícita en el mismo turno), muestra `owner/repo`, rama o PR (`feat/<slug>` si aplica), mensaje en Conventional Commits y listado exacto de archivos.
   - Sube en lotes ordenados con `push_files` en Fase 0 (raíz+`.agents/`+`scripts/`+`docs/`, `backend/`, `frontend/`, omitiendo `package-lock.json` si excede payload) o solo modificados + `progreso.md` en iteraciones. Ante borrados o binarios, sigue `references/git-workflow.md`.

5. **Registro en `progreso.md`:**
   - Actualiza `## Repositorio GitHub` con URL, `owner/repo`, rama principal y fecha/resumen (o SHA) del último push.
