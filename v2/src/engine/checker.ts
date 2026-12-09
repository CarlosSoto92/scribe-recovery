import type { RulepackV1 } from "./rulepack.ts";
import { validateRulepack } from "./rulepack.ts";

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

  return {
    doc_type: pack.doc_type,
    passed,
    total: results.length,
    results,
  };
}
