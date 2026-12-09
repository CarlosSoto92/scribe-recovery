import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { checkTextAgainstRulepack } from "../../src/engine/checker.ts";
import type { LessonV3 } from "../../src/engine/lesson.ts";
import { createProposedLesson, transitionLesson } from "../../src/engine/lesson.ts";
import {
  RulepackError,
  loadRulepackFromFile,
  validateRulepack,
} from "../../src/engine/rulepack.ts";
import type { NoteV2 } from "../../src/engine/writer.ts";
import { validateNoteV2, writeDeterministicDraft } from "../../src/engine/writer.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const V2_ROOT = resolve(__dirname, "../..");

const RNC_PACK = loadRulepackFromFile(resolve(V2_ROOT, "rulepacks/rnc_calidad.json"));
const PACK_8D = loadRulepackFromFile(resolve(V2_ROOT, "rulepacks/reporte_8d.json"));

function loadRncFixture(name: string): NoteV2 {
  const raw = JSON.parse(
    readFileSync(resolve(V2_ROOT, "fixtures/rnc_calidad", name), "utf8"),
  );
  return validateNoteV2(raw);
}

function makeApprovedRncLessons(): LessonV3[] {
  const defs = [
    {
      lesson_id: "lsn_rnc_doc_001",
      rule_type: "current_document_revision",
      rule_ref: "RNC-DOC-01",
      trigger: "Documento obsoleto en piso sin retiro de copias",
      rule: "Declarar Documento vigente y Copias obsoletas retiradas de piso: Sí.",
    },
    {
      lesson_id: "lsn_rnc_amef_001",
      rule_type: "fmea_control_plan_updated",
      rule_ref: "RNC-AMEF-01",
      trigger: "Cambio de proceso sin actualizar AMEF ni plan de control",
      rule: "Incluir AMEF actualizado y Plan de control actualizado, sin promesas absolutas.",
    },
    {
      lesson_id: "lsn_rnc_reac_001",
      rule_type: "reaction_plan_parameters",
      rule_ref: "RNC-REAC-01",
      trigger: "Acción sin plan de reacción con parámetro, límite y responsable",
      rule: "Incluir Plan de reacción con Parámetro controlado, Límite de control numérico y Acción si sale de control con Responsable.",
    },
  ];

  const history: LessonV3[] = [];
  for (const [idx, def] of defs.entries()) {
    const v1 = createProposedLesson({
      ...def,
      doc_type: "rnc_calidad",
      source: {
        doc_type: "rnc_calidad",
        document_id: "RNC-2026-118",
        chat_message_id: `msg_rnc_00${idx + 1}`,
      },
      created_at: `2026-12-09T21:0${idx}:00Z`,
    });
    const v2 = transitionLesson(v1, "approved", {
      reviewed_by: "Elena Vargas (FICTICIA)",
      approved_by: "Elena Vargas (FICTICIA)",
      reviewed_at: `2026-12-09T21:1${idx}:00Z`,
      reason: `Confirmada por Calidad (${def.rule_ref}).`,
    });
    history.push(v1, v2);
  }
  return history;
}

