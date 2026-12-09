import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { checkTextAgainstRulepack } from "../../src/engine/checker.ts";
import type { LessonV3 } from "../../src/engine/lesson.ts";
import { createProposedLesson, transitionLesson } from "../../src/engine/lesson.ts";
import { loadRulepackFromFile } from "../../src/engine/rulepack.ts";
import { generateSkillMarkdown } from "../../src/engine/skills.ts";
import type { NoteV2 } from "../../src/engine/writer.ts";
import { validateNoteV2, writeDeterministicDraft } from "../../src/engine/writer.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const V2_ROOT = resolve(__dirname, "../..");

const PACK = loadRulepackFromFile(resolve(V2_ROOT, "rulepacks/reporte_8d.json"));

function loadFixture(name: string): NoteV2 {
  const raw = JSON.parse(
    readFileSync(resolve(V2_ROOT, "fixtures/reporte_8d", name), "utf8"),
  );
  return validateNoteV2(raw);
}

function makeThreeLessons(): {
  proposed: LessonV3[];
  approved: LessonV3[];
  historyApproved: LessonV3[];
} {
  const defs = [
    {
      lesson_id: "lsn_8d_d3_001",
      rule_type: "containment_quantified",
      rule_ref: "8D-D3-01",
      trigger: "D3 sin cantidad de piezas contenidas ni fecha",
      rule: "Incluir D3 Contención, Cantidad contenida en piezas y Fecha de contención YYYY-MM-DD.",
    },
    {
      lesson_id: "lsn_8d_d4_001",
      rule_type: "root_cause_occurrence_and_escape",
      rule_ref: "8D-D4-01",
      trigger: "D4 sin causa de no detección ni método",
      rule: "Incluir causa raíz de ocurrencia, de no detección y método (5 Porqués o Ishikawa).",
    },
    {
      lesson_id: "lsn_8d_d7_001",
      rule_type: "prevent_recurrence_documents",
      rule_ref: "8D-D7-01",
      trigger: "D7 sin AMEF ni plan de control actualizados",
      rule: "Incluir D7 Prevención de recurrencia con AMEF y Plan de control actualizados, sin promesas absolutas.",
    },
  ];

  const proposed: LessonV3[] = [];
  const approved: LessonV3[] = [];
  const historyApproved: LessonV3[] = [];

  for (const [idx, def] of defs.entries()) {
    const v1 = createProposedLesson({
      ...def,
      doc_type: "reporte_8d",
      source: {
        doc_type: "reporte_8d",
        document_id: "8D-2026-041",
        chat_message_id: `msg_00${idx + 1}`,
      },
      created_at: `2026-12-09T20:0${idx}:00Z`,
    });
    const v2 = transitionLesson(v1, "approved", {
      reviewed_by: "Elena Vargas (FICTICIA)",
      approved_by: "Elena Vargas (FICTICIA)",
      reviewed_at: `2026-12-09T20:1${idx}:00Z`,
      reason: `Aprobada ${def.rule_ref} para reportes 8D.`,
    });
    proposed.push(v1);
    approved.push(v2);
    historyApproved.push(v1, v2);
  }

  return { proposed, approved, historyApproved };
}

