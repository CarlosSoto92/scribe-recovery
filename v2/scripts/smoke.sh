#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
V2_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
TMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/scribe-v2-smoke.XXXXXX")"
DB_PATH="$TMP_DIR/smoke.db"
SERVER_LOG="$TMP_DIR/server.log"
SERVER_PID=""

cleanup() {
  local exit_code=$?
  if [[ -n "$SERVER_PID" ]] && kill -0 "$SERVER_PID" 2>/dev/null; then
    kill "$SERVER_PID" 2>/dev/null || true
    for _ in $(seq 1 20); do
      if ! kill -0 "$SERVER_PID" 2>/dev/null; then
        break
      fi
      sleep 0.1
    done
    if kill -0 "$SERVER_PID" 2>/dev/null; then
      kill -9 "$SERVER_PID" 2>/dev/null || true
    fi
  fi
  rm -rf "$TMP_DIR"
  if [[ $exit_code -ne 0 ]]; then
    echo "SMOKE FAILED (exit $exit_code)" >&2
  fi
  exit "$exit_code"
}
trap cleanup EXIT INT TERM

PORT="$(node -e '
  const net = require("node:net");
  const s = net.createServer();
  s.listen(0, "127.0.0.1", () => {
    console.log(s.address().port);
    s.close();
  });
')"
BASE_URL="http://127.0.0.1:${PORT}"

echo "==> Starting Scribe/Recovery v2 server on ${BASE_URL} (db: ${DB_PATH})"
node "$V2_ROOT/src/server/main.ts" --db "$DB_PATH" --port "$PORT" >"$SERVER_LOG" 2>&1 &
SERVER_PID="$!"

ready=0
for _ in $(seq 1 50); do
  if curl --noproxy '127.0.0.1,localhost' -sS -f "${BASE_URL}/health" >/dev/null 2>&1; then
    ready=1
    break
  fi
  sleep 0.1
done
if [[ "$ready" -ne 1 ]]; then
  echo "ERROR: server failed to become healthy. Log:" >&2
  cat "$SERVER_LOG" >&2
  exit 1
fi

assert_json() {
  local json="$1"
  local expr="$2"
  local label="$3"
  JSON_INPUT="$json" node -e "
    const data = JSON.parse(process.env.JSON_INPUT);
    if (!($expr)) {
      console.error('Assertion failed: $label');
      console.error(JSON.stringify(data, null, 2));
      process.exit(1);
    }
  "
  echo "  [OK] $label"
}

json_field() {
  local json="$1"
  local expr="$2"
  JSON_INPUT="$json" node -e "
    const data = JSON.parse(process.env.JSON_INPUT);
    console.log($expr);
  "
}

echo "==> 1. Health, OpenAPI, Web UI, and doc-types"
HEALTH="$(curl --noproxy '127.0.0.1,localhost' -sS -f "${BASE_URL}/health")"
assert_json "$HEALTH" 'data.status === "ok"' "GET /health -> ok"

OPENAPI="$(curl --noproxy '127.0.0.1,localhost' -sS -f "${BASE_URL}/openapi.json")"
assert_json "$OPENAPI" 'data.openapi === "3.1.0"' "GET /openapi.json -> 3.1.0"

UI_STATUS="$(curl --noproxy '127.0.0.1,localhost' -sS -o /dev/null -w '%{http_code}' "${BASE_URL}/")"
[[ "$UI_STATUS" == "200" ]] || { echo "Expected 200 on /, got $UI_STATUS" >&2; exit 1; }
echo "  [OK] GET / -> 200 (web chat UI)"

DOC_TYPES="$(curl --noproxy '127.0.0.1,localhost' -sS -f "${BASE_URL}/v2/doc-types")"
assert_json "$DOC_TYPES" 'data.doc_types.some(d => d.doc_type === "rnc_calidad") && data.doc_types.some(d => d.doc_type === "reporte_8d")' "GET /v2/doc-types lists rnc_calidad and reporte_8d"

