export type LessonState = "proposed" | "approved" | "rejected" | "retired";

export interface LessonSource {
  doc_type: string;
  document_id: string;
  chat_message_id: string;
}

export interface LessonV3 {
  schema_version: "lesson.v3";
  lesson_id: string;
  version: number;
  doc_type: string;
  rule_type: string;
  rule_ref: string;
  trigger: string;
  rule: string;
  source: LessonSource;
  state: LessonState;
  reviewed_by: string | null;
  approved_by: string | null;
  reviewed_at: string | null;
  reason: string | null;
  created_at: string;
}

export interface ProposeLessonInput {
  lesson_id: string;
  doc_type: string;
  rule_type: string;
  rule_ref: string;
  trigger: string;
  rule: string;
  source: LessonSource;
  created_at?: string;
}

export interface TransitionInput {
  reviewed_by: string;
  approved_by?: string;
  reviewed_at?: string;
  reason: string;
}

export type LessonErrorCode = "VALIDATION_ERROR" | "INVALID_TRANSITION";

export class LessonError extends Error {
  code: LessonErrorCode;

  constructor(code: LessonErrorCode, message: string) {
    super(message);
    this.name = "LessonError";
    this.code = code;
  }
}

const ID_RE = /^[A-Za-z0-9][A-Za-z0-9_.:-]*$/;
const UTC_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;

const VALID_STATES: ReadonlySet<string> = new Set([
  "proposed",
  "approved",
  "rejected",
  "retired",
]);

const EXPECTED_KEYS: ReadonlySet<string> = new Set([
  "schema_version",
  "lesson_id",
  "version",
  "doc_type",
  "rule_type",
  "rule_ref",
  "trigger",
  "rule",
  "source",
  "state",
  "reviewed_by",
  "approved_by",
  "reviewed_at",
  "reason",
  "created_at",
]);

const SOURCE_KEYS: ReadonlySet<string> = new Set([
  "doc_type",
  "document_id",
  "chat_message_id",
]);

const ALLOWED_TRANSITIONS: Record<LessonState, ReadonlySet<LessonState>> = {
  proposed: new Set(["approved", "rejected"]),
  approved: new Set(["retired"]),
  rejected: new Set(),
  retired: new Set(),
};

