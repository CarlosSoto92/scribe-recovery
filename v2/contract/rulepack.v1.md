# Contrato `rulepack.v1`

Formato JSON declarativo que separa las reglas de dominio del motor genérico de Scribe/Recovery v2 (Decisiones 22 y 24).

## Campos de nivel superior

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| `schema_version` | `"rulepack.v1"` | Sí | Versión exacta del formato de paquete. |
| `doc_type` | `string` (ID) | Sí | Identificador estable del tipo de documento (p. ej. `rnc_calidad`, `reporte_8d`). |
| `label` | `string` | Sí | Nombre legible del tipo de documento. |
| `status` | `"provisional" \| "confirmed" \| "confirmado_por_calidad" \| "retired"` | Sí | Estado de validación con el dueño del dominio. |
| `synthetic` | `boolean` | Sí | Debe ser `true` para paquetes sintéticos/ficticios en el repo público. |
| `rules` | `RuleSpec[]` (no vacío) | Sí | Lista de reglas deterministas verificables en texto. |
| `closure_gate` | `ClosureGate` | No | Compuerta opcional de cierre: bloquea el cierre si el documento declara cierre sin evidencia objetiva de eficacia. Un paquete sin `closure_gate` sigue siendo válido. |

## Estructura de cada regla (`RuleSpec`)

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| `rule_type` | `string` (ID) | Sí | Identificador único dentro del paquete. |
| `rule_ref` | `string` | Sí | Código de referencia auditable (p. ej. `RNC-DOC-01`). |
| `description` | `string` | Sí | Descripción legible de la regla. |
| `keywords` | `string[]` (no vacío) | Sí | Palabras clave usadas por el chat en modo sin modelo para identificar la regla. |
| `checks` | `RuleCheck[]` (no vacío) | Sí | Lista de verificaciones deterministas. |

## Estructura de cada check (`RuleCheck`)

- `kind`: `"required_pattern"` (el texto debe coincidir con la expresión regular) o `"forbidden_phrase"` (el texto NO debe contenerla, sin distinguir mayúsculas/minúsculas).
- `pattern`: `string` no vacío y compilable como expresión regular válida (`RegExp`).

## Estructura opcional de `closure_gate` (`ClosureGate`)

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| `closed_pattern` | `string` (RegExp) | Sí | Patrón que indica que el documento intenta declararse cerrado (p. ej. `Estado: Cerrada`). |
| `required_patterns` | `string[]` (RegExp[], no vacío) | Sí | Evidencias obligatorias para permitir el cierre (p. ej. validación de eficacia con PPM/gráfica de control y fecha). |
| `message` | `string` | Sí | Mensaje explicado por el checker cuando el cierre queda bloqueado (`closure: "blocked"`). |
