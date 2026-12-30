import type { RulepackV1 } from "../engine/rulepack.ts";
import { matchRuleByKeywords } from "./chat.ts";

export interface ModelTargetConfig {
  baseUrl: string;
  modelName: string;
  apiKey?: string;
}

export interface ModelConfig {
  primary: ModelTargetConfig | null;
  fallback: ModelTargetConfig | null;
  timeoutMs: number;
  reasoningEffort?: string;
}

export interface ModelConfigSummary {
  primary: string | null;
  fallback: string | null;
  keywords: true;
}

export interface ModelInterpretResult {
  rule_ref: string | null;
  interpreted_by: string;
}

const DEFAULT_TIMEOUT_MS = 4000;

function cleanString(value: string | undefined): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function isUnresolvedPlaceholder(value: string | null): boolean {
  if (!value) {
    return true;
  }
  return (
    value.startsWith("op://") ||
    (value.startsWith("<") && value.endsWith(">"))
  );
}

export function loadModelConfigFromEnv(
  env: Record<string, string | undefined> = process.env,
): ModelConfig {
  const primaryUrl = cleanString(env.SCRIBE_MODEL_BASE_URL);
  const primaryName = cleanString(env.SCRIBE_MODEL_NAME);
  const primaryKeyRaw = cleanString(env.SCRIBE_MODEL_API_KEY);
  const primaryKey =
    primaryKeyRaw && !isUnresolvedPlaceholder(primaryKeyRaw)
      ? primaryKeyRaw
      : undefined;

  const primary: ModelTargetConfig | null =
    primaryUrl && primaryName && !isUnresolvedPlaceholder(primaryName)
      ? {
          baseUrl: primaryUrl.replace(/\/+$/, ""),
          modelName: primaryName,
          apiKey: primaryKey,
        }
      : null;

  const fallbackUrl = cleanString(env.SCRIBE_MODEL_FALLBACK_BASE_URL);
  const fallbackName = cleanString(env.SCRIBE_MODEL_FALLBACK_NAME);
  const fallbackKeyRaw = cleanString(env.SCRIBE_MODEL_FALLBACK_API_KEY);
  const fallbackKey =
    fallbackKeyRaw && !isUnresolvedPlaceholder(fallbackKeyRaw)
      ? fallbackKeyRaw
      : undefined;

  const fallback: ModelTargetConfig | null =
    fallbackUrl && fallbackName && !isUnresolvedPlaceholder(fallbackName)
      ? {
          baseUrl: fallbackUrl.replace(/\/+$/, ""),
          modelName: fallbackName,
          apiKey: fallbackKey,
        }
      : null;

  const rawTimeout = cleanString(env.SCRIBE_MODEL_TIMEOUT_MS);
  const parsedTimeout = rawTimeout ? Number.parseInt(rawTimeout, 10) : NaN;
  const timeoutMs =
    Number.isInteger(parsedTimeout) && parsedTimeout > 0
      ? parsedTimeout
      : DEFAULT_TIMEOUT_MS;

  const reasoningEffort = cleanString(env.SCRIBE_MODEL_REASONING_EFFORT) ?? undefined;

  return { primary, fallback, timeoutMs, reasoningEffort };
}

export function summarizeModelConfig(config: ModelConfig): ModelConfigSummary {
  return {
    primary: config.primary ? config.primary.modelName : null,
    fallback: config.fallback ? config.fallback.modelName : null,
    keywords: true,
  };
}

function buildSystemPrompt(rulepack: RulepackV1): string {
  const rulesList = rulepack.rules
    .map((rule) => `- ${rule.rule_ref}: ${rule.description}`)
    .join("\n");

  return [
    "Eres un clasificador estricto de reglas de Calidad.",
    "Lee el mensaje de la revisora y elige UNA sola regla de la siguiente lista, o null si no corresponde a ninguna:",
    rulesList,
    'Responde EXCLUSIVAMENTE con un objeto JSON válido con la forma {"rule_ref": "<uno de la lista>" | null}.',
    "No incluyas explicaciones ni texto adicional.",
  ].join("\n");
}

function extractRuleRefFromContent(
  content: unknown,
  allowedRefs: ReadonlySet<string>,
): { valid: true; rule_ref: string | null } | { valid: false } {
  if (typeof content !== "string") {
    return { valid: false };
  }
  let cleaned = content.trim();
  const fenced = cleaned.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenced) {
    cleaned = fenced[1].trim();
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return { valid: false };
  }

  if (
    typeof parsed !== "object" ||
    parsed === null ||
    Array.isArray(parsed) ||
    !("rule_ref" in parsed)
  ) {
    return { valid: false };
  }

  const ref = (parsed as Record<string, unknown>).rule_ref;
  if (ref === null) {
    return { valid: true, rule_ref: null };
  }
  if (typeof ref === "string" && allowedRefs.has(ref)) {
    return { valid: true, rule_ref: ref };
  }
  return { valid: false };
}

async function queryOpenAiCompatibleTarget(
  target: ModelTargetConfig,
  message: string,
  rulepack: RulepackV1,
  timeoutMs: number,
  reasoningEffort?: string,
): Promise<{ valid: true; rule_ref: string | null } | { valid: false }> {
  const allowedRefs = new Set(rulepack.rules.map((r) => r.rule_ref));
  const endpoint = `${target.baseUrl.replace(/\/+$/, "")}/chat/completions`;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (target.apiKey) {
    headers.Authorization = `Bearer ${target.apiKey}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const reqBody: Record<string, unknown> = {
      model: target.modelName,
      temperature: 0,
      messages: [
        { role: "system", content: buildSystemPrompt(rulepack) },
        { role: "user", content: message },
      ],
    };
    if (reasoningEffort) {
      reqBody.reasoning_effort = reasoningEffort;
    }

    const response = await fetch(endpoint, {
      method: "POST",
      headers,
      signal: controller.signal,
      body: JSON.stringify(reqBody),
    });

    if (!response.ok) {
      return { valid: false };
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: unknown } }>;
    };
    const content = payload?.choices?.[0]?.message?.content;
    return extractRuleRefFromContent(content, allowedRefs);
  } catch {
    return { valid: false };
  } finally {
    clearTimeout(timer);
  }
}

export async function interpretWithModel(params: {
  message: string;
  rulepack: RulepackV1;
  config: ModelConfig;
}): Promise<ModelInterpretResult> {
  const { message, rulepack, config } = params;
  const trimmed = message.trim();

  if (trimmed.length > 0 && config.primary) {
    const primaryRes = await queryOpenAiCompatibleTarget(
      config.primary,
      trimmed,
      rulepack,
      config.timeoutMs,
      config.reasoningEffort,
    );
    if (primaryRes.valid) {
      return {
        rule_ref: primaryRes.rule_ref,
        interpreted_by: `model:${config.primary.modelName}`,
      };
    }
  }

  if (trimmed.length > 0 && config.fallback) {
    const fallbackRes = await queryOpenAiCompatibleTarget(
      config.fallback,
      trimmed,
      rulepack,
      config.timeoutMs,
      config.reasoningEffort,
    );
    if (fallbackRes.valid) {
      return {
        rule_ref: fallbackRes.rule_ref,
        interpreted_by: `model_fallback:${config.fallback.modelName}`,
      };
    }
  }

  const matched = matchRuleByKeywords(rulepack, trimmed);
  return {
    rule_ref: matched ? matched.rule_ref : null,
    interpreted_by: "keywords",
  };
}