function requireCondition(
  condition: unknown,
  message: string,
  code: LessonErrorCode = "VALIDATION_ERROR",
): asserts condition {
  if (!condition) {
    throw new LessonError(code, message);
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isValidId(value: unknown): value is string {
  return isNonEmptyString(value) && ID_RE.test(value);
}

function isValidUtc(value: unknown): value is string {
  if (!isNonEmptyString(value) || !UTC_RE.test(value)) {
    return false;
  }
  const parsed = Date.parse(value);
  return !Number.isNaN(parsed);
}

function hasExactKeys(
  obj: Record<string, unknown>,
  expected: ReadonlySet<string>,
): boolean {
  const keys = Object.keys(obj);
  if (keys.length !== expected.size) {
    return false;
  }
  for (const key of keys) {
    if (!expected.has(key)) {
      return false;
    }
  }
  return true;
}

export function nowUtc(): string {
  return new Date().toISOString();
}

export function validateLesson(input: unknown): LessonV3 {
  requireCondition(isPlainObject(input), "lesson.v3 debe ser un objeto JSON");
  requireCondition(
    hasExactKeys(input, EXPECTED_KEYS),
    "lesson.v3 tiene campos faltantes o no permitidos",
  );
  requireCondition(
    input.schema_version === "lesson.v3",
    "schema_version debe ser 'lesson.v3'",
  );
  requireCondition(isValidId(input.lesson_id), "lesson_id inválido");
  requireCondition(
    typeof input.version === "number" &&
      Number.isInteger(input.version) &&
      input.version >= 1,
    "version debe ser un entero >= 1",
  );
  requireCondition(isValidId(input.doc_type), "doc_type inválido");
  requireCondition(isValidId(input.rule_type), "rule_type inválido");
  requireCondition(isNonEmptyString(input.rule_ref), "rule_ref vacío");
  requireCondition(isNonEmptyString(input.trigger), "trigger vacío");
  requireCondition(isNonEmptyString(input.rule), "rule vacío");
  requireCondition(isValidUtc(input.created_at), "created_at debe ser UTC ISO-8601 con sufijo Z");

  const source = input.source;
  requireCondition(isPlainObject(source), "source debe ser un objeto");
  requireCondition(
    hasExactKeys(source, SOURCE_KEYS),
    "source debe contener exactamente doc_type, document_id y chat_message_id",
  );
  requireCondition(isValidId(source.doc_type), "source.doc_type inválido");
  requireCondition(isValidId(source.document_id), "source.document_id inválido");
  requireCondition(
    isValidId(source.chat_message_id),
    "source.chat_message_id inválido",
  );
  requireCondition(
    source.doc_type === input.doc_type,
    "source.doc_type debe coincidir con doc_type",
  );

  requireCondition(
    typeof input.state === "string" && VALID_STATES.has(input.state),
    "state inválido (permitidos: proposed, approved, rejected, retired)",
  );

  const state = input.state as LessonState;
  if (state === "proposed") {
    requireCondition(
      input.reviewed_by === null &&
        input.approved_by === null &&
        input.reviewed_at === null &&
        input.reason === null,
      "en estado proposed, reviewed_by, approved_by, reviewed_at y reason deben ser null",
    );
  } else if (state === "approved") {
    requireCondition(
      isNonEmptyString(input.reviewed_by),
      "approved exige reviewed_by",
    );
    requireCondition(
      isNonEmptyString(input.approved_by),
      "approved exige approved_by",
    );
    requireCondition(
      isValidUtc(input.reviewed_at),
      "approved exige reviewed_at UTC ISO-8601",
    );
    requireCondition(isNonEmptyString(input.reason), "approved exige reason");
  } else {
    // rejected or retired
    requireCondition(
      isNonEmptyString(input.reviewed_by),
      `${state} exige reviewed_by`,
    );
    requireCondition(
      input.approved_by === null,
      `${state} debe tener approved_by en null`,
    );
    requireCondition(
      isValidUtc(input.reviewed_at),
      `${state} exige reviewed_at UTC ISO-8601`,
    );
    requireCondition(isNonEmptyString(input.reason), `${state} exige reason`);
  }

  return structuredClone(input) as LessonV3;
}

export function validateLessonTransition(
  previousInput: unknown,
  nextInput: unknown,
): LessonV3 {
  const prev = validateLesson(previousInput);
  const next = validateLesson(nextInput);

  requireCondition(
    next.lesson_id === prev.lesson_id,
    "lesson_id no puede cambiar entre versiones",
    "INVALID_TRANSITION",
  );
  requireCondition(
    next.version === prev.version + 1,
    `version debe incrementarse de ${prev.version} a ${prev.version + 1}`,
    "INVALID_TRANSITION",
  );
  requireCondition(
    ALLOWED_TRANSITIONS[prev.state].has(next.state),
    `transición inválida: ${prev.state} -> ${next.state}`,
    "INVALID_TRANSITION",
  );

  // Immutable rule and source fields across versions
  requireCondition(
    next.doc_type === prev.doc_type &&
      next.rule_type === prev.rule_type &&
      next.rule_ref === prev.rule_ref &&
      next.trigger === prev.trigger &&
      next.rule === prev.rule &&
      next.created_at === prev.created_at &&
      next.source.doc_type === prev.source.doc_type &&
      next.source.document_id === prev.source.document_id &&
      next.source.chat_message_id === prev.source.chat_message_id,
    "los campos de regla, source y created_at son inmutables entre versiones",
    "INVALID_TRANSITION",
  );

  return next;
}

export function createProposedLesson(input: ProposeLessonInput): LessonV3 {
  const candidate: LessonV3 = {
    schema_version: "lesson.v3",
    lesson_id: input.lesson_id,
    version: 1,
    doc_type: input.doc_type,
    rule_type: input.rule_type,
    rule_ref: input.rule_ref,
    trigger: input.trigger,
    rule: input.rule,
    source: {
      doc_type: input.source.doc_type,
      document_id: input.source.document_id,
      chat_message_id: input.source.chat_message_id,
    },
    state: "proposed",
    reviewed_by: null,
    approved_by: null,
    reviewed_at: null,
    reason: null,
    created_at: input.created_at ?? nowUtc(),
  };
  return validateLesson(candidate);
}

export function transitionLesson(
  previous: LessonV3,
  targetState: Exclude<LessonState, "proposed">,
  input: TransitionInput,
): LessonV3 {
  const prev = validateLesson(previous);
  requireCondition(
    ALLOWED_TRANSITIONS[prev.state].has(targetState),
    `transición inválida: ${prev.state} -> ${targetState}`,
    "INVALID_TRANSITION",
  );

  const reviewedAt = input.reviewed_at ?? nowUtc();
  const approvedBy =
    targetState === "approved"
      ? (input.approved_by ?? input.reviewed_by)
      : null;

  const candidate: LessonV3 = {
    ...prev,
    source: { ...prev.source },
    version: prev.version + 1,
    state: targetState,
    reviewed_by: input.reviewed_by,
    approved_by: approvedBy,
    reviewed_at: reviewedAt,
    reason: input.reason,
  };

  return validateLessonTransition(prev, candidate);
}

export function latestLessonsById(history: readonly LessonV3[]): LessonV3[] {
  const latest = new Map<string, LessonV3>();
  for (const item of history) {
    const valid = validateLesson(item);
    const existing = latest.get(valid.lesson_id);
    if (!existing || valid.version > existing.version) {
      latest.set(valid.lesson_id, valid);
    }
  }
  return Array.from(latest.values()).sort((a, b) =>
    a.lesson_id.localeCompare(b.lesson_id),
  );
}

export function activeApprovedLessons(
  history: readonly LessonV3[],
  docType: string,
): LessonV3[] {
  return latestLessonsById(history).filter(
    (lesson) => lesson.doc_type === docType && lesson.state === "approved",
  );
}
