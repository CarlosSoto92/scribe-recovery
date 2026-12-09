# Contrato `rulepack.v1`

Formato JSON declarativo que separa las reglas de dominio del motor genérico de Scribe/Recovery v2 (Decisión 22).

## Campos de nivel superior

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| `schema_version` | `"rulepack.v1"` | Sí | Versión exacta del formato de paquete. |
| `doc_type` | `string` (ID) | Sí | Identificador estable del tipo de documento (p. ej. `reporte_8d`). |
| `label` | `string` | Sí | Nombre legible del tipo de documento. |
| `status` | `"provisional" \| "confirmed" \| "retired"` | Sí | Estado de validación con el dueño del dominio. |
| `synthetic` | `boolean` | Sí | Debe ser `true` para paquetes sintéticos/ficticios en el repo público. |
| `rules` | `RuleSpec[]` (no vacío) | Sí | Lista de reglas deterministas verificables en texto. |

## Estructura de cada regla (`RuleSpec`)

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| `rule_type` | `string` (ID) | Sí | Identificador único dentro del paquete. |
| `rule_ref` | `string` | Sí | Código de referencia auditable (p. ej. `8D-D3-01`). |
| `description` | `string` | Sí | Descripción legible de la regla. |
| `keywords` | `string[]` (no vacío) | Sí | Palabras clave usadas por el chat en modo sin modelo para identificar la regla. |
| `checks` | `RuleCheck[]` (no vacío) | Sí | Lista de verificaciones deterministas. |

## Estructura de cada check (`RuleCheck`)

- `kind`: `"required_pattern"` (el texto debe coincidir con la expresión regular) o `"forbidden_phrase"` (el texto NO debe contenerla, sin distinguir mayúsculas/minúsculas).
- `pattern`: `string` no vacío y compilable como expresión regular válida (`RegExp`).
