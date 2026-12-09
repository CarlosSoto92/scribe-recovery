# Plan v2 · DevFest 2026 CDMX

Quién es quién: [EQUIPO.md](EQUIPO.md). Prompts de Devin para Frank, por olas: [MISIONES_DEVIN.md](MISIONES_DEVIN.md).

## Qué queremos demostrar

Scribe/Recovery llevado a un caso de Calidad en manufactura:

- Una persona de Calidad corrige un documento industrial.
- La corrección se vuelve una lección.
- La lección solo se aplica cuando esa persona la aprueba.
- Cada aprobación deja la trazabilidad que pediría una auditoría tipo ISO.

**La experiencia:** Marisol revisa documentos en un **chat**, como lo haría con una persona. Por detrás, cada revisión propone una lección; ella la aprueba con un clic en el mismo chat; el documento se corrige y los siguientes del mismo tipo ya salen bien. Las lecciones aprobadas se vuelven una **skill** versionada por tipo de documento, que cualquier agente puede usar. Detalle en [DESCUBRIMIENTO.md](DESCUBRIMIENTO.md).

**Quién hace qué:** el código lo escribe Devin, dirigido y revisado por Frank. Carlos y Claude llevan producto e idea de negocio. Marisol aporta el dominio y prueba como usuaria experta.

## Invariantes

1. No se modifican `docs/demo/` ni `docs/corrige/`.
2. El ciclo de vida de una lección es gobernado: `proposed` → `approved` → `rejected` o `retired`. Solo una lección `approved` por una persona entra al writer.
3. Cada lección lleva su trazabilidad: `approved_by`, `reviewed_at`, `doc_type` y `reason` o `rule_ref`.
4. La API habla HTTP/JSON limpio, con CORS, OpenAPI y ejemplos con curl, para que n8n la consuma. Marisol aprueba o rechaza con un clic (un `POST`, nunca un enlace que apruebe al abrirse).
5. Nada de prompts internos ni datos confidenciales en el repo público.

## Línea base

`python3 -m unittest discover -s experiments`: 145 pruebas. Pasan 144 y falla 1 que ya fallaba antes de v2: `test_result_numbers_come_from_the_eval_json`. El README dice «El revisor L4 revisó» y el JSON de evaluación dice «Carlos revisó». No se corrige en v2, porque arreglarlo toca la demo pública o el registro de v1.

Ninguna misión de v2 puede agregar fallas a esa línea base. Además, `node --test v2/test/` tiene que quedar en verde.

## Misiones

| # | Misión | Dueño | Revisa | Depende de | Verificación |
|---|---|---|---|---|---|
| M0 | Gobernanza v2: equipo, decisiones, plantillas | Claude | Carlos | — | Línea base sin fallas nuevas |
| M1 | Descubrimiento + SPEC: el problema de Marisol, 1 documento, 3 reglas, caso ficticio ([guía](DESCUBRIMIENTO.md)) | Todo el equipo; Marisol confirma | Carlos | — | `docs/v2/SPEC.md` aprobada en su PR |
| M2 | Contrato: esquema `lesson.v3` y OpenAPI, a partir de la SPEC | Devin (Frank) | Frank | M0, M1 | `v2/contract/openapi.json` y `node --test v2/test/engine/` |
| M3 | Motor de lecciones y generador de skills (`v2/src/engine/`) | Devin (Frank) | Frank | M2 | `node --test v2/test/engine/` |
| M4 | Servidor HTTP, SQLite que solo agrega y endpoint de chat (con modo sin modelo) | Devin (Frank) | Frank | M2 | `node --test v2/test/server/` |
| M5 | Chat de Marisol: revisar documentos y aprobar lecciones con un clic | Devin (Frank) | Marisol + Frank | M4 | `node --test v2/test/server/` y captura |
| M6 | Workflows de n8n: nota → borrador → aviso a Marisol | Fernando | Frank | M4 | Workflow exportado y curl de prueba |
| M7 | Prueba de humo de punta a punta, en local | Devin (Frank) | Carlos | M3–M6 | `bash v2/scripts/smoke.sh` en verde y servidor apagado al final |
| M8 | Guion del demo de 3 min y ensayo | Carlos + Marisol | Equipo | M7 | Ensayo cronometrado |
| M9 | Producto y negocio: propuesta de valor, usuario, por qué ahora, modelo de negocio y pitch | Carlos + Claude | Equipo | M1 | `docs/v2/PRODUCTO.md` aprobado en su PR |

