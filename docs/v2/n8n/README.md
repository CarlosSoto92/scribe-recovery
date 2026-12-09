# Workflows n8n para Scribe/Recovery v2

## `reclamo-8d.json` (flujo principal)

Es el flujo de demostración para Calidad: formulario ficticio → nota RNC → borrador JSON → checker → resultado en la pantalla final del formulario. Cuando hay fallas, el mensaje incluye el folio, los `rule_ref` fallidos y un enlace al chat local `http://127.0.0.1:8787/`. Ese enlace solo abre el chat; nunca aprueba una lección por `GET`. La aprobadora de ejemplo es **Elena Vargas (FICTICIA)**.

Importa el JSON en n8n y configura:

- `LOCAL_API_BASE_URL`: opcional; por defecto `http://127.0.0.1:8787`.
- No hay credenciales embebidas. El nodo de correo está desactivado; si se habilita, configura una credencial SMTP desde n8n y `N8N_NOTIFICATION_FROM`/`MARISOL_NOTIFICATION_EMAIL` con valores ficticios o de tu entorno.

El formulario contiene `folio`, `cliente`, `producto`, `D2 problema`, `D3 contención`, `D4 causa` y `D7 prevención`. Usa solo datos ficticios.

### Pinned data

Los nodos `Generar borrador v2` y `Comprobar reglas RNC` tienen respuestas fijadas para que el demo pueda mostrarse antes de que exista el servidor v2. En n8n, abre cada nodo, selecciona **Unpin** y ejecuta de nuevo cuando la API v2 esté disponible. En ese momento las respuestas vendrán de `/v2/drafts` y `/v2/check`.

## Contrato JSON v2

| Paso | Endpoint | Payload ficticio |
|---|---|---|
| Registrar nota | `POST /v2/notes` | `folio`, `doc_type: rnc_calidad`, `synthetic: true`, cliente/producto y secciones D2/D3/D4/D7. |
| Borrador | `POST /v2/drafts` | `note_id`, `folio`, `doc_type`, `synthetic`, texto. |
| Checker | `POST /v2/check` | `draft_id`, `doc_type`, `folio`, texto. |
| Revisión | `GET http://127.0.0.1:8787/` | Chat local; la aprobación real debe ser una acción `POST`, nunca un enlace aprobador. |

## curl por paso

```bash
API_BASE="${LOCAL_API_BASE_URL:-http://127.0.0.1:8787}"
curl -sS -X POST "$API_BASE/v2/notes" -H 'Content-Type: application/json' \
  --data '{"folio":"8D-2026-001","doc_type":"rnc_calidad","synthetic":true,"client":"Cliente FICTICIO","product":"Producto FICTICIO","sections":{"D2":"Hallazgo ficticio de trazabilidad.","D3":"Separar lote ficticio.","D4":"Causa ficticia pendiente.","D7":"Actualizar control ficticio."}}'
```

```bash
curl -sS -X POST "$API_BASE/v2/drafts" -H 'Content-Type: application/json' \
  --data '{"note_id":"note-ficticio-001","folio":"8D-2026-001","doc_type":"rnc_calidad","synthetic":true,"text":"Reporte RNC ficticio para revisión de Calidad."}'
```

```bash
curl -sS -X POST "$API_BASE/v2/check" -H 'Content-Type: application/json' \
  --data '{"draft_id":"draft-ficticio-001","doc_type":"rnc_calidad","folio":"8D-2026-001","text":"Reporte RNC ficticio para revisión de Calidad."}'
```

Los `curl` requieren que la API v2 esté levantada; mientras tanto, usa los datos fijados del workflow para la demo visual.

## `v1-puente/`

Contiene el workflow anterior contra `experiments/webapp.py`, que usaba HTML y CSRF. Es un puente temporal y se retira cuando la API v2 esté disponible; no forma parte del flujo principal.

## Límites y seguridad

No se incluyen secretos, credenciales, API keys, tokens, IDs de Drive, nombres reales ni prompts internos. No se llama a Gemini ni a ningún modelo externo. La integración no crea enlaces que aprueben lecciones al abrirse.
