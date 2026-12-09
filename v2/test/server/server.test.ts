import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";

import type { RunningServer } from "../../src/server/main.ts";
import { startServer } from "../../src/server/main.ts";
import {
  LessonStore,
  REPO_ROOT,
  StoreError,
  assertDbOutsideRepo,
} from "../../src/server/store.ts";

describe("D3 HTTP server and append-only SQLite store", () => {
  let tempDir = "";
  let dbPath = "";
  let running: RunningServer;

  before(async () => {
    tempDir = mkdtempSync(join(tmpdir(), "scribe-v2-test-"));
    dbPath = join(tempDir, "test.db");
    running = await startServer({ dbPath, port: 0 });
  });

  after(async () => {
    await running.close();
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("rejects any SQLite database path inside the repository", () => {
    assert.throws(
      () => assertDbOutsideRepo(join(REPO_ROOT, "v2", "evil.db")),
      (err: unknown) => err instanceof StoreError && err.code === "DB_INSIDE_REPO",
    );
    assert.throws(
      () => new LessonStore(join(REPO_ROOT, "v2.db")),
      (err: unknown) => err instanceof StoreError && err.code === "DB_INSIDE_REPO",
    );
  });

  it("serves GET /health and GET /openapi.json with strict CORS (never '*')", async () => {
    // No Origin header (server-to-server / n8n / curl): allowed, no wildcard header
    const health = await fetch(`${running.url}/health`);
    assert.equal(health.status, 200);
    assert.equal(health.headers.get("access-control-allow-origin"), null);
    const hJson = (await health.json()) as { status: string };
    assert.equal(hJson.status, "ok");

    // Allowed Origin (same local app): reflected exactly, never '*'
    const allowedOrigin = `http://127.0.0.1:${running.port}`;
    const spec = await fetch(`${running.url}/openapi.json`, {
      headers: { Origin: allowedOrigin },
    });
    assert.equal(spec.status, 200);
    assert.equal(spec.headers.get("access-control-allow-origin"), allowedOrigin);
    assert.equal(spec.headers.get("vary"), "Origin");
    const sJson = (await spec.json()) as { openapi: string };
    assert.equal(sJson.openapi, "3.1.0");
  });

  it("blocks CSRF: POST without application/json -> 415, disallowed Origin -> 403 without mutating state", async () => {
    // Create a lesson legitimately first
    const createRes = await fetch(`${running.url}/v2/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lesson_id: "lsn_csrf_guard_001",
        doc_type: "reporte_8d",
        rule_type: "containment_quantified",
        rule_ref: "8D-D3-01",
        trigger: "D3 sin cantidad",
        rule: "Incluir cantidad contenida y fecha.",
        source: {
          doc_type: "reporte_8d",
          document_id: "8D-2026-041",
          chat_message_id: "msg_csrf_001",
        },
      }),
    });
    assert.equal(createRes.status, 201);

    // 1. POST with text/plain on /v2/feedback -> 415
    const plainCreate = await fetch(`${running.url}/v2/feedback`, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({
        lesson_id: "lsn_csrf_plain_002",
        doc_type: "reporte_8d",
        rule_type: "containment_quantified",
        rule_ref: "8D-D3-01",
        trigger: "x",
        rule: "y",
        source: {
          doc_type: "reporte_8d",
          document_id: "8D-2026-041",
          chat_message_id: "msg_csrf_002",
        },
      }),
    });
    assert.equal(plainCreate.status, 415);
    assert.equal(running.store.getLessonHistory("lsn_csrf_plain_002").length, 0);

    // 2. POST with text/plain on /v2/lessons/{id}/approve -> 415 and state unchanged
    const plainApprove = await fetch(
      `${running.url}/v2/lessons/lsn_csrf_guard_001/approve`,
      {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({
          reviewed_by: "Atacante",
          reason: "CSRF text/plain",
        }),
      },
    );
    assert.equal(plainApprove.status, 415);

    // 3. Disallowed Origin on approve -> 403 and state unchanged
    const evilOrigin = "https://sitio-cualquiera.example";
    const evilApprove = await fetch(
      `${running.url}/v2/lessons/lsn_csrf_guard_001/approve`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: evilOrigin,
        },
        body: JSON.stringify({
          reviewed_by: "Atacante",
          reason: "CSRF origin",
        }),
      },
    );
    assert.equal(evilApprove.status, 403);
    assert.equal(evilApprove.headers.get("access-control-allow-origin"), null);

    // 4. Disallowed Origin on OPTIONS preflight -> 403
    const evilOptions = await fetch(`${running.url}/v2/lessons`, {
      method: "OPTIONS",
      headers: { Origin: evilOrigin },
    });
    assert.equal(evilOptions.status, 403);

    // Confirm lesson remained proposed at version 1
    const hist = running.store.getLessonHistory("lsn_csrf_guard_001");
    assert.equal(hist.length, 1);
    assert.equal(hist[0].state, "proposed");
  });

  it("rejects wildcard '*' in allowedOrigins configuration", async () => {
    await assert.rejects(
      () =>
        startServer({
          dbPath: join(tempDir, "wildcard.db"),
          port: 0,
          allowedOrigins: ["*"],
        }),
      (err: unknown) =>
        err instanceof StoreError && err.code === "WILDCARD_ORIGIN_FORBIDDEN",
    );
  });

  it("ignores client-supplied reviewed_at and stamps UTC timestamp on the server", async () => {
    const forgedTime = "2020-01-01T00:00:00Z";
    const beforeMs = Date.now() - 1000;

    const createRes = await fetch(`${running.url}/v2/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lesson_id: "lsn_server_clock_001",
        doc_type: "reporte_8d",
        rule_type: "prevent_recurrence_documents",
        rule_ref: "8D-D7-01",
        trigger: "D7 sin AMEF",
        rule: "Actualizar AMEF y plan de control.",
        source: {
          doc_type: "reporte_8d",
          document_id: "8D-2026-041",
          chat_message_id: "msg_clk_001",
        },
        created_at: forgedTime,
      }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as { created_at: string };
    assert.notEqual(created.created_at, forgedTime);

    const approveRes = await fetch(
      `${running.url}/v2/lessons/lsn_server_clock_001/approve`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reviewed_by: "Elena Vargas (FICTICIA)",
          approved_by: "Elena Vargas (FICTICIA)",
          reviewed_at: forgedTime,
          reason: "Aprobada con intento de fecha manipulada.",
        }),
      },
    );
    assert.equal(approveRes.status, 200);
    const approved = (await approveRes.json()) as { reviewed_at: string };
    const afterMs = Date.now() + 1000;

    assert.notEqual(approved.reviewed_at, forgedTime);
    const stampedMs = Date.parse(approved.reviewed_at);
    assert.ok(
      stampedMs >= beforeMs && stampedMs <= afterMs,
      `reviewed_at (${approved.reviewed_at}) debe corresponder a la hora del servidor`,
    );
  });

  it("handles full append-only lifecycle via HTTP, exports CSV, and blocks SQL UPDATE/DELETE", async () => {
    const proposeRes = await fetch(`${running.url}/v2/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lesson_id: "lsn_8d_d4_srv_001",
        doc_type: "reporte_8d",
        rule_type: "root_cause_occurrence_and_escape",
        rule_ref: "8D-D4-01",
        trigger: "Borrador 8D sin causa de no detección",
        rule: "Incluir causa raíz de ocurrencia, de no detección y método.",
        source: {
          doc_type: "reporte_8d",
          document_id: "8D-2026-041",
          chat_message_id: "msg_srv_001",
        },
      }),
    });
    assert.equal(proposeRes.status, 201);
    const proposed = (await proposeRes.json()) as { version: number; state: string };
    assert.equal(proposed.version, 1);
    assert.equal(proposed.state, "proposed");

    // GET cannot mutate state
    const badGet = await fetch(`${running.url}/v2/lessons/lsn_8d_d4_srv_001/approve`);
    assert.equal(badGet.status, 405);

    // Approve (v1 -> v2)
    const approveRes = await fetch(
      `${running.url}/v2/lessons/lsn_8d_d4_srv_001/approve`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reviewed_by: "Elena Vargas (FICTICIA)",
          approved_by: "Elena Vargas (FICTICIA)",
          reason: "Requerido para auditoría de cliente.",
        }),
      },
    );
    assert.equal(approveRes.status, 200);
    const approved = (await approveRes.json()) as {
      version: number;
      state: string;
      approved_by: string;
    };
    assert.equal(approved.version, 2);
    assert.equal(approved.state, "approved");
    assert.equal(approved.approved_by, "Elena Vargas (FICTICIA)");

    // Filter GET /v2/lessons?doc_type=reporte_8d&state=approved
    const listRes = await fetch(
      `${running.url}/v2/lessons?doc_type=reporte_8d&state=approved`,
    );
    assert.equal(listRes.status, 200);
    const listed = (await listRes.json()) as { lessons: Array<{ lesson_id: string }> };
    assert.ok(listed.lessons.some((l) => l.lesson_id === "lsn_8d_d4_srv_001"));

    // Retire (v2 -> v3)
    const retireRes = await fetch(
      `${running.url}/v2/lessons/lsn_8d_d4_srv_001/retire`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reviewed_by: "Elena Vargas (FICTICIA)",
          reason: "Sustituida por nuevo estándar.",
        }),
      },
    );
    assert.equal(retireRes.status, 200);
    const retired = (await retireRes.json()) as {
      version: number;
      state: string;
      approved_by: string | null;
    };
    assert.equal(retired.version, 3);
    assert.equal(retired.state, "retired");
    assert.equal(retired.approved_by, null);

    // Invalid transition after retired -> 409 Conflict
    const invalidRes = await fetch(
      `${running.url}/v2/lessons/lsn_8d_d4_srv_001/approve`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reviewed_by: "Elena Vargas (FICTICIA)",
          reason: "Intento inválido",
        }),
      },
    );
    assert.equal(invalidRes.status, 409);

    // Full history has 3 versions
    const histRes = await fetch(
      `${running.url}/v2/lessons/lsn_8d_d4_srv_001/history`,
    );
    assert.equal(histRes.status, 200);
    const hist = (await histRes.json()) as {
      history: Array<{ version: number; state: string }>;
    };
    assert.deepEqual(
      hist.history.map((h) => [h.version, h.state]),
      [
        [1, "proposed"],
        [2, "approved"],
        [3, "retired"],
      ],
    );

    // Audit CSV export
    const csvRes = await fetch(`${running.url}/v2/audit?format=csv`);
    assert.equal(csvRes.status, 200);
    assert.ok(csvRes.headers.get("content-type")?.includes("text/csv"));
    const csv = await csvRes.text();
    const lines = csv.trim().split("\n");
    assert.ok(lines.length >= 4);
    assert.ok(lines[0].startsWith("lesson_id,version,doc_type,"));
    assert.ok(csv.includes("Elena Vargas (FICTICIA)"));

    // Direct SQL UPDATE and DELETE must abort via triggers
    assert.throws(
      () =>
        running.store.db.exec(
          "UPDATE lesson_events SET state = 'approved' WHERE version = 1",
        ),
      /historial append-only/,
    );
    assert.throws(
      () => running.store.db.exec("DELETE FROM lesson_events WHERE version = 1"),
      /historial append-only/,
    );
  });

  it("returns 400 on validation errors and 404 on unknown lessons", async () => {
    const badJson = await fetch(`${running.url}/v2/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad json",
    });
    assert.equal(badJson.status, 400);

    const notFound = await fetch(`${running.url}/v2/lessons/no_existe/history`);
    assert.equal(notFound.status, 404);

    const missingReason = await fetch(`${running.url}/v2/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lesson_id: "lsn_8d_reject_001",
        doc_type: "reporte_8d",
        rule_type: "containment_quantified",
        rule_ref: "8D-D3-01",
        trigger: "D3 incompleto",
        rule: "Incluir cantidad y fecha",
        source: {
          doc_type: "reporte_8d",
          document_id: "8D-2026-041",
          chat_message_id: "msg_srv_002",
        },
      }),
    });
    assert.equal(missingReason.status, 201);

    const badReject = await fetch(
      `${running.url}/v2/lessons/lsn_8d_reject_001/reject`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewed_by: "Elena Vargas (FICTICIA)" }),
      },
    );
    assert.equal(badReject.status, 400);
  });
});
