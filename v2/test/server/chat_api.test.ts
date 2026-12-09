import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";

import type { RunningServer } from "../../src/server/main.ts";
import { startServer } from "../../src/server/main.ts";

describe("D5 chat no-model API, drafts, check, notes, and versioned skills", () => {
  let tempDir = "";
  let running: RunningServer;

  before(async () => {
    tempDir = mkdtempSync(join(tmpdir(), "scribe-v2-d5-"));
    running = await startServer({
      dbPath: join(tempDir, "d5.db"),
      port: 0,
    });
  });

  after(async () => {
    await running.close();
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("lists both rnc_calidad and reporte_8d in GET /v2/doc-types with fixture IDs", async () => {
    const res = await fetch(`${running.url}/v2/doc-types`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      doc_types: Array<{ doc_type: string; rule_count: number; note_ids: string[] }>;
    };
    const types = body.doc_types.map((d) => d.doc_type).sort();
    assert.deepEqual(types, ["reporte_8d", "rnc_calidad"]);
    const rnc = body.doc_types.find((d) => d.doc_type === "rnc_calidad");
    assert.ok(rnc);
    assert.equal(rnc.rule_count, 3);
    assert.ok(rnc.note_ids.includes("RNC-2026-118"));
  });

  it("runs complete no-model chat -> approve -> draft 3/3 -> skill -> retire flow on rnc_calidad", async () => {
    // 1. Initial draft on RNC-2026-118 without approved lessons -> 0/3, closure open
    const beforeRes = await fetch(`${running.url}/v2/drafts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ doc_type: "rnc_calidad", note_id: "RNC-2026-118" }),
    });
    assert.equal(beforeRes.status, 200);
    const before = (await beforeRes.json()) as {
      text: string;
      check: { passed: number; total: number; closure: string };
    };
    assert.equal(before.check.passed, 0);
    assert.equal(before.check.total, 3);
    assert.equal(before.check.closure, "open");

    // 2. Check premature closure via POST /v2/check -> closure blocked
    const blockedRes = await fetch(`${running.url}/v2/check`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        doc_type: "rnc_calidad",
        text: "Folio: RNC-2026-118\nAcción: se capacitó.\nEstado: Cerrada.",
      }),
    });
    assert.equal(blockedRes.status, 200);
    const blocked = (await blockedRes.json()) as {
      closure: string;
      closure_message?: string;
    };
    assert.equal(blocked.closure, "blocked");
    assert.ok(blocked.closure_message?.includes("eficacia"));

    // 3. One-off correction ("solo este documento") does NOT create a lesson or touch SKILL.md
    const oneOffRes = await fetch(`${running.url}/v2/drafts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        doc_type: "rnc_calidad",
        note_id: "RNC-2026-118",
        one_off_rule_types: ["current_document_revision"],
      }),
    });
    assert.equal(oneOffRes.status, 200);
    const oneOff = (await oneOffRes.json()) as {
      applied_lesson_ids: string[];
      check: { passed: number };
    };
    assert.equal(oneOff.check.passed, 1);
    assert.deepEqual(oneOff.applied_lesson_ids, []);

    const skillV0 = (await (
      await fetch(`${running.url}/v2/skills/rnc_calidad`)
    ).json()) as { version: number; lesson_ids: string[] };
    assert.equal(skillV0.version, 0);
    assert.equal(skillV0.lesson_ids.length, 0);

    // 4. Teach all 3 rules via POST /v2/chat (no-model keyword matching) and approve each
    const messages = [
      "Otra vez en piso está la Rev. 4 obsoleta y no retiraron copias.",
      "Si cambian el proceso tienen que actualizar el AMEF y el plan de control.",
      "Falta el plan de reacción con parámetro, límite de control y responsable.",
    ];
    const approvedIds: string[] = [];

    for (const message of messages) {
      const chatRes = await fetch(`${running.url}/v2/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doc_type: "rnc_calidad",
          document_id: "RNC-2026-118",
          message,
        }),
      });
      assert.equal(chatRes.status, 200);
      const chat = (await chatRes.json()) as {
        mode: string;
        matched_rule_type: string;
        proposed_lesson: { lesson_id: string; state: string };
        actions: string[];
      };
      assert.equal(chat.mode, "no_model");
      assert.ok(chat.matched_rule_type);
      assert.equal(chat.proposed_lesson.state, "proposed");
      assert.deepEqual(chat.actions, ["approve", "only_this_document", "reject"]);

      const approveRes = await fetch(
        `${running.url}/v2/lessons/${chat.proposed_lesson.lesson_id}/approve`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            reviewed_by: "Elena Vargas (FICTICIA)",
            approved_by: "Elena Vargas (FICTICIA)",
            reason: "Regla confirmada en auditoría de Calidad.",
          }),
        },
      );
      assert.equal(approveRes.status, 200);
      approvedIds.push(chat.proposed_lesson.lesson_id);
    }

    // 5. Unseen case RNC-2026-124 now passes 3/3 automatically!
    const unseenRes = await fetch(`${running.url}/v2/drafts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ doc_type: "rnc_calidad", note_id: "RNC-2026-124" }),
    });
    assert.equal(unseenRes.status, 200);
    const unseen = (await unseenRes.json()) as {
      applied_lesson_ids: string[];
      check: { passed: number; total: number; closure: string };
    };
    assert.equal(unseen.applied_lesson_ids.length, 3);
    assert.equal(unseen.check.passed, 3);
    assert.equal(unseen.check.total, 3);
    assert.equal(unseen.check.closure, "open");

    // 6. GET /v2/skills and GET /v2/skills/rnc_calidad show version 3
    const skillV3 = (await (
      await fetch(`${running.url}/v2/skills/rnc_calidad`)
    ).json()) as { version: number; lesson_ids: string[]; markdown: string };
    assert.equal(skillV3.version, 3);
    assert.equal(skillV3.lesson_ids.length, 3);
    assert.ok(skillV3.markdown.includes("RNC-DOC-01"));
    assert.ok(skillV3.markdown.includes("RNC-AMEF-01"));
    assert.ok(skillV3.markdown.includes("RNC-REAC-01"));

    // 7. Retire 1 lesson -> skill bumps to version 4 without that rule
    const retireRes = await fetch(
      `${running.url}/v2/lessons/${approvedIds[2]}/retire`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reviewed_by: "Elena Vargas (FICTICIA)",
          reason: "Revisión obsoleta retirada.",
        }),
      },
    );
    assert.equal(retireRes.status, 200);

    const skillV4 = (await (
      await fetch(`${running.url}/v2/skills/rnc_calidad`)
    ).json()) as { version: number; lesson_ids: string[]; markdown: string };
    assert.equal(skillV4.version, 4);
    assert.equal(skillV4.lesson_ids.length, 2);
    assert.ok(!skillV4.markdown.includes("RNC-REAC-01"));
  });

  it("saves custom synthetic notes via POST /v2/notes and enforces CSRF on /v2/chat", async () => {
    const noteRes = await fetch(`${running.url}/v2/notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        schema_version: "note.v2",
        note_id: "8D-CUSTOM-001",
        doc_type: "reporte_8d",
        synthetic: true,
        facts: [
          { text: "Reporte 8D — Vidrio Automotriz FICTICIA\nFolio: 8D-CUSTOM-001", rule_type: null },
          {
            text: "D3 Contención: Revisión 100 %.\nCantidad contenida: 90 piezas\nFecha de contención: 2026-12-10",
            rule_type: "containment_quantified",
          },
        ],
      }),
    });
    assert.equal(noteRes.status, 201);

    const draftRes = await fetch(`${running.url}/v2/drafts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ doc_type: "reporte_8d", note_id: "8D-CUSTOM-001" }),
    });
    assert.equal(draftRes.status, 200);

    // CSRF guards on /v2/chat
    const plainChat = await fetch(`${running.url}/v2/chat`, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({
        doc_type: "rnc_calidad",
        document_id: "RNC-2026-118",
        message: "amef",
      }),
    });
    assert.equal(plainChat.status, 415);

    const evilOriginChat = await fetch(`${running.url}/v2/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://evil.example",
      },
      body: JSON.stringify({
        doc_type: "rnc_calidad",
        document_id: "RNC-2026-118",
        message: "amef",
      }),
    });
    assert.equal(evilOriginChat.status, 403);
  });
});