describe("D4 rnc_calidad rulepack and closure_gate", () => {
  it("validates rnc_calidad.json with 3 confirmed rules and closure_gate, while reporte_8d without closure_gate remains valid", () => {
    assert.equal(RNC_PACK.doc_type, "rnc_calidad");
    assert.equal(RNC_PACK.status, "confirmado_por_calidad");
    assert.deepEqual(
      RNC_PACK.rules.map((r) => r.rule_ref),
      ["RNC-DOC-01", "RNC-AMEF-01", "RNC-REAC-01"],
    );
    assert.ok(RNC_PACK.closure_gate);
    assert.equal(PACK_8D.closure_gate, undefined);

    // Invalid closure_gate regex rejected
    assert.throws(
      () =>
        validateRulepack({
          ...RNC_PACK,
          closure_gate: {
            closed_pattern: "[broken",
            required_patterns: ["ok"],
            message: "msg",
          },
        }),
      RulepackError,
    );
  });

  it("scores 0/3 without approved lessons and 3/3 on case-02..04 with 3 approved lessons", () => {
    const approvedHistory = makeApprovedRncLessons();

    for (const file of ["case-01.json", "case-02.json", "case-03.json", "case-04.json"]) {
      const note = loadRncFixture(file);
      const beforeDraft = writeDeterministicDraft(note, [], { rulepack: RNC_PACK });
      const beforeCheck = checkTextAgainstRulepack(beforeDraft.text, RNC_PACK);
      assert.equal(beforeCheck.passed, 0, `${file} debe dar 0/3 sin lecciones`);
      assert.equal(beforeCheck.total, 3);
      assert.equal(beforeCheck.closure, "open");
      assert.ok(beforeDraft.text.includes("Estado: Abierta, en validación de eficacia."));
      assert.ok(!beforeDraft.text.includes("Estado: Cerrada"));
    }

    for (const file of ["case-02.json", "case-03.json", "case-04.json"]) {
      const note = loadRncFixture(file);
      const afterDraft = writeDeterministicDraft(note, approvedHistory, {
        rulepack: RNC_PACK,
      });
      const afterCheck = checkTextAgainstRulepack(afterDraft.text, RNC_PACK);
      assert.equal(afterCheck.passed, 3, `${file} debe dar 3/3 con 3 lecciones aprobadas`);
      assert.equal(afterCheck.total, 3);
      assert.equal(afterCheck.closure, "open");
    }
  });

  it("blocks premature closure (antes), keeps open after lessons (después), and validates closure with objective efficacy evidence", () => {
    const antesText = [
      "Reporte de No Conformidad — Vidrio Automotriz FICTICIA",
      "Folio: RNC-2026-118",
      "Origen: Auditoría de proceso por capas (LPA), línea de laminado 2",
      "Descripción: La hoja de verificación del autoclave en piso es la Rev. 04; en sistema está la Rev. 05.",
      "Disposición: 36 piezas en cuarentena.",
      "Causa raíz: El supervisor imprime formatos de más (Método: 5 Porqués).",
      "Acción correctiva: Se habló con el supervisor y se capacitó al operador. Es imposible que vuelva a ocurrir.",
      "Estado: Cerrada.",
    ].join("\n");

    const antesCheck = checkTextAgainstRulepack(antesText, RNC_PACK);
    assert.equal(antesCheck.passed, 0);
    assert.equal(antesCheck.closure, "blocked");
    assert.ok(antesCheck.closure_message?.includes("eficacia"));

    const approvedHistory = makeApprovedRncLessons();
    const case01 = loadRncFixture("case-01.json");
    const despuesDraft = writeDeterministicDraft(case01, approvedHistory, {
      rulepack: RNC_PACK,
    });
    const despuesCheck = checkTextAgainstRulepack(despuesDraft.text, RNC_PACK);
    assert.equal(despuesCheck.passed, 3);
    assert.equal(despuesCheck.closure, "open");
    assert.equal(despuesCheck.closure_message, undefined);

    const cierreValidoText = [
      despuesDraft.text.replace("Estado: Abierta, en validación de eficacia.", "").trim(),
      "Validación de eficacia: 0 PPM del cliente en 30 días y gráfica de control del autoclave estable (FICTICIO)",
      "Fecha de validación: 2027-01-12",
      "Estado: Cerrada.",
    ].join("\n");

    const cierreCheck = checkTextAgainstRulepack(cierreValidoText, RNC_PACK);
    assert.equal(cierreCheck.passed, 3);
    assert.equal(cierreCheck.closure, "valid");
    assert.equal(cierreCheck.closure_message, undefined);
  });

  it("writer never emits Estado: Cerrada if the note lacks efficacy evidence", () => {
    const case01 = loadRncFixture("case-01.json");
    const prematureNote: NoteV2 = {
      ...case01,
      facts: [...case01.facts, { text: "Estado: Cerrada.", rule_type: null }],
    };
    const draft = writeDeterministicDraft(prematureNote, makeApprovedRncLessons(), {
      rulepack: RNC_PACK,
    });
    assert.ok(!draft.text.includes("Estado: Cerrada"));
    assert.ok(draft.text.includes("Estado: Abierta, en validación de eficacia."));
    assert.equal(checkTextAgainstRulepack(draft.text, RNC_PACK).closure, "open");
  });
});
