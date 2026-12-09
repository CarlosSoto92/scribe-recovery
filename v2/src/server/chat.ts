import { randomUUID } from "node:crypto";

import type { ProposeLessonInput } from "../engine/lesson.ts";
import { nowUtc } from "../engine/lesson.ts";
import type { RuleSpec, RulepackV1 } from "../engine/rulepack.ts";

export interface ChatInterpretation {
  mode: "no_model" | "model";
  interpreted_by: string;
  matched_rule: RuleSpec | null;
  chat_message_id: string;
  reply: string;
  proposed_input: ProposeLessonInput | null;
  suggestions: Array<{
    rule_type: string;
    rule_ref: string;
    description: string;
    sample_prompt: string;
  }>;
}

function normalizeForMatch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function matchRuleByKeywords(
  rulepack: RulepackV1,
  message: string,
): RuleSpec | null {
  const trimmed = message.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const normalizedMessage = normalizeForMatch(trimmed);
  let bestScore = 0;
  let matched: RuleSpec | null = null;

  for (const rule of rulepack.rules) {
    let score = 0;
    if (normalizedMessage.includes(normalizeForMatch(rule.rule_ref))) {
      score += 5;
    }
    if (normalizedMessage.includes(normalizeForMatch(rule.rule_type))) {
      score += 5;
    }
    for (const kw of rule.keywords) {
      const normKw = normalizeForMatch(kw);
      if (normKw.length > 0 && normalizedMessage.includes(normKw)) {
        score += normKw.includes(" ") ? 3 : 2;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      matched = rule;
    }
  }

  return matched;
}

export function buildChatInterpretation(
  rulepack: RulepackV1,
  params: {
    document_id: string;
    message: string;
    matched_rule: RuleSpec | null;
    interpreted_by: string;
  },
): ChatInterpretation {
  const message = params.message.trim();
  const chatMessageId = `msg_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
  const mode = params.interpreted_by === "keywords" ? "no_model" : "model";
  const suggestions = rulepack.rules.map((rule) => ({
    rule_type: rule.rule_type,
    rule_ref: rule.rule_ref,
    description: rule.description,
    sample_prompt: `Falta cumplir ${rule.rule_ref}: ${rule.description}`,
  }));

  const matched = params.matched_rule;
  if (!matched) {
    return {
      mode,
      interpreted_by: params.interpreted_by,
      matched_rule: null,
      chat_message_id: chatMessageId,
      reply:
        "No identifiqué a qué regla te refieres. Usa una de las sugerencias o menciona la falla (por ejemplo: revisión vigente, AMEF, plan de reacción).",
      proposed_input: null,
      suggestions,
    };
  }

  const shortSuffix = randomUUID().replace(/-/g, "").slice(0, 8);
  const lessonId = `lsn_${rulepack.doc_type}_${matched.rule_type}_${shortSuffix}`;
  const proposedInput: ProposeLessonInput = {
    lesson_id: lessonId,
    doc_type: rulepack.doc_type,
    rule_type: matched.rule_type,
    rule_ref: matched.rule_ref,
    trigger: message.length > 0 ? message : `Hallazgo en ${matched.rule_ref}`,
    rule: matched.description,
    source: {
      doc_type: rulepack.doc_type,
      document_id: params.document_id,
      chat_message_id: chatMessageId,
    },
    created_at: nowUtc(),
  };

  return {
    mode,
    interpreted_by: params.interpreted_by,
    matched_rule: matched,
    chat_message_id: chatMessageId,
    reply: `Propongo guardar la regla ${matched.rule_ref} (${matched.description}) para todos los documentos de tipo ${rulepack.doc_type}. ¿La aprobamos como regla permanente, la aplicamos solo a este documento o la descartamos?`,
    proposed_input: proposedInput,
    suggestions,
  };
}

export function interpretChatNoModel(
  rulepack: RulepackV1,
  params: {
    document_id: string;
    message: string;
    rule_type?: string;
  },
): ChatInterpretation {
  let matched: RuleSpec | null = null;
  if (params.rule_type) {
    matched =
      rulepack.rules.find((rule) => rule.rule_type === params.rule_type) ?? null;
  }
  if (!matched) {
    matched = matchRuleByKeywords(rulepack, params.message);
  }
  return buildChatInterpretation(rulepack, {
    document_id: params.document_id,
    message: params.message,
    matched_rule: matched,
    interpreted_by: "keywords",
  });
}