```mermaid
flowchart LR
    M0 --> M2 --> M3 --> M7
    M1 -->|SPEC| M2
    M2 --> M4 --> M5 --> M7
    M4 --> M6 --> M7
    M7 --> M8
    M1 --> M9 --> M8
```

**Todo empieza en M1.** El equipo une el reto RSI con el problema diario de Marisol y escribe la SPEC; la guía está en [DESCUBRIMIENTO.md](DESCUBRIMIENTO.md). Nadie escribe código del dominio antes de que la SPEC esté aprobada.

## Stack v2: TypeScript en local (decisión 20)

- **TypeScript en Node 26.** Node ejecuta `.ts` directo, sin compilar. Solo se usan módulos integrados: `node:http`, `node:sqlite`, `node:test` y `node:crypto`. No hay `npm install` ni `node_modules`.
- **Corre en local en LT-01.** El servidor escucha en `127.0.0.1` por defecto. Abrirlo a la red del evento o a internet es T2 y necesita el ok de Carlos.
- **El código Python de v1 no se toca.** `src/` y `experiments/` quedan como registro, y sus pruebas siguen siendo la línea base.
- **El motor se porta a TS** a partir de las ideas de `src/scribe_b2b.py` y `src/scribe_editorial.py`: compuerta humana, ids estables, JSON estricto, historial que solo se agrega y transiciones validadas.
- **La base de datos vive fuera del repo**, por ejemplo en `~/.local/share/scribe-v2/v2.db`. Es SQLite y solo se agrega: triggers que bloquean `UPDATE` y `DELETE`, igual que el `Store` de `experiments/webapp.py`.
- **Contrato primero (M2).** `v2/contract/openapi.json` se escribe a mano y el servidor lo publica, así Devin y Fernando trabajan contra lo mismo.

### Estructura

| Ruta | Qué va | Dueño |
|---|---|---|
| `v2/package.json` | Solo `"type": "module"`, `engines` y scripts. Sin dependencias | Devin |
| `v2/contract/` | `openapi.json` y ejemplos JSON | Devin |
| `v2/src/engine/` | `lesson.v3`, compuerta, reglas, writer, checker y exportador de skills | Devin |
| `v2/src/server/` | Servidor HTTP, almacenamiento SQLite, rutas, CORS | Devin |
| `v2/src/web/` | Chat de Marisol | Devin |
| `v2/test/engine/`, `v2/test/server/` | Pruebas con `node:test` | Devin |
| `v2/scripts/` | `smoke.sh` con curl | Devin |

### Comandos

```bash
node --test v2/test/                                        # pruebas de v2
node v2/src/server/main.ts --db ~/.local/share/scribe-v2/v2.db --port 8787
python3 -m unittest discover -s experiments                 # línea base de v1
```

## Lo que Carlos hace en GitHub

Solo un admin puede hacerlo:

1. Reactivar los Issues: `gh repo edit CarlosSoto92/scribe-recovery-openai --enable-issues`
2. Dar acceso a Marisol: `gh api -X PUT repos/CarlosSoto92/scribe-recovery-openai/collaborators/<usuario> -f permission=push`
3. Crear el Project «v2 · DevFest 2026», con columnas Por hacer / En curso / En revisión / Hecho y el flujo «Auto-add» para los Issues de este repo.
4. Instalar la GitHub App de Devin con acceso a este repo.
5. Opcional: una regla en `feat/v2-devfest-devin` que pida PR y 1 aprobación.

## Demo de 3 minutos

Lo llena Carlos en M8.
