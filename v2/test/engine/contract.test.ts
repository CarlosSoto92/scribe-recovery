import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import {
  LessonError,
  activeApprovedLessons,
  createProposedLesson,
  transitionLesson,
  validateLesson,
  validateLessonTransition,
} from "../../src/engine/lesson.ts";
import {
  RulepackError,
  loadRulepackFromFile,
  validateRulepack,
} from "../../src/engine/rulepack.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const V2_ROOT = resolve(__dirname, "../..");

function makeProposed() {
  return createProposedLesson({
    lesson_id: "lsn_8d_d4_001",
    doc_type: "reporte_8d",
    rule_type: "root_cause_occurrence_and_escape",
    rule_ref: "8D-D4-01",
    trigger: "Borrador 8D sin causa raíz de no detección ni método",
    rule: "Incluir causa raíz de ocurrencia, de no detección y método (5 Porqués o Ishikawa).",
    source: {
      doc_type: "reporte_8d",
      document_id: "8D-2026-041",
      chat_message_id: "msg_001",
    },
    created_at: "2026-12-09T20:00:00Z",
  });
}

describe("lesson.v3 schema and state machine", () => {
  it("creates and validates a proposed lesson with null review fields", () => {
    const proposed = makeProposed();
    assert.equal(proposed.schema_version, "lesson.v3");
    assert.equal(proposed.version, 1);
    assert.equal(proposed.state, "proposed");
    assert.equal(proposed.reviewed_by, null);
    assert.equal(proposed.approved_by, null);
    assert.equal(proposed.reviewed_at, null);
    assert.equal(proposed.reason, null);
    assert.deepEqual(validateLesson(proposed), proposed);
  });

  it("supports proposed -> approved -> retired with version+1 and proper traceability", () => {
    const v1 = makeProposed();
    const v2 = transitionLesson(v1, "approved", {
      reviewed_by: "Elena Vargas (FICTICIA)",
      approved_by: "Elena Vargas (FICTICIA)",
      reviewed_at: "2026-12-09T20:05:00Z",
      reason: "Aprobada para evitar recurrencia en D4.",
    });
    assert.equal(v2.version, 2);
    assert.equal(v2.state, "approved");
    assert.equal(v2.reviewed_by, "Elena Vargas (FICTICIA)");
    assert.equal(v2.approved_by, "Elena Vargas (FICTICIA)");

    const v3 = transitionLesson(v2, "retired", {
      reviewed_by: "Elena Vargas (FICTICIA)",
      reviewed_at: "2026-12-09T20:10:00Z",
      reason: "Reemplazada por revisión de procedimiento.",
    });
    assert.equal(v3.version, 3);
    assert.equal(v3.state, "retired");
    assert.equal(v3.reviewed_by, "Elena Vargas (FICTICIA)");
    assert.equal(v3.approved_by, null);
    assert.deepEqual(activeApprovedLessons([v1, v2], "reporte_8d"), [v2]);
    assert.deepEqual(activeApprovedLessons([v1, v2, v3], "reporte_8d"), []);
  });

  it("supports proposed -> rejected with approved_by = null", () => {
    const v1 = makeProposed();
    const v2 = transitionLesson(v1, "rejected", {
      reviewed_by: "Elena Vargas (FICTICIA)",
      reviewed_at: "2026-12-09T20:05:00Z",
      reason: "Aplica solo para un caso excepcional.",
    });
    assert.equal(v2.version, 2);
    assert.equal(v2.state, "rejected");
    assert.equal(v2.approved_by, null);
    assert.equal(v2.reviewed_by, "Elena Vargas (FICTICIA)");
  });

  it("rejects all invalid state transitions", () => {
    const proposed = makeProposed();
    const approved = transitionLesson(proposed, "approved", {
      reviewed_by: "Elena Vargas (FICTICIA)",
      reviewed_at: "2026-12-09T20:05:00Z",
      reason: "OK",
    });
    const rejected = transitionLesson(proposed, "rejected", {
      reviewed_by: "Elena Vargas (FICTICIA)",
      reviewed_at: "2026-12-09T20:05:00Z",
      reason: "No",
    });
    const retired = transitionLesson(approved, "retired", {
      reviewed_by: "Elena Vargas (FICTICIA)",
      reviewed_at: "2026-12-09T20:10:00Z",
      reason: "Obsoleta",
    });

    const invalidCases: Array<[typeof proposed, "approved" | "rejected" | "retired"]> = [
      [proposed, "retired"],
      [approved, "approved"],
      [approved, "rejected"],
      [rejected, "approved"],
      [rejected, "rejected"],
      [rejected, "retired"],
      [retired, "approved"],
      [retired, "rejected"],
      [retired, "retired"],
    ];

    for (const [prev, target] of invalidCases) {
      assert.throws(
        () =>
          transitionLesson(prev, target, {
            reviewed_by: "Elena Vargas (FICTICIA)",
            reviewed_at: "2026-12-09T20:15:00Z",
            reason: "Intento inválido",
          }),
        (err: unknown) =>
          err instanceof LessonError && err.code === "INVALID_TRANSITION",
      );
    }
  });

  it("rejects invalid schema payloads and immutable field tampering", () => {
    const proposed = makeProposed();

    // Missing source
    const withoutSource = { ...proposed } as Record<string, unknown>;
    delete withoutSource.source;
    assert.throws(() => validateLesson(withoutSource), LessonError);

    // Mismatched source.doc_type
    assert.throws(
      () =>
        validateLesson({
          ...proposed,
          source: { ...proposed.source, doc_type: "otro_doc" },
        }),
      LessonError,
    );

    // approved without approved_by
    assert.throws(
      () =>
        validateLesson({
          ...proposed,
          version: 2,
          state: "approved",
          reviewed_by: "Elena Vargas (FICTICIA)",
          approved_by: null,
          reviewed_at: "2026-12-09T20:05:00Z",
          reason: "Falta aprobador",
        }),
      LessonError,
    );

    // rejected with approved_by set
    assert.throws(
      () =>
        validateLesson({
          ...proposed,
          version: 2,
          state: "rejected",
          reviewed_by: "Elena Vargas (FICTICIA)",
          approved_by: "Elena Vargas (FICTICIA)",
          reviewed_at: "2026-12-09T20:05:00Z",
          reason: "No debe llevar approved_by",
        }),
      LessonError,
    );

    // Mutating rule text across versions
    const approved = transitionLesson(proposed, "approved", {
      reviewed_by: "Elena Vargas (FICTICIA)",
      reviewed_at: "2026-12-09T20:05:00Z",
      reason: "OK",
    });
    assert.throws(
      () =>
        validateLessonTransition(proposed, {
          ...approved,
          rule: "Regla alterada en transición",
        }),
      (err: unknown) =>
        err instanceof LessonError && err.code === "INVALID_TRANSITION",
    );

    // Mutating source across versions
    assert.throws(
      () =>
        validateLessonTransition(proposed, {
          ...approved,
          source: { ...approved.source, document_id: "8D-OTRO" },
        }),
      (err: unknown) =>
        err instanceof LessonError && err.code === "INVALID_TRANSITION",
    );
  });
});

