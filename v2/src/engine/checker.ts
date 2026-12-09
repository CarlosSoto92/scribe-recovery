import type { RulepackV1 } from "./rulepack.ts";
import { validateRulepack } from "./rulepack.ts";

export type ClosureStatus = "open" | "blocked" | "valid";

export interface RuleCheckResult {
  rule_type: string;
  rule_ref: string;
  ok: boolean;
  failures: string[];
}

export interface DocumentCheckReport {
  doc_type: string;
  passed: number;
  total: number;
  results: RuleCheckResult[];
  closure: ClosureStatus;
  closure_message?: string;
}

export function checkTextAgainstRulepack(
  text: string,
  rulepackInput: RulepackV1,
): DocumentCheckReport {
  const pack = validateRulepack(rulepackInput);
  if (typeof text !== "string") {
    throw new Error("text debe ser un string");
  }

  const results: RuleCheckResult[] = [];
  let passed = 0;

  for (const rule of pack.rules) {
    const failures: string[] = [];
    for (const check of rule.checks) {
      if (check.kind === "required_pattern") {
        const re = new RegExp(check.pattern);
        if (!re.test(text)) {
          failures.push(`Falta patrón requerido: ${check.pattern}`);
        }
      } else if (check.kind === "forbidden_phrase") {
        const re = new RegExp(check.pattern, "i");
        if (re.test(text)) {
          failures.push(`Contiene frase prohibida: ${check.pattern}`);
        }
      }
    }
    const ok = failures.length === 0;
    if (ok) {
      passed += 1;
    }
    results.push({
      rule_type: rule.rule_type,
      rule_ref: rule.rule_ref,
      ok,
      failures,
    });
  }

  let closure: ClosureStatus = "open";
  let closureMessage: string | undefined;

  if (pack.closure_gate) {
    const closedRe = new RegExp(pack.closure_gate.closed_pattern);
    if (closedRe.test(text)) {
      const missingEvidence = pack.closure_gate.required_patterns.some(
        (pattern) => !new RegExp(pattern).test(text),
      );
      if (missingEvidence) {
        closure = "blocked";
        closureMessage = pack.closure_gate.message;
      } else {
        closure = "valid";
      }
    }
  }

  const report: DocumentCheckReport = {
    doc_type: pack.doc_type,
    passed,
    total: results.length,
    results,
    closure,
  };
  if (closureMessage !== undefined) {
    report.closure_message = closureMessage;
  }
  return report;
}
