# Reporte de QA (`dev-tester`)

- **Dictamen:** `APROBADO` | `CON BUGS`
- **Alcance validado:** [Feature / Fase / Spec en `docs/specs/`]

## Verificaciones Ejecutadas
- **Backend (`npm test` / `npm run build` / `supertest`):** [Resultado y cantidad de tests]
- **Frontend (`npm run build`):** [Resultado `vue-tsc` + `vite build`]
- **Inspección en Navegador (`1440x900` y `390x844`):** [Consola, red, responsive y fidelidad a `DESIGN.md`]
- **Auditoría de Seguridad y Cifrado (`enc:v1:` / `scrypt:v1:`):** [Resultado]

## Bugs Detectados (si aplica; registrar en `progreso.md`)
| ID | Severidad | Área | Archivo probable |
|---|---|---|---|
| `BUG-01` | `Crítica` \| `Alta` \| `Media` \| `Baja` | `Backend` \| `Frontend` \| `Seguridad` \| `UI/UX` | `ruta/archivo.ts` |

### Detalle por Bug (`BUG-XX`)
- **Pasos para reproducir:** 1. ... 2. ...
- **Esperado:** [Según `CONTEXT.md` / `reglas_negocio.md` / `DESIGN.md`]
- **Real:** [Comportamiento observado]
- **Evidencia:** [Mensaje de error, respuesta HTTP o captura en navegador]