echo "==> 2. Register case-01 note (RNC-2026-118) and verify 0/3 baseline"
NOTE_STATUS="$(curl --noproxy '127.0.0.1,localhost' -sS -o "$TMP_DIR/note_resp.json" -w '%{http_code}' -X POST "${BASE_URL}/v2/notes" \
  -H 'Content-Type: application/json' \
  --data-binary @"$V2_ROOT/fixtures/rnc_calidad/case-01.json")"
[[ "$NOTE_STATUS" == "201" ]] || { echo "Expected 201 on POST /v2/notes, got $NOTE_STATUS" >&2; exit 1; }
echo "  [OK] POST /v2/notes -> 201 (RNC-2026-118)"

BEFORE_DRAFT="$(curl --noproxy '127.0.0.1,localhost' -sS -f -X POST "${BASE_URL}/v2/drafts" \
  -H 'Content-Type: application/json' \
  -d '{"doc_type":"rnc_calidad","note_id":"RNC-2026-118"}')"
assert_json "$BEFORE_DRAFT" 'data.check.passed === 0 && data.check.total === 3 && data.check.closure === "open" && !data.text.includes("Estado: Cerrada")' "POST /v2/drafts (sin lecciones) -> 0/3, closure=open, nunca Estado: Cerrada"

echo "==> 3. Closure gate: blocked without efficacy evidence, valid with objective evidence"
BLOCKED_CHECK="$(curl --noproxy '127.0.0.1,localhost' -sS -f -X POST "${BASE_URL}/v2/check" \
  -H 'Content-Type: application/json' \
  -d '{"doc_type":"rnc_calidad","text":"Folio: RNC-2026-118\nAcción correctiva: se capacitó. Es imposible que vuelva a ocurrir.\nEstado: Cerrada."}')"
assert_json "$BLOCKED_CHECK" 'data.passed === 0 && data.closure === "blocked" && typeof data.closure_message === "string"' "POST /v2/check (antes) -> 0/3 y closure=blocked"

echo "==> 4. Chat sin modelo propone las 3 reglas de rnc_calidad"
CHAT1="$(curl --noproxy '127.0.0.1,localhost' -sS -f -X POST "${BASE_URL}/v2/chat" \
  -H 'Content-Type: application/json' \
  -d '{"doc_type":"rnc_calidad","document_id":"RNC-2026-118","message":"En piso sigue la Rev. 04 obsoleta y no retiraron las copias."}')"
assert_json "$CHAT1" 'data.mode === "no_model" && data.matched_rule_ref === "RNC-DOC-01" && data.proposed_lesson.state === "proposed"' "POST /v2/chat -> propone RNC-DOC-01"
ID1="$(json_field "$CHAT1" 'data.proposed_lesson.lesson_id')"

CHAT2="$(curl --noproxy '127.0.0.1,localhost' -sS -f -X POST "${BASE_URL}/v2/chat" \
  -H 'Content-Type: application/json' \
  -d '{"doc_type":"rnc_calidad","document_id":"RNC-2026-118","message":"Si cambia el proceso hay que actualizar el AMEF y el plan de control."}')"
assert_json "$CHAT2" 'data.matched_rule_ref === "RNC-AMEF-01" && data.proposed_lesson.state === "proposed"' "POST /v2/chat -> propone RNC-AMEF-01"
ID2="$(json_field "$CHAT2" 'data.proposed_lesson.lesson_id')"

CHAT3="$(curl --noproxy '127.0.0.1,localhost' -sS -f -X POST "${BASE_URL}/v2/chat" \
  -H 'Content-Type: application/json' \
  -d '{"doc_type":"rnc_calidad","document_id":"RNC-2026-118","message":"Falta plan de reacción con parámetro controlado, límite y responsable."}')"
assert_json "$CHAT3" 'data.matched_rule_ref === "RNC-REAC-01" && data.proposed_lesson.state === "proposed"' "POST /v2/chat -> propone RNC-REAC-01"
ID3="$(json_field "$CHAT3" 'data.proposed_lesson.lesson_id')"

