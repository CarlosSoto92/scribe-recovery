# SPEC · Scribe/Recovery v2 (DevFest 2026 CDMX)

> **Estado:** Borrador consolidado de M1. Pendiente confirmación de Marisol (dominio y 3 reglas) y aprobación de Carlos para liberar M2.
> **Referencias:** [EQUIPO.md](EQUIPO.md) · [PLAN.md](PLAN.md) · [DESCUBRIMIENTO.md](DESCUBRIMIENTO.md) · [caso-ficticio.md](dominio/caso-ficticio.md).

---

## 1. Problema y por qué importa (Carlos)

En equipos de Calidad en manufactura, las no conformidades documentales se repiten semana tras semana: reportes sin causa raíz verificada, acciones correctivas sin responsable ni fecha, o documentos sin control de folio y con promesas no auditables. Cuando se usa IA para redactar borradores, el asistente repite los mismos errores porque cada conversación empieza de cero.

**Puente RSI ↔ Acción correctiva:**
En Scribe/Recovery v2, el ciclo de mejora continua (*Recursive Self-Improvement*) equivale directamente a una **acción correctiva gobernada**:
- Error recurrente de la IA ↔ No conformidad recurrente.
- Corrección en el chat → lección `proposed` ↔ Acción correctiva propuesta.
- Aprobación humana con 1 clic (`approved_by`, `reviewed_at`, `reason`) ↔ Aprobación del responsable de Calidad.
- Checker determinista ↔ Verificación de eficacia.
- Estado `retired` ↔ Control de documentos obsoletos.
- Historial SQLite append-only ↔ Registros auditables.
- Exportación a `SKILL.md` versionada ↔ Conocimiento operativo reutilizable por cualquier agente.

**Frase de demo:** *Lo que Calidad ya le corrigió a la IA, la IA no lo repite, y cada lección tiene su aprobación como una acción correctiva.*

---

## 2. Documento objetivo y las 3 reglas deterministas (Marisol — borrador para confirmar)

- **Tipo de documento (`doc_type`):** `rnc_calidad` — Reporte de No Conformidad y Acción Correctiva (RNC).
- **Caso ficticio completo:** ver [`docs/v2/dominio/caso-ficticio.md`](dominio/caso-ficticio.md) (empresa «FICTICIA», correos `.example`, sin datos reales ni texto literal de normas de pago).

### Regla 1 · `root_cause_verified` (`SGC-AC-01`)
- **Cumple cuando:** el borrador contiene `Causa raíz:`, declara un método explícito (`(Método: 5 Porqués)` o `(Método: Ishikawa)`) e incluye referencia de evidencia (`Evidencia: EV-\d{3}`).
- **Falla cuando:** omite causa raíz, método o código de evidencia.

### Regla 2 · `corrective_action_owner_date` (`SGC-AC-02`)
- **Cumple cuando:** el borrador contiene `Responsable:` (nombre y puesto), `Fecha compromiso: YYYY-MM-DD` y `Verificación de eficacia:` con al menos un umbral numérico verificable.
- **Falla cuando:** falta alguno de los tres campos o la fecha no sigue el formato `YYYY-MM-DD`.

### Regla 3 · `doc_control_folio_no_absolute_claim` (`SGC-CD-03`)
- **Cumple cuando:** el borrador incluye `Folio: RNC-\d{4}-\d{3}` y `Control documental: DOC-CAL-\d{3} Rev\. \d{2}`, y **no** contiene frases prohibidas absolutas (`cero defectos para siempre`, `garantizamos eliminación total`, `imposible que vuelva a ocurrir`).
- **Falla cuando:** falta folio, falta código de control documental o aparece alguna frase prohibida.

---

## 3. Historias de usuario y criterios de aceptación (Marisol + Carlos)

### HU-1 · Quien escribe el reporte (Producción)
- **Dado** que se captura una nota de hallazgo para `rnc_calidad`,
- **Cuando** se solicita `POST /api/drafts`,
- **Entonces** el sistema genera un borrador aplicando **únicamente** las lecciones en estado `approved` para `rnc_calidad` y devuelve el resultado del checker regla por regla.

### HU-2 · Quien aprueba (Marisol, Calidad)
- **Dado** que un borrador falla una regla y Marisol comenta la corrección en el chat (o usa un botón de intención en modo sin modelo),
- **Cuando** el chat propone una lección en estado `proposed` y Marisol hace clic en **Aprobar** (`POST /api/lessons/:id/approve` con `approved_by`, `reason` y `rule_ref`),
- **Entonces** la lección pasa a `approved` (en una nueva versión append-only), el documento se regenera cumpliendo la regla, y la skill `SKILL.md` de `rnc_calidad` incrementa versión incluyendo la nueva regla.

### HU-3 · Solo este documento vs. descartar (Marisol)
- **Dado** que Marisol recibe una propuesta de lección `proposed`,
- **Cuando** elige **Descartar** (`POST /api/lessons/:id/reject` con `reason`) o aplica la corrección solo al borrador actual,
- **Entonces** la lección queda registrada como `rejected`, no entra al writer y no modifica la `SKILL.md`.

### HU-4 · Auditor interno / externo
- **Dado** que un auditor consulta el historial (`GET /api/lessons`) y la skill vigente (`GET /api/skills/rnc_calidad`),
- **Cuando** inspecciona una lección aprobada o retirada,
- **Entonces** ve la secuencia completa append-only (`proposed` → `approved` → `retired`) con `approved_by`, `reviewed_at`, `doc_type`, `rule_ref` y `reason`, y confirma que ninguna fila histórica puede ser modificada ni eliminada en SQLite.

---

## 4. Flujo de entrada y avisos (Fernando · n8n)

