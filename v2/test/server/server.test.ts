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

  it("serves GET /health and GET /openapi.json with CORS headers", async () => {
    const health = await fetch(`${running.url}/health`);
    assert.equal(health.status, 200);
    assert.equal(health.headers.get("access-control-allow-origin"), "*");
    const hJson = (await health.json()) as { status: string };
    assert.equal(hJson.status, "ok");

    const spec = await fetch(`${running.url}/openapi.json`);
    assert.equal(spec.status, 200);
    const sJson = (await spec.json()) as { openapi: string };
    assert.equal(sJson.openapi, "3.1.0");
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
    assert.equal(listed.lessons.length, 1);
    assert.equal(listed.lessons[0].lesson_id, "lsn_8d_d4_srv_001");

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
    assert.equal(lines.length, 4); // header + 3 events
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