echo "==> 5. Security guards: GET approve -> 405, text/plain -> 415, foreign Origin -> 403"
GET_APPROVE_STATUS="$(curl --noproxy '127.0.0.1,localhost' -sS -o /dev/null -w '%{http_code}' "${BASE_URL}/v2/lessons/${ID1}/approve")"
[[ "$GET_APPROVE_STATUS" == "405" ]] || { echo "Expected 405 on GET approve, got $GET_APPROVE_STATUS" >&2; exit 1; }
echo "  [OK] GET /v2/lessons/${ID1}/approve -> 405"

PLAIN_STATUS="$(curl --noproxy '127.0.0.1,localhost' -sS -o /dev/null -w '%{http_code}' -X POST "${BASE_URL}/v2/lessons/${ID1}/approve" \
  -H 'Content-Type: text/plain' \
  -d '{"reviewed_by":"Atacante","reason":"CSRF"}')"
[[ "$PLAIN_STATUS" == "415" ]] || { echo "Expected 415 on text/plain POST, got $PLAIN_STATUS" >&2; exit 1; }
echo "  [OK] POST text/plain -> 415"

ORIGIN_STATUS="$(curl --noproxy '127.0.0.1,localhost' -sS -o /dev/null -w '%{http_code}' -X POST "${BASE_URL}/v2/lessons/${ID1}/approve" \
  -H 'Content-Type: application/json' \
  -H 'Origin: https://sitio-cualquiera.example' \
  -d '{"reviewed_by":"Atacante","reason":"CSRF origin"}')"
[[ "$ORIGIN_STATUS" == "403" ]] || { echo "Expected 403 on foreign Origin, got $ORIGIN_STATUS" >&2; exit 1; }
echo "  [OK] POST foreign Origin -> 403"

echo "==> 6. Approve all 3 lessons as Marisol (verifying server-stamped UTC clock)"
for lid in "$ID1" "$ID2" "$ID3"; do
  APP_RESP="$(curl --noproxy '127.0.0.1,localhost' -sS -f -X POST "${BASE_URL}/v2/lessons/${lid}/approve" \
    -H 'Content-Type: application/json' \
    -d '{"reviewed_by":"Marisol","approved_by":"Marisol","reviewed_at":"2020-01-01T00:00:00Z","reason":"Aprobada por Calidad en smoke test."}')"
  assert_json "$APP_RESP" 'data.state === "approved" && data.approved_by === "Marisol" && data.reviewed_at !== "2020-01-01T00:00:00Z"' "POST /v2/lessons/${lid}/approve -> approved (hora del servidor)"
done

echo "==> 7. Drafts now score 3/3 (including unseen RNC-2026-124), closure valid with efficacy evidence"
AFTER_DRAFT="$(curl --noproxy '127.0.0.1,localhost' -sS -f -X POST "${BASE_URL}/v2/drafts" \
  -H 'Content-Type: application/json' \
  -d '{"doc_type":"rnc_calidad","note_id":"RNC-2026-118"}')"
assert_json "$AFTER_DRAFT" 'data.check.passed === 3 && data.check.total === 3 && data.check.closure === "open"' "POST /v2/drafts (RNC-2026-118) -> 3/3, closure=open"

UNSEEN_DRAFT="$(curl --noproxy '127.0.0.1,localhost' -sS -f -X POST "${BASE_URL}/v2/drafts" \
  -H 'Content-Type: application/json' \
  -d '{"doc_type":"rnc_calidad","note_id":"RNC-2026-124"}')"
assert_json "$UNSEEN_DRAFT" 'data.check.passed === 3 && data.check.total === 3 && data.check.closure === "open"' "POST /v2/drafts (RNC-2026-124 no visto) -> 3/3, closure=open"

