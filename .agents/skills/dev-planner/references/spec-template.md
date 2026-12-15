# Spec: [Nombre de la Feature]

> Generada por `dev-planner` en `docs/specs/<slug>.md`. Fuente de implementación para `dev-programmer` y base de validación para `dev-tester`.

## 1. Objetivo y Trazabilidad
- **Problema / Dolor de `CONTEXT.md` que resuelve:** [Completar]
- **Reglas de `reglas_negocio.md` cubiertas:** [Completar]
- **Alcance / Fuera de alcance:** [Completar]

## 2. Entidades, Reglas de Dominio y Estados
- **Entidades e interfaces de repositorio (`IXxxRepository`):** [Campos, tipos, invariantes]
- **Máquina de estados (si aplica):** [Ej. `PENDIENTE` → `CONFIRMADO` | `CANCELADO`; estados terminales inmutables]
- **Política de borrado:** [Baja lógica `archived: true` vs borrado físico + integridad referencial]

## 3. Matriz de Datos Sensibles (Obligatoria)
| Campo | Entidad | Mecanismo (`AES-256-GCM` / `scrypt` / `Blind Index`) | Exposición en DTO de salida |
|---|---|---|---|
| [Ej. `customerPhone`] | `Order` | `AES-256-GCM` + `Blind Index` (`phoneIndex`) | Enmascarado `••••1234` o omitido |

## 4. Datos Semilla Iniciales (Seeds desde `CONTEXT.md`)
- [Listar categorías, productos, precios reales, horarios o configuraciones iniciales que deben cargarse si la colección está vacía para que la demo sea fiel al cliente]

## 5. Contratos de API REST (Swagger)
| Método | Ruta | Auth / Rol | DTO Entrada (validaciones) | DTO Salida | Códigos HTTP |
|---|---|---|---|---|---|
| `POST` | `/api/...` | Público / Admin | `CreateXxxDto` | `XxxResponseDto` | `201, 400, 409` |

## 6. Frontend Afectado (`DESIGN.md`)
- **Vistas / Features (`src/features/` o `src/views/`):** [Rutas y componentes]
- **Stores (`Pinia`) y Servicios (`src/services/`):** [Acciones y endpoints]
- **Estados de UI requeridos:** Loading (skeletons), Empty, Error, Success y comportamiento Mobile/Desktop según `DESIGN.md`.

## 7. Criterios de Aceptación (`Given / When / Then`)
1. **Dado** [contexto], **cuando** [acción], **entonces** [resultado verificable por `dev-tester`].
2. **Dado** [caso borde o regla de negocio], **cuando** [acción inválida], **entonces** [error HTTP/UI esperado].

## 8. Variables `.env` y Plan de Tareas
- **Variables `.env` nuevas (si aplica):** [Mantener `.env.example` sin valores reales]
- **Orden de tareas:** 1) Contrato/DTOs/Repo → 2) Servicio + `CryptoService` + Seed + Tests → 3) Controlador + Swagger → 4) Frontend + Estados UI.
