# SPEC · Scribe/Recovery v2 (DevFest 2026 CDMX)

> **Estado:** Borrador de M1 (#34). **Decisiones 22 y 23:** el código es un motor genérico con paquetes de reglas, y el documento **provisional** del demo es el **reporte 8D**, para que Devin avance ya (ola 1 de [MISIONES_DEVIN.md](MISIONES_DEVIN.md)). Las 3 reglas de la sección 2 son **provisionales**: Marisol las confirma o ajusta en la entrevista base (PR #33). Si cambian, solo cambia el paquete de reglas, no el código.
> **Referencias:** [EQUIPO.md](EQUIPO.md) · [PLAN.md](PLAN.md) · [DESCUBRIMIENTO.md](DESCUBRIMIENTO.md) · [caso-ficticio.md](dominio/caso-ficticio.md).

---

## 1. Problema y por qué importa (Carlos)

En un proveedor automotriz, cada reclamo de un cliente (la armadora) exige un **reporte 8D**: contener el problema, encontrar la causa raíz, corregir y **prevenir que se repita**. Quien responde por el sistema de gestión de calidad revisa esos 8D y corrige los mismos huecos una y otra vez: contención sin cuantificar, causa raíz sin explicar por qué el defecto no se detectó, o una «prevención» que no actualiza el AMEF ni el plan de control. Cuando se usa IA para redactar borradores, el asistente repite los mismos errores porque cada conversación empieza de cero.

Contexto aportado por Marisol en la entrevista base (PR #33): responsable del sistema de gestión de calidad en la industria automotriz (vidrio), audita y es auditada, y entrega 8D cuando el cliente lo requiere.

**Puente RSI ↔ Acción correctiva:**
En Scribe/Recovery v2, el ciclo de mejora continua (*Recursive Self-Improvement*) equivale directamente a una **acción correctiva gobernada**:
- Error recurrente de la IA ↔ No conformidad recurrente.
- Corrección en el chat → lección `proposed` ↔ Acción correctiva propuesta.
- Aprobación humana con 1 clic (`reviewed_by`, `approved_by`, `reviewed_at`, `reason`) ↔ Aprobación del responsable de Calidad.
- Checker determinista ↔ Verificación de eficacia.
- Estado `retired` ↔ Control de documentos obsoletos.
- Historial SQLite append-only ↔ Registros auditables.
- Exportación a `SKILL.md` versionada ↔ Conocimiento operativo reutilizable por cualquier agente.

**Frase de demo:** *Lo que Calidad ya le corrigió a la IA, la IA no lo repite, y cada lección tiene su aprobación como una acción correctiva.*

---

## 2. Documento objetivo y las 3 reglas (provisionales — pendientes de confirmación de Marisol)

> **Nota:** El 8D es el documento **provisional** (decisión 23). Marisol confirma o ajusta el documento y las 3 reglas en la entrevista base (PR #33, preguntas 12, 13 y 22). Las reglas viven en `v2/rulepacks/reporte_8d.json` (`rulepack.v1`), no en el código.

- **Tipo de documento (`doc_type`):** `reporte_8d` — Reporte 8D de respuesta a un reclamo de cliente (disciplinas D1 a D8).
- **Por qué el 8D:** es el documento que la armadora exige ante un reclamo, y su disciplina D7, **prevenir la recurrencia**, es el RSI dicho en el idioma de Calidad.
- **Caso ficticio completo:** ver [`docs/v2/dominio/caso-ficticio.md`](dominio/caso-ficticio.md) (empresa «FICTICIA», nombres 100 % ficticios, correos `.example`, sin datos reales ni texto literal de normas de pago).

### Regla 1 · `containment_quantified` (`8D-D3-01`) · D3 Contención
- **Cumple cuando:** el borrador contiene `D3 Contención:`, `Cantidad contenida: <n> piezas` y `Fecha de contención: YYYY-MM-DD`.
- **Falla cuando:** la contención no dice cuántas piezas se contuvieron o cuándo.

### Regla 2 · `root_cause_occurrence_and_escape` (`8D-D4-01`) · D4 Causa raíz
- **Cumple cuando:** el borrador contiene `Causa raíz de ocurrencia:`, `Causa raíz de no detección:` y un método explícito (`(Método: 5 Porqués)` o `(Método: Ishikawa)`).
- **Falla cuando:** solo explica por qué ocurrió el defecto y no por qué se escapó sin detectarse, o no declara método.

### Regla 3 · `prevent_recurrence_documents` (`8D-D7-01`) · D7 Prevenir la recurrencia
- **Cumple cuando:** el borrador contiene `D7 Prevención de recurrencia:`, `AMEF actualizado: AMEF-### Rev. ##` y `Plan de control actualizado: PC-### Rev. ##`, y **no** contiene promesas absolutas (`imposible que vuelva a ocurrir`, `cero defectos para siempre`).
- **Falla cuando:** la prevención no actualiza el AMEF ni el plan de control, o promete lo que no se puede auditar.

---

## 3. Historias de usuario y criterios de aceptación (Marisol + Carlos)

### HU-1 · Quien escribe el reporte (Producción)
- **Dado** que se captura una nota de hallazgo para `reporte_8d` (`POST /v2/notes`),
- **Cuando** se solicita `POST /v2/drafts` (y se evalúa con `POST /v2/check`),
- **Entonces** el sistema genera un borrador aplicando **únicamente** las lecciones en estado `approved` para `reporte_8d` y devuelve el resultado del checker regla por regla.

### HU-2 · Aprobar lección en el chat (Calidad)
- **Dado** que un borrador falla una regla y la revisora de Calidad comenta la corrección en el chat (`POST /v2/chat`, en modo sin modelo o con adaptador LLM autorizado),
- **Cuando** el chat propone una lección en estado `proposed` y la revisora hace clic en **[Aprobar]** (`POST /v2/lessons/{id}/approve` con `reviewed_by`, `approved_by`, `reviewed_at`, `reason` y `rule_ref`),
- **Entonces** la lección pasa a `approved` en una nueva fila append-only, el documento se regenera cumpliendo la regla, y la skill `SKILL.md` (`GET /v2/skills/reporte_8d`) incrementa versión incluyendo la nueva regla.

### HU-3 · Corrección puntual «Solo este documento» (Calidad)
- **Dado** que la revisora de Calidad comenta una corrección que aplica únicamente al caso actual y recibe la tarjeta de acciones en el chat,
- **Cuando** hace clic en **[Solo este documento]**,
- **Entonces** el sistema corrige el borrador actual **sin** crear ni aprobar una regla en el historial de lecciones y **sin** modificar la `SKILL.md`.

### HU-4 · Descartar lección propuesta (Calidad)
- **Dado** que existe una lección propuesta en estado `proposed` (generada vía `POST /v2/chat` o `POST /v2/feedback`),
- **Cuando** la revisora hace clic en **[Descartar]** (`POST /v2/lessons/{id}/reject` con `reviewed_by`, `reviewed_at` y `reason`),
- **Entonces** se inserta una nueva versión en estado `rejected` (`approved_by: null`), la lección no entra al writer y no modifica la `SKILL.md`.

### HU-5 · Retirar una lección aprobada (Calidad)
- **Dado** que una lección está en estado `approved` y forma parte de la versión vigente de `SKILL.md` para `reporte_8d`,
- **Cuando** la regla cambia o queda obsoleta y la revisora hace clic en **[Retirar]** (`POST /v2/lessons/{id}/retire` con `reviewed_by`, `reviewed_at` y `reason`),
- **Entonces** se inserta una nueva versión append-only en estado `retired` (`approved_by: null`), la `SKILL.md` en `GET /v2/skills/reporte_8d` incrementa su versión **sin** esa regla, y los borradores posteriores dejan de aplicarla.

### HU-6 · Auditor interno / externo
- **Dado** que un auditor consulta `GET /v2/lessons`, `GET /v2/lessons/{id}/history`, `GET /v2/audit?format=csv` y `GET /v2/skills/reporte_8d`,
- **Cuando** inspecciona una lección aprobada, rechazada o retirada,
- **Entonces** ve la secuencia completa append-only (`proposed` → `approved` → `retired` o `proposed` → `rejected`) con `source`, `reviewed_by`, `approved_by` (solo en `approved`), `reviewed_at`, `doc_type`, `rule_ref` y `reason`, y confirma que ninguna fila histórica puede ser modificada ni eliminada en SQLite.

---

## 4. Flujo de entrada y avisos (Fernando · n8n)

1. **Entrada de nota:** Un flujo de n8n recibe una nota de hallazgo (webhook/formulario), la registra con `POST /v2/notes` y solicita el borrador con `POST /v2/drafts` en la API local (`http://127.0.0.1:8787`).
2. **Detección de brecha:** Si `POST /v2/check` reporta fallos o se crea una lección `proposed` vía `POST /v2/feedback`, n8n envía un aviso a Calidad indicando folio, reglas fallidas y un **enlace al chat local** para revisar.
3. **Regla de seguridad de aprobación:** El aviso **nunca** incluye un enlace `GET` que apruebe la lección al abrirse; cualquier cambio de estado ocurre exclusivamente por acción explícita (`POST`).
4. **Post-aprobación:** Tras aprobar o retirar una lección, n8n puede consultar `GET /v2/skills/reporte_8d` (o `GET /v2/audit?format=csv`) para distribuir la skill actualizada o respaldar evidencia de auditoría.

---

## 5. Contrato, estados y requisitos no funcionales (Frank)

### Esquema `lesson.v3` (ejemplo ficticio aprobado)
```json
{
  "schema_version": "lesson.v3",
  "lesson_id": "lsn_8d_root_cause_001",
  "version": 2,
  "doc_type": "reporte_8d",
  "rule_type": "root_cause_occurrence_and_escape",
  "rule_ref": "8D-D4-01",
  "trigger": "8D con causa raíz de ocurrencia pero sin causa de no detección",
  "rule": "En D4, incluir Causa raíz de ocurrencia y Causa raíz de no detección, con método explícito (5 Porqués o Ishikawa).",
  "source": {
    "doc_type": "reporte_8d",
    "document_id": "doc_8d_2026_041",
    "chat_message_id": "msg_001"
  },
  "state": "approved",
  "reviewed_by": "Elena Vargas (FICTICIA)",
  "approved_by": "Elena Vargas (FICTICIA)",
  "reviewed_at": "2026-12-09T20:00:00Z",
  "reason": "El cliente rechaza un 8D que no explica por qué el defecto se escapó.",
  "created_at": "2026-12-09T19:55:00Z"
}
```

### Reglas de trazabilidad y máquina de estados (append-only)
- **`source` obligatorio en toda lección:** registra `doc_type`, `document_id` y `chat_message_id` (o identificador de feedback) para saber exactamente de qué revisión nació la regla.
- **Trazabilidad por transición:**
  - `proposed`: `reviewed_by: null`, `approved_by: null`, `reviewed_at: null`, `reason: null`.
  - `proposed` → `approved`: requiere `reviewed_by`, `approved_by`, `reviewed_at` y `reason`.
  - `proposed` → `rejected`: requiere `reviewed_by`, `reviewed_at` y `reason`; `approved_by` es `null`.
  - `approved` → `retired`: requiere `reviewed_by`, `reviewed_at` y `reason`; `approved_by` es `null` (la aprobación original permanece intacta en la fila anterior del historial append-only).
- Cada transición inserta una fila nueva con `version + 1`. Prohibido `UPDATE` y `DELETE`.
- Solo la versión más reciente en estado `approved` entra al writer y al generador de `SKILL.md`.

### Endpoints HTTP/JSON (`v2/contract/openapi.json`, alineado con Issue #37)
- `GET /health`
- `GET /openapi.json`
- `GET /v2/doc-types`
- `POST /v2/notes`
- `POST /v2/drafts`
- `POST /v2/check`
- `POST /v2/feedback` (responde la lección `proposed`)
- `POST /v2/chat` (recibe mensaje de revisión + documento; devuelve la lección `proposed` y las acciones posibles: aprobar, solo este documento, descartar; corre en modo sin modelo por defecto y activa LLM solo tras T2 Decisión 21 / #43)
- `GET /v2/lessons` (filtros opcionales: `doc_type`, `state`)
- `GET /v2/lessons/{id}/history`
- `POST /v2/lessons/{id}/approve`
- `POST /v2/lessons/{id}/reject`
- `POST /v2/lessons/{id}/retire`
- `GET /v2/skills` y `GET /v2/skills/{doc_type}` (skill vigente y versiones en formato `SKILL.md`)
- `GET /v2/audit?format=csv` (exportación auditable del historial)

### Requisitos no funcionales
- **Stack:** TypeScript ejecutado directo en Node 26 (decisión 20), solo módulos integrados (`node:http`, `node:sqlite`, `node:test`, `node:crypto`). Cero `npm install`, cero `node_modules`.
- **Red:** Escucha en `127.0.0.1:8787` por defecto; CORS habilitado para integración con n8n. Exponer a internet requiere T2 (Decisión 11). Ningún cambio de estado por `GET`.
- **Persistencia:** SQLite fuera del repo (`~/.local/share/scribe-v2/v2.db` por defecto) con triggers `BEFORE UPDATE` y `BEFORE DELETE` que abortan mutaciones.
- **Modo sin modelo:** El chat debe funcionar 100 % offline con frases guiadas / botones de intención para pruebas y respaldo del demo.

---

## 6. Métrica de éxito (Carlos + Claude)

### A. Demostración del mecanismo (writer determinista, sin LLM)
- Sobre los casos ficticios (`case-01` a `case-04` de `reporte_8d`):
  - **Sin lecciones aprobadas:** `0/3` reglas por documento (`0 %`).
  - **Con las 3 lecciones aprobadas:** `3/3` reglas por documento (`100 %`) en casos nuevos no vistos al crear la lección.
  - **Tras retirar 1 lección (`retired`):** la `SKILL.md` sube de versión sin esa regla y el borrador deja de aplicarla, verificando control de obsolescencia.
- **Nota de honestidad metodológica (igual que en v1):** con un writer determinista, el salto de `0/3` a `3/3` demuestra el **mecanismo** (compuerta humana, trazabilidad append-only y generación de skills), **no** la calidad general ni la confiabilidad de un modelo de lenguaje.

### B. Evaluación separada del adaptador de chat con modelo (solo si se aprueba #43 / Decisión 21)
- Si se activa un LLM en `POST /v2/chat`, se evalúa **por separado** qué tan bien convierte mensajes en lenguaje natural de Calidad en la lección `proposed` correcta (precisión de intención / regla propuesta y tasa de falsos positivos frente a correcciones «solo este documento»).

---

## 7. Fuera de alcance (Todo el equipo)

- Modificar la demo pública v1 (`docs/demo/`, `docs/corrige/`) o el código Python de v1 (`src/`, `experiments/`).
- Incluir documentos reales de empresas, datos personales reales (incluidos nombres reales en datos de ejemplo) o texto literal de normas ISO de pago.
- Autenticación multiusuario empresarial, despliegue en producción o túnel público sin `L4_DECISION` (Decisión 11).
- Reglas subjetivas evaluadas por juez LLM (quedan como «revisión manual de Calidad»).

---

## 8. Trazabilidad SPEC → Misiones de v2 (`v2/`)

| Misión | Issue | Componente | Comando de verificación |
|---|---|---|---|
| M2 | #35 | `v2/package.json`, `v2/contract/lesson.v3.md`, `v2/contract/openapi.json`, `v2/spec.manifest.json` | `node --test v2/test/engine/` |
| M3 | #36 | `v2/src/engine/` (`types`, `validate`, `gate`, `rules`, `checker`, `writer`, `skills`) | `node --test v2/test/engine/` |
| M4 | #37 | `v2/src/server/` (`store`, `chat`, `routes`, `main`) | `node --test v2/test/server/` |
| M5 | #38 | `v2/src/web/` (chat de Marisol + aprobación 1 clic + vista `SKILL.md`) | `node --test v2/test/server/` |
| M6 | #39 | `docs/v2/n8n/` (workflows exportados + guía `curl`) | `curl` contra API local |
| M7 | #40 | `v2/scripts/smoke.sh` (E2E completo + apagado limpio) | `bash v2/scripts/smoke.sh` |