VALID_CLOSED_PAYLOAD="$(JSON_INPUT="$AFTER_DRAFT" node -e '
  const d = JSON.parse(process.env.JSON_INPUT);
  const closed = d.text.replace(/Estado: Abierta[^\n]*/, "").trim()
    + "\nValidación de eficacia: 0 PPM del cliente en 30 días y gráfica de control estable (FICTICIO)"
    + "\nFecha de validación: 2027-01-12"
    + "\nEstado: Cerrada.";
  console.log(JSON.stringify({ doc_type: "rnc_calidad", text: closed }));
')"
VALID_CHECK="$(curl --noproxy '127.0.0.1,localhost' -sS -f -X POST "${BASE_URL}/v2/check" \
  -H 'Content-Type: application/json' \
  -d "$VALID_CLOSED_PAYLOAD")"
assert_json "$VALID_CHECK" 'data.passed === 3 && data.closure === "valid"' "POST /v2/check (cierre con evidencia) -> 3/3 y closure=valid"

echo "==> 8. SKILL.md v3 generated with all 3 rules"
SKILL_V3="$(curl --noproxy '127.0.0.1,localhost' -sS -f "${BASE_URL}/v2/skills/rnc_calidad")"
assert_json "$SKILL_V3" 'data.version === 3 && data.lesson_ids.length === 3 && data.markdown.includes("RNC-DOC-01") && data.markdown.includes("RNC-AMEF-01") && data.markdown.includes("RNC-REAC-01")' "GET /v2/skills/rnc_calidad -> v3 con 3 reglas"

echo "==> 9. Retire RNC-REAC-01 -> draft drops to 2/3 and SKILL.md bumps to v4 without it"
RETIRE_RESP="$(curl --noproxy '127.0.0.1,localhost' -sS -f -X POST "${BASE_URL}/v2/lessons/${ID3}/retire" \
  -H 'Content-Type: application/json' \
  -d '{"reviewed_by":"Marisol","reason":"Retirada para actualizar parámetros de control."}')"
assert_json "$RETIRE_RESP" 'data.state === "retired" && data.version === 3 && data.approved_by === null' "POST /v2/lessons/${ID3}/retire -> retired v3"

AFTER_RETIRE_DRAFT="$(curl --noproxy '127.0.0.1,localhost' -sS -f -X POST "${BASE_URL}/v2/drafts" \
  -H 'Content-Type: application/json' \
  -d '{"doc_type":"rnc_calidad","note_id":"RNC-2026-124"}')"
assert_json "$AFTER_RETIRE_DRAFT" 'data.check.passed === 2 && data.check.total === 3' "POST /v2/drafts tras retiro -> 2/3"

SKILL_V4="$(curl --noproxy '127.0.0.1,localhost' -sS -f "${BASE_URL}/v2/skills/rnc_calidad")"
assert_json "$SKILL_V4" 'data.version === 4 && data.lesson_ids.length === 2 && !data.markdown.includes("RNC-REAC-01")' "GET /v2/skills/rnc_calidad -> v4 sin RNC-REAC-01"

echo "==> 10. History and CSV audit trail"
HISTORY="$(curl --noproxy '127.0.0.1,localhost' -sS -f "${BASE_URL}/v2/lessons/${ID3}/history")"
assert_json "$HISTORY" 'data.history.length === 3 && data.history[0].state === "proposed" && data.history[1].state === "approved" && data.history[2].state === "retired"' "GET /v2/lessons/${ID3}/history -> proposed -> approved -> retired"

CSV="$(curl --noproxy '127.0.0.1,localhost' -sS -f "${BASE_URL}/v2/audit?format=csv")"
CSV_LINES="$(printf '%s\n' "$CSV" | wc -l | tr -d ' ')"
[[ "$CSV_LINES" -eq 8 ]] || { echo "Expected 8 CSV lines (header + 7 events), got $CSV_LINES" >&2; exit 1; }
echo "  [OK] GET /v2/audit?format=csv -> 8 líneas (encabezado + 7 eventos)"

echo "==> SMOKE PASS: todo el ciclo v2 verificado; apagando servidor y borrando DB temporal."
