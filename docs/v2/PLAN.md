# Plan v2 · DevFest 2026 CDMX

Quién es quién: [EQUIPO.md](EQUIPO.md).

## Qué queremos demostrar

Scribe/Recovery llevado a un caso de Calidad en manufactura:

- Una persona de Calidad corrige un documento industrial.
- La corrección se vuelve una lección.
- La lección solo se aplica cuando esa persona la aprueba.
- Cada aprobación deja la trazabilidad que pediría una auditoría tipo ISO.

## Invariantes

1. No se modifican `docs/demo/` ni `docs/corrige/`.
2. El ciclo de vida de una lección es gobernado: `proposed` → `approved` → `rejected` o `retired`. Solo una lección `approved` por una persona entra al writer.
3. Cada lección lleva su trazabilidad: `approved_by`, `reviewed_at`, `doc_type` y `reason` o `rule_ref`.
4. La API habla HTTP/JSON limpio, con CORS, OpenAPI y ejemplos con curl, para que n8n la consuma. Marisol aprueba o rechaza con un clic (un `POST`, nunca un enlace que apruebe al abrirse).
5. Nada de prompts internos ni datos confidenciales en el repo público.

## Línea base

`python3 -m unittest discover -s experiments`: 145 pruebas. Pasan 144 y falla 1 que ya fallaba antes de v2: `test_result_numbers_come_from_the_eval_json`. El README dice «El revisor L4 revisó» y el JSON de evaluación dice «Carlos revisó». No se corrige en v2, porque arreglarlo toca la demo pública o el registro de v1.

Ninguna misión de v2 puede agregar fallas a esa línea base.

## Misiones

| # | Misión | Dueño | Revisa | Depende de | Verificación |
|---|---|---|---|---|---|
| M0 | Gobernanza v2: equipo, decisiones, plantillas | Claude | Carlos | — | Línea base sin fallas nuevas |
| M1 | Caso ISO: documento objetivo, 3 reglas y nota ficticia de ejemplo | Marisol + Carlos | Frank | — | `docs/v2/dominio/CASO.md` aprobado en el Issue |
| M2 | Contrato: esquema `lesson.v3` y OpenAPI | Claude | Frank | M0 | `docs/v2/CONTRATO.md` y su prueba de esquema |
| M3 | Motor `src/scribe_iso.py` y sus pruebas | Claude | Frank | M2; las reglas reales, de M1 | `python3 -m unittest discover -s experiments` |
| M4 | API FastAPI y almacenamiento SQLite que solo agrega, con CORS | Devin | Frank | M2 | `python3 -m unittest discover -s api` |
| M5 | Página `/review`: aprobar o rechazar con un clic | Devin | Marisol + Frank | M4 | Prueba de API y captura |
| M6 | Workflows de n8n: nota → borrador → aviso a Marisol | Fernando | Frank | M4 | Workflow exportado y curl de prueba |
| M7 | Integración en LT-01: prueba de humo de punta a punta | Claude | Carlos | M3–M6 | Guion de curl en verde y servidor apagado al final |
| M8 | Guion del demo de 3 min y ensayo | Carlos + Marisol | Equipo | M7 | Ensayo cronometrado |

```mermaid
flowchart LR
    M0 --> M2 --> M3 --> M7
    M1 -.->|reglas reales| M3
    M2 --> M4 --> M5 --> M7
    M4 --> M6 --> M7
    M7 --> M8
```

M1 corre en paralelo desde el inicio. M3 no implementa reglas de dominio hasta que M1 se cierre: mientras tanto usa reglas de relleno, marcadas como tales.

## Cómo se arma la API

- **Contrato primero (M2).** Así Devin, Fernando y Claude trabajan en paralelo contra lo mismo.
- **El motor nuevo vive al lado del de v1.** `src/scribe_iso.py` reusa `src/scribe_editorial.py` (compuerta, ids estables, JSON estricto), igual que `src/scribe_b2b.py`, y no lo modifica.
- **La API vive en `api/`**, con sus propias dependencias (`api/requirements.txt`) y pruebas (`api/tests/`). Así las pruebas de `experiments/` siguen corriendo sin dependencias.
- **La base de datos vive fuera del repo**, igual que la de `experiments/webapp.py`.

## Lo que Carlos hace en GitHub

Solo un admin puede hacerlo:

1. Reactivar los Issues: `gh repo edit CarlosSoto92/scribe-recovery-openai --enable-issues`
2. Dar acceso a Marisol: `gh api -X PUT repos/CarlosSoto92/scribe-recovery-openai/collaborators/<usuario> -f permission=push`
3. Crear el Project «v2 · DevFest 2026», con columnas Por hacer / En curso / En revisión / Hecho y el flujo «Auto-add» para los Issues de este repo.
4. Instalar la GitHub App de Devin con acceso a este repo.
5. Opcional: una regla en `feat/v2-devfest-devin` que pida PR y 1 aprobación.

## Demo de 3 minutos

Lo llena Carlos en M8.
