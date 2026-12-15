# Flujo de Git, Commits y Limitaciones del MCP (`github-sync`)

## Formato de Commits (Conventional Commits)
Usa mensajes claros e imperativos con prefijo estándar:
- `feat:` nueva funcionalidad o módulo
- `fix:` corrección de bug
- `docs:` documentación (`CONTEXT.md`, `DESIGN.md`, `docs/specs/`, `README.md`, `progreso.md`)
- `style:` ajustes visuales o de formato sin cambio de lógica
- `refactor:` reorganización interna sin cambiar comportamiento
- `test:` agregado o mejora de pruebas
- `chore:` configuración, dependencias o mantenimiento

## Ramas vs Push Directo
- **Push directo a `main`:** válido en Fase 0 (arranque inicial) o iteraciones pequeñas ya aprobadas por `dev-tester`.
- **Feature Branch + Pull Request:** recomendado para features grandes, cambios estructurales o riesgosos:
  1. Crea la rama `feat/<slug>` con `create_branch`.
  2. Sube los archivos con `push_files` sobre `feat/<slug>`.
  3. Abre el PR hacia `main` con `create_pull_request` resumiendo cambios y validaciones de `dev-tester`.

## Limitaciones de `push_files` (Binarios y Borrados)
- La herramienta `push_files` del servidor MCP `github` **solo crea o actualiza archivos de texto UTF-8**; no elimina archivos borrados ni sube binarios.
- Las capturas locales en `docs/design-references/` (`*.png`, `*.jpg`, `*.webp`) se habilitan en `.antigravityignore` para lectura de `ui-ux-designer`, pero deben omitirse de `push_files` (sí se versiona `docs/design-references/notas.md` y `README.md`).
- Si la iteración eliminó archivos o el usuario quiere subir imágenes binarias/capturas de referencia, indícale ejecutar con `git` local:
  ```bash
  git add -A
  git commit -m "chore: sincronizar binarios y archivos eliminados"
  git push origin main
  ```
