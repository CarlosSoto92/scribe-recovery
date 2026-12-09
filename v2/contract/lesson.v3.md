# Contrato `lesson.v3`

Esquema canónico de lecciones gobernadas y auditables para Scribe/Recovery v2 (alineado con la sección 5 de `docs/v2/SPEC.md`).

## Campos

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| `schema_version` | `"lesson.v3"` | Sí | Versión exacta del contrato. |
| `lesson_id` | `string` (ID) | Sí | Identificador estable (`[A-Za-z0-9][A-Za-z0-9_.:-]*`). |
| `version` | `integer >= 1` | Sí | Versión monolítica append-only (`1` en `proposed`, `+1` en cada transición). |
| `doc_type` | `string` (ID) | Sí | Tipo de documento objetivo (p. ej. `reporte_8d`). Debe coincidir con `source.doc_type`. |
| `rule_type` | `string` (ID) | Sí | Identificador de la regla dentro del `rulepack.v1`. |
| `rule_ref` | `string` | Sí | Código de referencia auditable (p. ej. `8D-D4-01`). |
| `trigger` | `string` | Sí | Condición o hallazgo que dispara la regla. |
| `rule` | `string` | Sí | Instrucción concreta que se aplica al documento cuando está aprobada. |
| `source` | `object` | Sí | Origen de la lección: `{ doc_type, document_id, chat_message_id }`. Inmutable entre versiones. |
| `state` | `"proposed" \| "approved" \| "rejected" \| "retired"` | Sí | Estado del ciclo de vida. |
| `reviewed_by` | `string \| null` | Sí | Persona revisora. `null` en `proposed`; obligatorio en `approved`, `rejected` y `retired`. |
| `approved_by` | `string \| null` | Sí | Persona aprobadora. Obligatorio **solo** en `approved`; `null` en `proposed`, `rejected` y `retired`. |
| `reviewed_at` | `string (UTC ISO-8601) \| null` | Sí | Timestamp UTC de revisión. `null` en `proposed`; obligatorio en `approved`, `rejected` y `retired`. |
| `reason` | `string \| null` | Sí | Motivo auditable de la decisión. `null` en `proposed`; obligatorio en `approved`, `rejected` y `retired`. |
| `created_at` | `string (UTC ISO-8601)` | Sí | Timestamp UTC de creación de la lección. Inmutable entre versiones. |

## Máquina de estados (append-only)

Transiciones válidas:
- `proposed` → `approved` (`version + 1`, requiere `reviewed_by`, `approved_by`, `reviewed_at`, `reason`)
- `proposed` → `rejected` (`version + 1`, requiere `reviewed_by`, `reviewed_at`, `reason`; `approved_by: null`)
- `approved` → `retired` (`version + 1`, requiere `reviewed_by`, `reviewed_at`, `reason`; `approved_by: null`)

Reglas de inmutabilidad:
- No existen `UPDATE` ni `DELETE`; cada transición produce un registro nuevo con `version = previous.version + 1`.
- Entre versiones de un mismo `lesson_id`, permanecen idénticos: `lesson_id`, `doc_type`, `rule_type`, `rule_ref`, `trigger`, `rule`, `source` y `created_at`.
- Solo las lecciones cuya versión más reciente tiene `state === "approved"` entran al writer y al generador de `SKILL.md`.
