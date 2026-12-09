import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export type RulepackStatus =
  | "provisional"
  | "confirmed"
  | "confirmado_por_calidad"
  | "retired";
export type RuleCheckKind = "required_pattern" | "forbidden_phrase";

export interface RuleCheck {
  kind: RuleCheckKind;
  pattern: string;
}

export interface RuleSpec {
  rule_type: string;
  rule_ref: string;
  description: string;
  keywords: string[];
  checks: RuleCheck[];
}

export interface ClosureGate {
  closed_pattern: string;
  required_patterns: string[];
  message: string;
}

export interface RulepackV1 {
  schema_version: "rulepack.v1";
  doc_type: string;
  label: string;
  status: RulepackStatus;
  synthetic: boolean;
  rules: RuleSpec[];
  closure_gate?: ClosureGate;
}

export class RulepackError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RulepackError";
  }
}

const ID_RE = /^[A-Za-z0-9][A-Za-z0-9_.:-]*$/;
const REQUIRED_TOP_KEYS: ReadonlySet<string> = new Set([
  "schema_version",
  "doc_type",
  "label",
  "status",
  "synthetic",
  "rules",
]);
const ALLOWED_TOP_KEYS: ReadonlySet<string> = new Set([
  ...REQUIRED_TOP_KEYS,
  "closure_gate",
]);
const RULE_KEYS: ReadonlySet<string> = new Set([
  "rule_type",
  "rule_ref",
  "description",
  "keywords",
  "checks",
]);
const CHECK_KEYS: ReadonlySet<string> = new Set(["kind", "pattern"]);
const CLOSURE_GATE_KEYS: ReadonlySet<string> = new Set([
  "closed_pattern",
  "required_patterns",
  "message",
]);
const VALID_STATUSES: ReadonlySet<string> = new Set([
  "provisional",
  "confirmed",
  "confirmado_por_calidad",
  "retired",
]);
const VALID_CHECK_KINDS: ReadonlySet<string> = new Set([
  "required_pattern",
  "forbidden_phrase",
]);