describe("rulepack.v1 and provisional reporte_8d pack", () => {
  it("loads and validates v2/rulepacks/reporte_8d.json with all 3 provisional rules", () => {
    const pack = loadRulepackFromFile(resolve(V2_ROOT, "rulepacks/reporte_8d.json"));
    assert.equal(pack.schema_version, "rulepack.v1");
    assert.equal(pack.doc_type, "reporte_8d");
    assert.equal(pack.status, "provisional");
    assert.equal(pack.synthetic, true);
    assert.deepEqual(
      pack.rules.map((r) => r.rule_type),
      [
        "containment_quantified",
        "root_cause_occurrence_and_escape",
        "prevent_recurrence_documents",
      ],
    );
    assert.deepEqual(
      pack.rules.map((r) => r.rule_ref),
      ["8D-D3-01", "8D-D4-01", "8D-D7-01"],
    );
  });

  it("rejects invalid rulepacks (bad regex, empty rules, duplicate rule_type, bad kind)", () => {
    const valid = loadRulepackFromFile(resolve(V2_ROOT, "rulepacks/reporte_8d.json"));

    assert.throws(() => validateRulepack({ ...valid, rules: [] }), RulepackError);
    assert.throws(
      () =>
        validateRulepack({
          ...valid,
          rules: [valid.rules[0], valid.rules[0]],
        }),
      RulepackError,
    );
    assert.throws(
      () =>
        validateRulepack({
          ...valid,
          rules: [
            {
              ...valid.rules[0],
              checks: [{ kind: "invalid_kind", pattern: "abc" }],
            },
          ],
        }),
      RulepackError,
    );
    assert.throws(
      () =>
        validateRulepack({
          ...valid,
          rules: [
            {
              ...valid.rules[0],
              checks: [{ kind: "required_pattern", pattern: "[unclosed" }],
            },
          ],
        }),
      RulepackError,
    );
  });

  it("validates openapi.json and spec.manifest.json structure", () => {
    const openapi = JSON.parse(
      readFileSync(resolve(V2_ROOT, "contract/openapi.json"), "utf8"),
    ) as { openapi: string; paths: Record<string, unknown> };
    assert.equal(openapi.openapi, "3.1.0");
    for (const route of [
      "/health",
      "/openapi.json",
      "/v2/doc-types",
      "/v2/notes",
      "/v2/drafts",
      "/v2/check",
      "/v2/feedback",
      "/v2/chat",
      "/v2/lessons",
      "/v2/lessons/{id}/history",
      "/v2/lessons/{id}/approve",
      "/v2/lessons/{id}/reject",
      "/v2/lessons/{id}/retire",
      "/v2/skills",
      "/v2/skills/{doc_type}",
      "/v2/audit",
    ]) {
      assert.ok(route in openapi.paths, `Falta ruta ${route} en openapi.json`);
    }

    const manifest = JSON.parse(
      readFileSync(resolve(V2_ROOT, "spec.manifest.json"), "utf8"),
    ) as { components: Array<{ name: string; validate_command: string }> };
    assert.deepEqual(
      manifest.components.map((c) => c.name),
      ["engine", "server", "web"],
    );
  });
});
