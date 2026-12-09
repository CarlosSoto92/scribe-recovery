# SPEC · Scribe/Recovery v2 (DevFest 2026 CDMX)

> **Estado:** Borrador de M1 (#34), con el dominio, las 3 reglas y la trazabilidad **aprobados por Marisol** en la entrevista base (PR #33: «Confirmo el borrador y apruebo las reglas»). **Decisión 24:** el documento del demo es el **reporte de no conformidad (RNC)** con acción correctiva y plan de reacción (`rnc_calidad`), con las 3 reglas y la compuerta de cierre de la sección 2. En el demo se muestra **solo el RNC** (Marisol: «Solo este documento»). El paquete del **8D** (`reporte_8d`, decisión 23) se queda en el código como prueba técnica de que cambiar de documento solo cambia el JSON (decisión 22), fuera del guion del demo.
> **Referencias:** [EQUIPO.md](EQUIPO.md) · [PLAN.md](PLAN.md) · [DESCUBRIMIENTO.md](DESCUBRIMIENTO.md) · [caso-ficticio.md](dominio/caso-ficticio.md) · [MISIONES_DEVIN.md](MISIONES_DEVIN.md) · [DEMO.md](DEMO.md) (guion de 3 min).

---

## 1. Problema y por qué importa (Carlos)

En un proveedor automotriz, quien responde por el sistema de gestión de calidad audita y es auditada: auditorías de proceso por capas (LPA), Gemba y auditoría de producto, además de los 8D que exige el cliente ante un reclamo. Se le van **de 2 a 4 días por semana** en revisar documentación, y corrige los mismos huecos una y otra vez:

1. **El documento en piso no es el vigente.** El supervisor imprime muchos formatos y, cuando el formato cambia, la información no baja: *en sistema dice Rev. 5 y en piso dice Rev. 4*.
2. **Las acciones inmediatas no se documentan a fondo.** Las lecciones aprendidas no llegan al AMEF ni al plan de control.
3. **Reclamos recurrentes por la misma causa.**

Si el error se escapa a una auditoría, es una **no conformidad mayor** y puede costar el **retiro del certificado**. Cuando se usa IA para redactar, el asistente repite los mismos errores porque cada conversación empieza de cero.

**Contexto de la entrevista base (PR #33):** Marisol es responsable del sistema de gestión de calidad en un fabricante de vidrio automotriz (parabrisas, puertas, medallones, laterales), con requisitos legales y regulatorios de vidrio de seguridad. Su regla: *siempre que hay un reclamo y se cambia el proceso, se revisan de nuevo los modos de falla, se actualizan los controles y se valida la eficacia y eficiencia de los nuevos controles.*

**Lo que la IA nunca debe hacer (Marisol):** asumir que el problema está resuelto antes de validar la eficacia y eficiencia de los nuevos controles. Por eso el RNC tiene una **compuerta de cierre** (sección 2).

**Puente RSI ↔ Acción correctiva:**
En Scribe/Recovery v2, el ciclo de mejora continua (*Recursive Self-Improvement*) equivale directamente a una **acción correctiva gobernada**:
- Error recurrente de la IA ↔ No conformidad recurrente.
- Corrección en el chat → lección `proposed` ↔ Acción correctiva propuesta.
- Aprobación humana con 1 clic (`reviewed_by`, `approved_by`, `reviewed_at`, `reason`) ↔ Aprobación del responsable de Calidad.
- Checker determinista ↔ Verificación del documento; la eficacia se valida con evidencia objetiva antes del cierre.
- Estado `retired` ↔ Control de documentos obsoletos (la «Rev. 4 en piso» no vuelve a aplicarse).
- Historial SQLite append-only ↔ Registros auditables.
- Exportación a `SKILL.md` versionada ↔ Conocimiento operativo reutilizable por cualquier agente.

**Métrica de negocio (Marisol):** menos reclamos recurrentes por la misma causa.

**Frase de demo:** *Lo que Calidad ya le corrigió a la IA, la IA no lo repite, y cada lección tiene su aprobación como una acción correctiva.*

---

## 2. Documento objetivo, las 3 reglas y la compuerta de cierre (aprobados por Marisol)

> **Nota:** Marisol eligió el documento y las reglas en la entrevista base (PR #33, preguntas 12, 15, 19 y 22) y las aprobó el 2026-12-09. Las reglas viven en `v2/rulepacks/rnc_calidad.json` (`rulepack.v1`), no en el código.

- **Tipo de documento (`doc_type`):** `rnc_calidad`: reporte de no conformidad con acción correctiva y **reglas de acción con parámetros** para evitar que el proceso se salga de control.
- **Por qué el RNC:** es lo que Marisol pidió mostrar. Junta sus 3 errores reales en un solo documento.
- **Solo este documento en el demo.** `v2/rulepacks/reporte_8d.json` sigue en el repo (decisión 23) como prueba técnica del motor genérico, pero no entra al guion.
- **Aprobadora:** en los ejemplos y en el demo aparece como **«Marisol»**, solo su nombre y sin apellido, como ella pidió. Las demás personas del caso son ficticias.
- **Caso ficticio completo:** ver [`docs/v2/dominio/caso-ficticio.md`](dominio/caso-ficticio.md) (empresa «FICTICIA», nombres 100 % ficticios, correos `.example`, sin datos reales ni texto literal de normas de pago).

### Regla 1 · `current_document_revision` (`RNC-DOC-01`) · Documento vigente en piso
- **Cumple cuando:** el RNC contiene `Documento vigente: XXX-### Rev. ##` y `Copias obsoletas retiradas de piso: Sí`.
- **Falla cuando:** la acción no dice qué revisión queda vigente ni confirma que se retiraron las copias anteriores. Es su error 1: «Rev. 5 en sistema, Rev. 4 en piso».

### Regla 2 · `fmea_control_plan_updated` (`RNC-AMEF-01`) · AMEF y plan de control
- **Cumple cuando:** el RNC contiene `AMEF actualizado: AMEF-### Rev. ##` y `Plan de control actualizado: PC-### Rev. ##`, y **no** contiene promesas absolutas (`imposible que vuelva a ocurrir`, `cero defectos para siempre`).
- **Falla cuando:** la acción se queda en «se capacitó al operador» sin revisar los modos de falla ni actualizar los controles. Es su error 2.

### Regla 3 · `reaction_plan_parameters` (`RNC-REAC-01`) · Plan de reacción con parámetros
- **Cumple cuando:** el RNC contiene `Plan de reacción:`, `Parámetro controlado: …`, `Límite de control: …` con un valor numérico y `Acción si sale de control: … (Responsable: …)`.
- **Falla cuando:** no dice qué se vigila, con qué límite, qué se hace si se sale de control ni quién lo hace. Ataca su error 3, la recurrencia.

### Compuerta de cierre · no es una regla, es un candado
- Si el RNC dice `Estado: Cerrada`, debe traer `Validación de eficacia: …` con evidencia objetiva (PPM, gráfica de control o análisis de proceso) y `Fecha de validación: YYYY-MM-DD`.
- Si falta la evidencia, el checker responde **cierre bloqueado**. El writer nunca escribe `Estado: Cerrada` ni inventa evidencia: sin evidencia en la nota, el RNC queda `Abierta, en validación de eficacia`.
- La compuerta vive en el paquete (`closure_gate`, campo opcional de `rulepack.v1`) y no cuenta en el 0/3 → 3/3.

---

## 3. Historias de usuario y criterios de aceptación (Marisol + Carlos)

### HU-1 · Quien escribe el reporte (Producción)
- **Dado** que se captura una nota de hallazgo para `rnc_calidad` (`POST /v2/notes`),
- **Cuando** se solicita `POST /v2/drafts` (y se evalúa con `POST /v2/check`),
- **Entonces** el sistema genera un borrador aplicando **únicamente** las lecciones en estado `approved` para `rnc_calidad` y devuelve el resultado del checker regla por regla.

### HU-2 · Aprobar lección en el chat (Calidad)
- **Dado** que un borrador falla una regla y la revisora de Calidad comenta la corrección en el chat (`POST /v2/chat`, en modo sin modelo o con adaptador LLM autorizado),
- **Cuando** el chat propone una lección en estado `proposed` y la revisora hace clic en **[Aprobar]** (`POST /v2/lessons/{id}/approve` con `reviewed_by`, `approved_by` y `reason`; el servidor sella `reviewed_at`),
- **Entonces** la lección pasa a `approved` en una nueva fila append-only, el documento se regenera cumpliendo la regla, y la skill `SKILL.md` (`GET /v2/skills/rnc_calidad`) incrementa versión incluyendo la nueva regla.

### HU-3 · Corrección puntual «Solo este documento» (Calidad)
- **Dado** que la revisora de Calidad comenta una corrección que aplica únicamente al caso actual y recibe la tarjeta de acciones en el chat,
- **Cuando** hace clic en **[Solo este documento]**,
- **Entonces** el sistema corrige el borrador actual **sin** crear ni aprobar una regla en el historial de lecciones y **sin** modificar la `SKILL.md`.

### HU-4 · Descartar lección propuesta (Calidad)
- **Dado** que existe una lección propuesta en estado `proposed` (generada vía `POST /v2/chat` o `POST /v2/feedback`),
- **Cuando** la revisora hace clic en **[Descartar]** (`POST /v2/lessons/{id}/reject` con `reviewed_by` y `reason`; el servidor sella `reviewed_at`),
- **Entonces** se inserta una nueva versión en estado `rejected` (`approved_by: null`), la lección no entra al writer y no modifica la `SKILL.md`.

### HU-5 · Retirar una lección aprobada (Calidad)
- **Dado** que una lección está en estado `approved` y forma parte de la versión vigente de `SKILL.md` para `rnc_calidad`,
- **Cuando** la regla cambia o queda obsoleta y la revisora hace clic en **[Retirar]** (`POST /v2/lessons/{id}/retire` con `reviewed_by` y `reason`; el servidor sella `reviewed_at`),
- **Entonces** se inserta una nueva versión append-only en estado `retired` (`approved_by: null`), la `SKILL.md` en `GET /v2/skills/rnc_calidad` incrementa su versión **sin** esa regla, y los borradores posteriores dejan de aplicarla.

### HU-6 · Cierre solo con eficacia validada (Calidad)
- **Dado** que un RNC cumple las 3 reglas pero la nota no trae evidencia de eficacia,
- **Cuando** se genera el borrador o alguien escribe `Estado: Cerrada`,
- **Entonces** el borrador queda `Abierta, en validación de eficacia` y `POST /v2/check` responde **cierre bloqueado** hasta que haya `Validación de eficacia:` con PPM, gráfica de control o análisis de proceso, y su fecha.

### HU-7 · Auditor interno / externo
- **Dado** que un auditor consulta `GET /v2/lessons`, `GET /v2/lessons/{id}/history`, `GET /v2/audit?format=csv` y `GET /v2/skills/rnc_calidad`,
- **Cuando** inspecciona una lección aprobada, rechazada o retirada,
- **Entonces** ve la secuencia completa append-only (`proposed` → `approved` → `retired` o `proposed` → `rejected`) con `source`, `reviewed_by`, `approved_by` (solo en `approved`), `reviewed_at`, `doc_type`, `rule_ref` y `reason`, y confirma que ninguna fila histórica puede ser modificada ni eliminada en SQLite.

---

## 4. Flujo de entrada y avisos (Fernando · n8n)

1. **Entrada de nota:** Un flujo de n8n recibe una nota de hallazgo (webhook/formulario), la registra con `POST /v2/notes` y solicita el borrador con `POST /v2/drafts` en la API local (`http://127.0.0.1:8787`).
2. **Detección de brecha:** Si `POST /v2/check` reporta fallos o se crea una lección `proposed` vía `POST /v2/feedback`, n8n envía un aviso a Calidad indicando folio, reglas fallidas y un **enlace al chat local** para revisar.
3. **Regla de seguridad de aprobación:** El aviso **nunca** incluye un enlace `GET` que apruebe la lección al abrirse; cualquier cambio de estado ocurre exclusivamente por acción explícita (`POST`).
4. **Post-aprobación:** Tras aprobar o retirar una lección, n8n puede consultar `GET /v2/skills/rnc_calidad` (o `GET /v2/audit?format=csv`) para distribuir la skill actualizada o respaldar evidencia de auditoría.

---

## 5. Contrato, estados y requisitos no funcionales (Frank)

### Esquema `lesson.v3` (ejemplo ficticio aprobado)
```json
{
  "schema_version": "lesson.v3",
  "lesson_id": "lsn_rnc_doc_rev_001",
  "version": 2,
  "doc_type": "rnc_calidad",
  "rule_type": "current_document_revision",
  "rule_ref": "RNC-DOC-01",
  "trigger": "RNC cuya acción no dice qué revisión queda vigente en piso",
  "rule": "Incluir Documento vigente: XXX-### Rev. ## y Copias obsoletas retiradas de piso: Sí.",
  "source": {
    "doc_type": "rnc_calidad",
    "document_id": "RNC-2026-118",
    "chat_message_id": "msg_001"
  },
  "state": "approved",
  "reviewed_by": "Marisol",
  "approved_by": "Marisol",
  "reviewed_at": "2026-12-09T20:00:00Z",
  "reason": "En sistema está la Rev. 05 y en piso seguía la Rev. 04; un auditor lo levanta como no conformidad mayor.",
  "created_at": "2026-12-09T19:55:00Z"
}
```

### Reglas de trazabilidad y máquina de estados (append-only, aprobadas por Marisol)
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
- `POST /v2/chat` (recibe mensaje de revisión + documento; devuelve la lección `proposed` y las acciones posibles: aprobar, solo este documento, descartar; usa el adaptador de modelo de la decisión 25 si está configurado y autorizado; si no, o si falla, usa el modo sin modelo. La respuesta dice quién interpretó el mensaje: `interpreted_by`)
- `GET /v2/lessons` (filtros opcionales: `doc_type`, `state`)
- `GET /v2/lessons/{id}/history`
- `POST /v2/lessons/{id}/approve`
- `POST /v2/lessons/{id}/reject`
- `POST /v2/lessons/{id}/retire`
- `GET /v2/skills` y `GET /v2/skills/{doc_type}` (skill vigente y versiones en formato `SKILL.md`)
- `GET /v2/audit?format=csv` (exportación auditable del historial)

### Requisitos no funcionales
- **Stack:** TypeScript ejecutado directo en Node 26 (decisión 20), solo módulos integrados (`node:http`, `node:sqlite`, `node:test`, `node:crypto`). Cero `npm install`, cero `node_modules`.
- **Red:** Escucha en `127.0.0.1:8787` por defecto. Exponer a internet requiere T2 (Decisión 11). Ningún cambio de estado por `GET`.
- **Protección de la aprobación (revisión de D3):** CORS solo para el origen de la propia app (lista configurable, nunca `*`); un `Origin` no permitido recibe `403`. Todo `POST` exige `Content-Type: application/json` o recibe `415`. n8n llama desde su servidor y no necesita CORS.
- **Hora de auditoría:** en las transiciones por HTTP, `reviewed_at` lo sella el servidor en UTC; se ignora el que mande el cliente.
- **Persistencia:** SQLite fuera del repo (`~/.local/share/scribe-v2/v2.db` por defecto) con triggers `BEFORE UPDATE` y `BEFORE DELETE` que abortan mutaciones.
- **Modo sin modelo:** El chat debe funcionar 100 % offline con frases guiadas / botones de intención para pruebas y respaldo del demo.

### Adaptador de modelo para el chat (decisión 25, perímetro T2 del #43)

**Para qué sirve:** que Marisol escriba como habla. Por ejemplo, «en piso siguen con la hoja vieja» no trae ninguna palabra clave y el modelo la reconoce como `RNC-DOC-01`.

**Qué hace el modelo, y nada más:** lee el mensaje de la revisora y elige **una regla del paquete** (`rule_ref`) o `null`.
- No escribe el documento.
- No aprueba nada.
- No decide el cierre.
- No inventa reglas fuera del paquete.

El writer sigue siendo determinista y toda aprobación sigue siendo un `POST` de una persona.

**Un solo adaptador compatible con OpenAI** (`POST {base_url}/chat/completions`, con el `fetch` nativo de Node y sin dependencias), con hasta dos destinos en orden:
1. **Principal:** NVIDIA NIM, `https://integrate.api.nvidia.com/v1`, con un modelo de instrucción marcado «Free Endpoint».
2. **Plan B:** LM Studio en la laptop del demo (la MacBook de Frank), `http://127.0.0.1:1234/v1`, iniciado con `lms server start` **sin** `--bind 0.0.0.0` y con «Serve on Local Network» apagado. **Nunca en LT-01** (`AGENTS.md`: sin modelos locales en el nodo) y nunca expuesto a la red.
3. **Respaldo final:** el modo sin modelo, por `keywords`.

**Cuándo cae al siguiente destino:** si el actual no está configurado, tarda más del timeout (4 s por defecto), da error HTTP o responde algo que no es JSON con un `rule_ref` del paquete.

**Qué se envía:** solo el mensaje y la lista de reglas del paquete (`rule_ref` y `description`). No se envían el documento, nombres de personas ni datos reales, y todo el contenido del demo es ficticio. Parámetros: `temperature: 0`, respuesta en JSON `{"rule_ref": "<de la lista>" | null}`.

**Configuración** por variables de entorno:
- `SCRIBE_MODEL_BASE_URL`, `SCRIBE_MODEL_NAME`, `SCRIBE_MODEL_API_KEY`;
- `SCRIBE_MODEL_FALLBACK_BASE_URL`, `SCRIBE_MODEL_FALLBACK_NAME`;
- `SCRIBE_MODEL_TIMEOUT_MS`.

La llave de NIM vive solo en 1Password (`op://Hackathon/NVIDIA-NIM/credential`, en `v2/.env.example`) y se inyecta con `op run --env-file=v2/.env.example -- node v2/src/server/main.ts`. Nunca va en el repo, en logs, en respuestas HTTP ni en `/health`.

**Transparencia:**
- `POST /v2/chat` responde `interpreted_by: "model:<nombre>" | "model_fallback:<nombre>" | "keywords"`, y el chat lo muestra.
- El `trigger` de la lección guarda el mensaje original.
- `/health` dice qué modo está configurado, sin llamar a la red y sin mostrar la llave.

---

## 6. Métrica de éxito (Carlos + Claude)

### A. Demostración del mecanismo (writer determinista, sin LLM)
- Sobre los casos ficticios (`case-01` a `case-04` de `rnc_calidad`; el paquete `reporte_8d` conserva su propia prueba 0/3 → 3/3):
  - **Sin lecciones aprobadas:** `0/3` reglas por documento (`0 %`).
  - **Con las 3 lecciones aprobadas:** `3/3` reglas por documento (`100 %`) en casos nuevos no vistos al crear la lección.
  - **Tras retirar 1 lección (`retired`):** la `SKILL.md` sube de versión sin esa regla y el borrador deja de aplicarla, verificando control de obsolescencia.
  - **Compuerta de cierre:** ningún caso llega a `Estado: Cerrada` sin evidencia de eficacia en la nota.
- **Nota de honestidad metodológica (igual que en v1):** con un writer determinista, el salto de `0/3` a `3/3` demuestra el **mecanismo** (compuerta humana, trazabilidad append-only y generación de skills), **no** la calidad general ni la confiabilidad de un modelo de lenguaje.

### B. Evaluación separada del adaptador de chat con modelo (decisión 25)
- Si se activa un LLM en `POST /v2/chat`, se evalúa **por separado** qué tan bien convierte mensajes en lenguaje natural de Calidad en la lección `proposed` correcta (precisión de intención / regla propuesta y tasa de falsos positivos frente a correcciones «solo este documento»).
- **Conjunto de evaluación:** `v2/eval/chat_messages.json` tiene 24 mensajes ficticios en español de Calidad, 6 por regla del RNC y 6 que no corresponden a ninguna. Cada mensaje trae su `rule_ref` esperado. La mitad usa palabras clave del paquete y la otra mitad está escrita como habla la gente de piso, sin esas palabras.
- **Métrica:** aciertos de `rule_ref` con el modelo frente a palabras clave, sobre los mismos 24 mensajes, y falsos positivos en los 6 mensajes sin regla. Se reporta tal cual. Si el modelo no supera a las palabras clave, el demo se hace sin modelo.
- La evaluación llama a la API, así que solo corre dentro del perímetro T2 autorizado en el #43.

---

## 7. Fuera de alcance (Todo el equipo)

- Modificar la demo pública v1 (`docs/demo/`, `docs/corrige/`) o el código Python de v1 (`src/`, `experiments/`).
- Incluir documentos reales de empresas, datos personales reales (incluidos nombres reales en datos de ejemplo) o texto literal de normas ISO de pago.
- Autenticación multiusuario empresarial, despliegue en producción o túnel público sin `L4_DECISION` (Decisión 11).
- Reglas subjetivas evaluadas por juez LLM (quedan como «revisión manual de Calidad»).
- **Plan de escalación por criticidad (siguiente versión).** Marisol pide que el chat resuelva lo ya identificado de forma sistemática y que a ella solo le lleguen, por el plan de escalación, las decisiones críticas que pueden afectar al cliente final o incumplir regulación. Para el demo, toda aprobación pasa por ella.

---

## 8. Trazabilidad SPEC → Misiones de v2 (`v2/`)

Detalle y prompts en [MISIONES_DEVIN.md](MISIONES_DEVIN.md).

| Misión | Issue | Componente | Comando de verificación |
|---|---|---|---|
| D1 | #35 | `v2/package.json`, `v2/contract/`, `v2/spec.manifest.json`, `v2/src/engine/lesson.ts`, `v2/src/engine/rulepack.ts`, `v2/rulepacks/reporte_8d.json` | `node --test v2/test/` |
| D2 | #36 | `v2/src/engine/` (`checker`, `writer`, `skills`), `v2/fixtures/reporte_8d/` | `node --test v2/test/` |
| D3 | #37 | `v2/src/server/` (`store`, `main`) | `node --test v2/test/` |
| D4 | por abrir | `v2/rulepacks/rnc_calidad.json`, `closure_gate` en checker y writer, `v2/fixtures/rnc_calidad/` | `node --test v2/test/` |
| D5 | #37 | Chat sin modelo y endpoints restantes de `/v2` | `node --test v2/test/` |
| D6 | #38 | `v2/src/web/` (chat de Marisol + aprobación 1 clic + vista `SKILL.md`) | `node --test v2/test/` y captura |
| M6 | #39 | `docs/v2/n8n/` (workflows exportados + guía `curl`) | `curl` contra API local |
| D7 | #40 | `v2/scripts/smoke.sh` (E2E completo + apagado limpio) | `bash v2/scripts/smoke.sh` |