function requireRulepack(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new RulepackError(message);
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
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

function assertValidRegex(pattern: string, flags: string, context: string): void {
  try {
    new RegExp(pattern, flags);
  } catch {
    throw new RulepackError(`expresión regular inválida en ${context}: ${pattern}`);
  }
}

export function validateRulepack(input: unknown): RulepackV1 {
  requireRulepack(isPlainObject(input), "rulepack.v1 debe ser un objeto JSON");
  for (const reqKey of REQUIRED_TOP_KEYS) {
    requireRulepack(reqKey in input, `rulepack.v1 falta campo obligatorio: ${reqKey}`);
  }
  for (const key of Object.keys(input)) {
    requireRulepack(
      ALLOWED_TOP_KEYS.has(key),
      `rulepack.v1 tiene campo no permitido: ${key}`,
    );
  }
  requireRulepack(
    input.schema_version === "rulepack.v1",
    "schema_version debe ser 'rulepack.v1'",
  );
  requireRulepack(
    isNonEmptyString(input.doc_type) && ID_RE.test(input.doc_type),
    "doc_type inválido",
  );
  requireRulepack(isNonEmptyString(input.label), "label vacío");
  requireRulepack(
    typeof input.status === "string" && VALID_STATUSES.has(input.status),
    "status inválido (permitidos: provisional, confirmed, confirmado_por_calidad, retired)",
  );
  requireRulepack(
    typeof input.synthetic === "boolean",
    "synthetic debe ser booleano",
  );
  requireRulepack(
    Array.isArray(input.rules) && input.rules.length > 0,
    "rules debe ser una lista no vacía",
  );

  const seenRuleTypes = new Set<string>();
  const seenRuleRefs = new Set<string>();

  for (const rawRule of input.rules) {
    requireRulepack(isPlainObject(rawRule), "cada regla debe ser un objeto");
    requireRulepack(
      hasExactKeys(rawRule, RULE_KEYS),
      "regla con campos faltantes o no permitidos",
    );
    requireRulepack(
      isNonEmptyString(rawRule.rule_type) && ID_RE.test(rawRule.rule_type),
      "rule_type inválido",
    );
    requireRulepack(
      !seenRuleTypes.has(rawRule.rule_type),
      `rule_type duplicado: ${rawRule.rule_type}`,
    );
    seenRuleTypes.add(rawRule.rule_type);

    requireRulepack(isNonEmptyString(rawRule.rule_ref), "rule_ref vacío");
    requireRulepack(
      !seenRuleRefs.has(rawRule.rule_ref),
      `rule_ref duplicado: ${rawRule.rule_ref}`,
    );
    seenRuleRefs.add(rawRule.rule_ref);

    requireRulepack(isNonEmptyString(rawRule.description), "description vacía");
    requireRulepack(
      Array.isArray(rawRule.keywords) && rawRule.keywords.length > 0,
      `keywords vacío en regla ${rawRule.rule_type}`,
    );
    for (const kw of rawRule.keywords) {
      requireRulepack(
        isNonEmptyString(kw),
        `keyword inválido en regla ${rawRule.rule_type}`,
      );
    }

    requireRulepack(
      Array.isArray(rawRule.checks) && rawRule.checks.length > 0,
      `checks vacío en regla ${rawRule.rule_type}`,
    );
    for (const rawCheck of rawRule.checks) {
      requireRulepack(
        isPlainObject(rawCheck) && hasExactKeys(rawCheck, CHECK_KEYS),
        `check inválido en regla ${rawRule.rule_type}`,
      );
      requireRulepack(
        typeof rawCheck.kind === "string" &&
          VALID_CHECK_KINDS.has(rawCheck.kind),
        `kind inválido en regla ${rawRule.rule_type}`,
      );
      requireRulepack(
        isNonEmptyString(rawCheck.pattern),
        `pattern vacío en regla ${rawRule.rule_type}`,
      );
      assertValidRegex(
        rawCheck.pattern,
        rawCheck.kind === "forbidden_phrase" ? "i" : "",
        `regla ${rawRule.rule_type}`,
      );
    }
  }

  if (input.closure_gate !== undefined) {
    const gate = input.closure_gate;
    requireRulepack(
      isPlainObject(gate) && hasExactKeys(gate, CLOSURE_GATE_KEYS),
      "closure_gate debe contener exactamente closed_pattern, required_patterns y message",
    );
    requireRulepack(
      isNonEmptyString(gate.closed_pattern),
      "closure_gate.closed_pattern vacío",
    );
    assertValidRegex(gate.closed_pattern, "", "closure_gate.closed_pattern");
    requireRulepack(
      Array.isArray(gate.required_patterns) && gate.required_patterns.length > 0,
      "closure_gate.required_patterns debe ser una lista no vacía",
    );
    for (const pattern of gate.required_patterns) {
      requireRulepack(
        isNonEmptyString(pattern),
        "patrón vacío en closure_gate.required_patterns",
      );
      assertValidRegex(pattern, "", "closure_gate.required_patterns");
    }
    requireRulepack(
      isNonEmptyString(gate.message),
      "closure_gate.message vacío",
    );
  }

  return structuredClone(input) as RulepackV1;
}

export function loadRulepackFromFile(filePath: string): RulepackV1 {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(filePath, "utf8"));
  } catch (err) {
    throw new RulepackError(
      `No se pudo leer/parsear el rulepack ${filePath}: ${(err as Error).message}`,
    );
  }
  return validateRulepack(parsed);
}

export function loadRulepacksFromDir(dirPath: string): Map<string, RulepackV1> {
  const entries = readdirSync(dirPath)
    .filter((name) => name.endsWith(".json"))
    .sort();
  const map = new Map<string, RulepackV1>();
  for (const name of entries) {
    const pack = loadRulepackFromFile(join(dirPath, name));
    if (map.has(pack.doc_type)) {
      throw new RulepackError(`doc_type duplicado en ${dirPath}: ${pack.doc_type}`);
    }
    map.set(pack.doc_type, pack);
  }
  return map;
}