describe("generic engine: checker, deterministic writer, and SKILL.md generator", () => {
  it("scores 0/3 without approved lessons across case-01..04", () => {
    for (const file of ["case-01.json", "case-02.json", "case-03.json", "case-04.json"]) {
      const note = loadFixture(file);
      const draft = writeDeterministicDraft(note, []);
      assert.deepEqual(draft.applied_lesson_ids, []);
      const report = checkTextAgainstRulepack(draft.text, PACK);
      assert.equal(report.passed, 0, `${file} debe fallar 0/3 sin lecciones`);
      assert.equal(report.total, 3);
    }
  });

  it("scores 3/3 on unseen cases case-02..04 with all 3 lessons approved", () => {
    const { historyApproved } = makeThreeLessons();
    for (const file of ["case-02.json", "case-03.json", "case-04.json"]) {
      const note = loadFixture(file);
      const draft = writeDeterministicDraft(note, historyApproved);
      assert.equal(draft.applied_lesson_ids.length, 3);
      const report = checkTextAgainstRulepack(draft.text, PACK);
      assert.equal(report.passed, 3, `${file} debe pasar 3/3 con 3 lecciones aprobadas`);
      assert.equal(report.total, 3);
    }
  });

  it("ignores proposed, rejected, retired lessons and lessons from another doc_type", () => {
    const { proposed, approved } = makeThreeLessons();
    const note = loadFixture("case-02.json");
    const baseline = writeDeterministicDraft(note, []).text;

    // Only proposed -> no change
    assert.equal(writeDeterministicDraft(note, proposed).text, baseline);

    // Rejected -> no change
    const rejected = transitionLesson(proposed[0], "rejected", {
      reviewed_by: "Elena Vargas (FICTICIA)",
      reviewed_at: "2026-12-09T20:20:00Z",
      reason: "Descartada",
    });
    assert.equal(writeDeterministicDraft(note, [proposed[0], rejected]).text, baseline);

    // Retired -> no change
    const retired = transitionLesson(approved[0], "retired", {
      reviewed_by: "Elena Vargas (FICTICIA)",
      reviewed_at: "2026-12-09T20:25:00Z",
      reason: "Retirada",
    });
    assert.equal(
      writeDeterministicDraft(note, [proposed[0], approved[0], retired]).text,
      baseline,
    );

    // Approved lesson for a different doc_type -> no change
    const otherProposed = createProposedLesson({
      lesson_id: "lsn_other_001",
      doc_type: "otro_documento",
      rule_type: "containment_quantified",
      rule_ref: "OTRO-01",
      trigger: "Otro tipo",
      rule: "No debe aplicar a reporte_8d",
      source: {
        doc_type: "otro_documento",
        document_id: "DOC-001",
        chat_message_id: "msg_999",
      },
      created_at: "2026-12-09T20:00:00Z",
    });
    const otherApproved = transitionLesson(otherProposed, "approved", {
      reviewed_by: "Elena Vargas (FICTICIA)",
      reviewed_at: "2026-12-09T20:05:00Z",
      reason: "Aprobada en otro doc_type",
    });
    assert.equal(
      writeDeterministicDraft(note, [otherProposed, otherApproved]).text,
      baseline,
    );
  });

  it("detects forbidden phrases case-insensitively in checker", () => {
    const note = loadFixture("case-01.json");
    const { historyApproved } = makeThreeLessons();
    const cleanDraft = writeDeterministicDraft(note, historyApproved);
    const poisoned = `${cleanDraft.text}\nNota final: Es IMPOSIBLE QUE VUELVA A OCURRIR.`;
    const report = checkTextAgainstRulepack(poisoned, PACK);
    const d7 = report.results.find(
      (r) => r.rule_type === "prevent_recurrence_documents",
    );
    assert.ok(d7);
    assert.equal(d7.ok, false);
    assert.ok(d7.failures.some((f) => f.includes("frase prohibida")));
  });

  it("generates deterministic SKILL.md and bumps version without rule on retire", () => {
    const { approved, historyApproved } = makeThreeLessons();

    const skillV3a = generateSkillMarkdown("reporte_8d", historyApproved, PACK);
    const skillV3b = generateSkillMarkdown("reporte_8d", historyApproved, PACK);
    assert.equal(skillV3a.version, 3);
    assert.equal(skillV3a.markdown, skillV3b.markdown);
    assert.ok(skillV3a.markdown.startsWith("---\nname: reporte_8d\n"));
    assert.ok(skillV3a.markdown.includes("8D-D3-01"));
    assert.ok(skillV3a.markdown.includes("8D-D4-01"));
    assert.ok(skillV3a.markdown.includes("8D-D7-01"));
    assert.ok(skillV3a.markdown.includes("Elena Vargas (FICTICIA)"));

    const retiredD7 = transitionLesson(approved[2], "retired", {
      reviewed_by: "Elena Vargas (FICTICIA)",
      reviewed_at: "2026-12-09T20:30:00Z",
      reason: "Retirada para actualizar estándar D7.",
    });
    const historyAfterRetire = [...historyApproved, retiredD7];
    const skillV4 = generateSkillMarkdown("reporte_8d", historyAfterRetire, PACK);
    assert.equal(skillV4.version, 4);
    assert.equal(skillV4.lesson_ids.length, 2);
    assert.ok(skillV4.markdown.includes("8D-D3-01"));
    assert.ok(skillV4.markdown.includes("8D-D4-01"));
    assert.ok(!skillV4.markdown.includes("8D-D7-01"));
  });
});
