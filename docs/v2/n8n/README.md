# Workflows n8n para Scribe/Recovery v2

## `reclamo-8d.json`: captura RNC ficticia

Importa este JSON desde n8n. El formulario «Nueva no conformidad RNC (ficticia)» captura folio, origen, descripción, disposición y los campos de las tres reglas RNC. El flujo crea un `note.v2`, llama a `POST /v2/notes` y después a `POST /v2/drafts` con `{ "doc_type": "rnc_calidad", "note_id": "..." }`. La respuesta del draft ya incluye `check.passed`, `check.total`, `check.results` y, cuando aplica, `check.closure`.

El resultado final lista los `rule_ref` con `ok: false`; si `closure` es `blocked`, añade que falta validar eficacia con evidencia objetiva. El enlace `http://127.0.0.1:8787/` abre el chat local y no aprueba nada. El correo es opcional y está desactivado. La aprobadora aparece únicamente como «Marisol».

Configura `LOCAL_API_BASE_URL`, cuyo valor predeterminado es `http://127.0.0.1:8787`. Las revisiones documentales se normalizan a dos dígitos: `Rev 5` se envía como `Rev. 05` para el documento, AMEF y plan de control. Para habilitar el nodo de correo, configura una credencial SMTP en n8n y `N8N_NOTIFICATION_FROM` y `QUALITY_REVIEWER_EMAIL`; el valor de ejemplo del destinatario es `revisora@example.invalid`.

### Datos fijados para la demo

El nodo `Generar borrador y check` tiene pinned data basado en el ANTES ficticio del folio `RNC-2026-118`, de Vidrio Automotriz FICTICIA: 0/3, los tres resultados con `ok: false` y `closure: open`. Para pasar a la respuesta DESPUÉS, sustituye el pin por el objeto de borrador del caso que tenga `check.passed: 3`, `check.total: 3` y las tres entradas de `check.results` con `ok: true`. En n8n abre el nodo y elige **Unpin data** cuando el servidor D5 esté disponible; vuelve a ejecutar el flujo para usar respuestas reales.

La API y el servidor v2 se incorporan con la misión D5 de Devin. Hasta entonces, los `curl` siguientes describen el contrato y requieren que el servidor esté levantado.

## Contrato y curl

### Registrar nota: `POST /v2/notes`

```bash
API_BASE="${LOCAL_API_BASE_URL:-http://127.0.0.1:8787}"
curl -sS -X POST "$API_BASE/v2/notes" -H 'Content-Type: application/json' \
  --data '{"schema_version":"note.v2","note_id":"RNC-2026-118","doc_type":"rnc_calidad","synthetic":true,"facts":[{"text":"Folio: RNC-2026-118","rule_type":null},{"text":"Origen: Gemba","rule_type":null},{"text":"Descripción: Hallazgo ficticio de producto.","rule_type":null},{"text":"Disposición: Segregar material ficticio para revisión.","rule_type":null},{"text":"Causa raíz: Causa ficticia pendiente de verificar.","rule_type":null},{"text":"Acción correctiva: Ajuste ficticio pendiente.","rule_type":null},{"text":"Documento vigente: HV-112 Rev. 05\nCopias obsoletas retiradas de piso: Sí","rule_type":"current_document_revision"},{"text":"AMEF actualizado: AMEF-017 Rev. 07\nPlan de control actualizado: PC-017 Rev. 10","rule_type":"fmea_control_plan_updated"},{"text":"Plan de reacción:\nParámetro controlado: presión ficticia\nLímite de control: 12 unidades\nAcción si sale de control: detener y notificar (Responsable: operadora ficticia)","rule_type":"reaction_plan_parameters"}]}'
```

### Generar borrador y ejecutar checker: `POST /v2/drafts`

```bash
curl -sS -X POST "$API_BASE/v2/drafts" -H 'Content-Type: application/json' \
  --data '{"doc_type":"rnc_calidad","note_id":"RNC-2026-118"}'
```

El borrador utiliza solamente hechos sin regla y reglas de hechos ya aprobados. La API devuelve el texto y el checker juntos; no se hace una llamada separada a `/v2/check`.

## Puente temporal v1

`v1-puente/` contiene el flujo previo contra la app HTML de `experiments/webapp.py`, que extrae CSRF. Es un puente temporal contra la app v1; se retira cuando el servidor v2 esté disponible.

## Privacidad

Todos los datos de ejemplo son ficticios. No se incluyen secretos, credenciales, API keys, tokens, IDs de Drive ni prompts internos. No se llama a Gemini ni a otros modelos.
