import type { LessonV3 } from "./lesson.ts";
import { activeApprovedLessons } from "./lesson.ts";
import type { RulepackV1 } from "./rulepack.ts";

export interface NoteFact {
  text: string;
  rule_type: string | null;
}

export interface NoteV2 {
  schema_version: "note.v2";
  note_id: string;
  doc_type: string;
  synthetic: true;
  facts: NoteFact[];
}

export interface DraftResult {
  schema_version: "draft.v2";
  draft_id: string;
  doc_type: string;
  note_id: string;
  applied_lesson_ids: string[];
  text: string;
}

export interface WriteDraftOptions {
  draftSeq?: number;
  rulepack?: RulepackV1;
  oneOffRuleTypes?: readonly string[];
}

export class NoteError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NoteError";
  }
}

const ID_RE = /^[A-Za-z0-9][A-Za-z0-9_.:-]*$/;
const CLOSED_LINE_RE = /^\s*Estado:\s*Cerrada\.?\s*$/i;
const DEFAULT_EFFICACY_PATTERNS = [
  /Validación de eficacia: [^\n]*(PPM|[Gg]ráfica de control|[Aa]nálisis de proceso)/,
  /Fecha de validación: \d{4}-\d{2}-\d{2}/,
];
const OPEN_STATUS_LINE = "Estado: Abierta, en validación de eficacia.";

export function validateNoteV2(input: unknown): NoteV2 {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new NoteError("note.v2 debe ser un objeto JSON");
  }
  const obj = input as Record<string, unknown>;
  if (obj.schema_version !== "note.v2") {
    throw new NoteError("schema_version debe ser 'note.v2'");
  }
  if (typeof obj.note_id !== "string" || !ID_RE.test(obj.note_id)) {
    throw new NoteError("note_id inválido");
  }
  if (typeof obj.doc_type !== "string" || !ID_RE.test(obj.doc_type)) {
    throw new NoteError("doc_type inválido");
  }
  if (obj.synthetic !== true) {
    throw new NoteError("note.v2 exige synthetic: true (solo datos ficticios)");
  }
  if (!Array.isArray(obj.facts) || obj.facts.length === 0) {
    throw new NoteError("facts debe ser una lista no vacía");
  }
  for (const fact of obj.facts) {
    if (typeof fact !== "object" || fact === null || Array.isArray(fact)) {
      throw new NoteError("cada fact debe ser un objeto");
    }
    const f = fact as Record<string, unknown>;
    if (typeof f.text !== "string" || f.text.trim().length === 0) {
      throw new NoteError("fact.text debe ser un string no vacío");
    }
    if (
      f.rule_type !== null &&
      (typeof f.rule_type !== "string" || !ID_RE.test(f.rule_type))
    ) {
      throw new NoteError("fact.rule_type debe ser string ID o null");
    }
  }
  return structuredClone(input) as NoteV2;
}

function hasEfficacyEvidence(text: string, rulepack?: RulepackV1): boolean {
  if (rulepack?.closure_gate) {
    return rulepack.closure_gate.required_patterns.every((pattern) =>
      new RegExp(pattern).test(text),
    );
  }
  return DEFAULT_EFFICACY_PATTERNS.every((re) => re.test(text));
}

export function writeDeterministicDraft(
  noteInput: NoteV2,
  lessonHistory: readonly LessonV3[],
  draftSeqOrOptions: number | WriteDraftOptions = 1,
): DraftResult {
  const note = validateNoteV2(noteInput);
  const options: WriteDraftOptions =
    typeof draftSeqOrOptions === "number"
      ? { draftSeq: draftSeqOrOptions }
      : draftSeqOrOptions;

  const draftSeq = options.draftSeq ?? 1;
  const oneOff = new Set(options.oneOffRuleTypes ?? []);
  const approved = activeApprovedLessons(lessonHistory, note.doc_type);

  const approvedByRule = new Map<string, LessonV3>();
  for (const lesson of approved) {
    approvedByRule.set(lesson.rule_type, lesson);
  }

  const lines: string[] = [];
  const applied = new Set<string>();

  for (const fact of note.facts) {
    if (fact.rule_type === null) {
      lines.push(fact.text);
      continue;
    }
    const matching = approvedByRule.get(fact.rule_type);
    if (matching) {
      lines.push(fact.text);
      applied.add(`${matching.lesson_id}@v${matching.version}`);
    } else if (oneOff.has(fact.rule_type)) {
      lines.push(fact.text);
    }
  }

  let text = lines.join("\n");
  const noteHasEvidence = hasEfficacyEvidence(text, options.rulepack);
  const enforcesClosure =
    Boolean(options.rulepack?.closure_gate) || note.doc_type === "rnc_calidad";

  if (!noteHasEvidence) {
    // Never write "Estado: Cerrada" without objective efficacy validation in the note.
    const sanitized = text
      .split("\n")
      .filter((line) => !CLOSED_LINE_RE.test(line))
      .join("\n");
    text = sanitized;

    if (enforcesClosure && !/^\s*Estado:/m.test(text)) {
      text = `${text}\n${OPEN_STATUS_LINE}`;
    }
  }

  return {
    schema_version: "draft.v2",
    draft_id: `drf_${note.note_id}_${draftSeq}`,
    doc_type: note.doc_type,
    note_id: note.note_id,
    applied_lesson_ids: Array.from(applied).sort(),
    text,
  };
}
