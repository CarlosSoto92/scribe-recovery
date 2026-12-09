# Workflow n8n para Scribe/Recovery v2 local

Este workflow usa exclusivamente la demo local y datos ficticios. La implementación real del repositorio es `experiments/webapp.py`: no expone una API JSON ni endpoints `/v2/*`; sirve HTML y formularios con estado append-only en SQLite.

## Importar y configurar

1. Importa `nota-a-leccion-local.json` desde n8n.
2. Define `LOCAL_API_BASE_URL` en n8n. El valor predeterminado del workflow es `http://127.0.0.1:8787` (n8n y API en `LT-01`).
3. Para el nodo `Avisar a Marisol`, configura en n8n una credencial SMTP existente y las variables `N8N_NOTIFICATION_FROM` y `MARISOL_NOTIFICATION_EMAIL`. El JSON no contiene credenciales; los valores `example.invalid` son solo placeholders ficticios.
4. Arranca la demo desde la raíz del repo con `python3 experiments/webapp.py --port 8787 --db <ruta-temporal-fuera-del-repo>`.

## Contrato real usado

| Paso | Método y ruta | Datos |
|---|---|---|
| CSRF | `GET /` | Obtiene el formulario HTML y el campo oculto `csrf`. |
| Borrador | `POST /action/draft` | Form-urlencoded: `csrf`. La respuesta HTML contiene `draft_id`. |
| Lección propuesta | `POST /action/feedback` | Form-urlencoded: `csrf`, `draft_id`, `reviewer`, `rating`, `comment`, `target`. La API crea `feedback.v1` y `lesson.v1` en estado `proposed`. |
| Aviso | nodo Email de n8n | Se envía a la dirección configurada por variable; no se embebe una dirección real. |

La API requiere CSRF y usa `application/x-www-form-urlencoded`; los nodos Code extraen los valores de HTML sin insertar credenciales ni instrucciones ocultas.

## curl ficticios reproducibles

```bash
API_BASE="${LOCAL_API_BASE_URL:-http://127.0.0.1:8787}"
COOKIE="$(mktemp)"
CSRF="$(curl -sS -c "$COOKIE" "$API_BASE/" | sed -n 's/.*name="csrf" value="\([^"]*\)".*/\1/p')"
curl -sS -b "$COOKIE" -c "$COOKIE" "$API_BASE/" | grep -q 'Scribe'
```

```bash
curl -sS -b "$COOKIE" -c "$COOKIE" -X POST "$API_BASE/action/draft" \
  -H 'Content-Type: application/x-www-form-urlencoded' \
  --data-urlencode "csrf=$CSRF" | tee draft.html | grep -q 'draft_id'
DRAFT_ID="$(sed -n 's/.*name="draft_id" value="\([^"]*\)".*/\1/p' draft.html | head -n 1)"
```

```bash
curl -sS -b "$COOKIE" -c "$COOKIE" -X POST "$API_BASE/action/feedback" \
  -H 'Content-Type: application/x-www-form-urlencoded' \
  --data-urlencode "csrf=$CSRF" \
  --data-urlencode "draft_id=$DRAFT_ID" \
  --data-urlencode 'reviewer=Marisol' \
  --data-urlencode 'rating=2' \
  --data-urlencode 'comment=Falta la duración en la nota ficticia.' \
  --data-urlencode 'target=f1' | grep -q 'Lección propuesta'
```

El Email de n8n no se prueba con curl porque es un paso de n8n, no un endpoint de la API. Todos los textos son sintéticos.

## Referencias y límites

Esta revisión del repositorio no contiene `docs/v2/EQUIPO.md` ni `docs/v2/PLAN.md`. Los endpoints anteriores se verificaron contra `experiments/webapp.py` y `experiments/test_webapp.py`. No se incluyen secretos, API keys, tokens, IDs de Drive ni prompts internos.