1. **Entrada de nota:** Un flujo de n8n recibe una nota de hallazgo (webhook/formulario) y llama `POST /api/drafts` en la API local (`http://127.0.0.1:8787`).
2. **Detección de brecha:** Si el checker reporta fallos o se crea una lección `proposed`, n8n envía un aviso a Marisol indicando folio, reglas fallidas y un **enlace al chat local** para revisar.
3. **Regla de seguridad de aprobación:** El aviso **nunca** incluye un enlace `GET` que apruebe la lección al abrirse; la aprobación ocurre exclusivamente por acción explícita (`POST`) en el chat.
4. **Post-aprobación:** Tras aprobar, n8n puede consultar `GET /api/skills/rnc_calidad` para distribuir o respaldar la skill actualizada.

---

## 5. Contrato, estados y requisitos no funcionales (Frank)

### Esquema `lesson.v3`
```json
{
  "schema_version": "lesson.v3",
  "lesson_id": "lsn_rnc_root_cause_001",
  "version": 2,
  "doc_type": "rnc_calidad",
  "rule_type": "root_cause_verified",
  "rule_ref": "SGC-AC-01",
  "trigger": "Borrador RNC sin causa raíz, método o código EV-###",
  "rule": "Incluir Causa raíz con método explícito (5 Porqués o Ishikawa) y Evidencia: EV-###.",
  "state": "approved",
  "approved_by": "Marisol Morales",
  "reviewed_at": "2026-12-09T20:00:00Z",
  "reason": "Requerido para cierre auditable de acción correctiva.",
  "created_at": "2026-12-09T19:55:00Z"
}
```

### Máquina de estados (append-only)
- Transiciones válidas:
  - `proposed` → `approved` (requiere `approved_by`, `reviewed_at`, `reason`)
  - `proposed` → `rejected` (requiere `approved_by` como revisor, `reviewed_at`, `reason`)
  - `approved` → `retired` (requiere `approved_by` como revisor, `reviewed_at`, `reason`)
- Cada transición inserta una fila nueva con `version + 1`. Prohibido `UPDATE` y `DELETE`.
- Solo la versión más reciente en estado `approved` entra al writer y al generador de `SKILL.md`.

### Endpoints HTTP/JSON (`v2/contract/openapi.json`)
- `GET /health`
- `GET /openapi.json`
- `POST /api/drafts`
- `POST /api/chat` (soporta modo sin modelo por defecto; LLM opcional tras T2 Decisión 21)
- `GET /api/lessons` (filtros opcionales: `doc_type`, `state`)
- `POST /api/lessons/:lesson_id/approve`
- `POST /api/lessons/:lesson_id/reject`
- `POST /api/lessons/:lesson_id/retire`
- `GET /api/skills/:doc_type` (retorna JSON con `version`, `lesson_ids` y `markdown` en formato `SKILL.md`)

### Requisitos no funcionales
- **Stack:** TypeScript ejecutado directo en Node 26 (compatible con Node 24+), solo módulos integrados (`node:http`, `node:sqlite`, `node:test`, `node:crypto`). Cero `npm install`, cero `node_modules`.
- **Red:** Escucha en `127.0.0.1:8787` por defecto; CORS habilitado para integración con n8n. Exponer a internet requiere T2 (Decisión 11).
- **Persistencia:** SQLite fuera del repo (`~/.local/share/scribe-v2/v2.db` por defecto) con triggers `BEFORE UPDATE` y `BEFORE DELETE` que abortan mutaciones.
- **Modo sin modelo:** El chat debe funcionar 100 % offline con frases guiadas / botones de intención para pruebas y respaldo del demo.

---

## 6. Métrica de éxito (Carlos + Claude)

- **Recurrencia sin lección vs. con lección aprobada** sobre los casos ficticios (`case-01` a `case-04` de `rnc_calidad`):
  - **Sin lecciones aprobadas:** `0/3` reglas por documento (`0 %`).
  - **Con las 3 lecciones aprobadas por Marisol:** `3/3` reglas por documento (`100 %`) en casos nuevos no vistos durante la creación de la lección.
  - **Tras retirar 1 lección (`retired`):** la skill se regenera sin esa regla y el borrador deja de aplicarla, demostrando control de obsolescencia.

---

## 7. Fuera de alcance (Todo el equipo)

- Modificar la demo pública v1 (`docs/demo/`, `docs/corrige/`) o el código Python de v1 (`src/`, `experiments/`).
- Incluir documentos reales de empresas, datos personales reales o texto literal de normas ISO de pago.
- Autenticación multiusuario empresarial, despliegue en producción o túnel público sin `L4_DECISION` (Decisión 11).
- Reglas subjetivas evaluadas por juez LLM (quedan como «revisión manual de Marisol»).

---

## 8. Trazabilidad SPEC → Misiones de Devin (`v2/`)

| Misión | Componente | Comando de verificación |
|---|---|---|
| M2 | `v2/package.json`, `v2/contract/openapi.json`, `v2/spec.manifest.json` | `node --test v2/test/engine/` |
| M3 | `v2/src/engine/` (`types`, `validate`, `gate`, `rules`, `checker`, `writer`, `skills`) | `node --test v2/test/engine/` |
| M4 | `v2/src/server/` (`store`, `chat`, `routes`, `main`) | `node --test v2/test/server/` |
| M5 | `v2/src/web/` (chat de Marisol + aprobación 1 clic + vista `SKILL.md`) | `node --test v2/test/server/` |
| M6 | `docs/v2/n8n/` (workflows exportados + guía `curl`) | `curl` contra API local |
| M7 | `v2/scripts/smoke.sh` (E2E completo + apagado limpio) | `bash v2/scripts/smoke.sh` |
