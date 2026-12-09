import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { loadRulepackFromFile } from "../src/engine/rulepack.ts";
import { matchRuleByKeywords } from "../src/server/chat.ts";
import {
  interpretWithModel,
  loadModelConfigFromEnv,
  summarizeModelConfig,
} from "../src/server/model.ts";

interface EvalCase {
  id: string;
  message: string;
  expected_rule_ref: string | null;
  has_keywords: boolean;
}

interface EvalDataset {
  doc_type: string;
  cases: EvalCase[];
}

const __dirname = dirname(fileURLToPath(import.meta.url));
const V2_ROOT = resolve(__dirname, "..");

const dataset = JSON.parse(
  readFileSync(resolve(V2_ROOT, "eval/chat_messages.json"), "utf8"),
) as EvalDataset;
const rulepack = loadRulepackFromFile(
  resolve(V2_ROOT, "rulepacks", `${dataset.doc_type}.json`),
);
const config = loadModelConfigFromEnv(process.env);
const summary = summarizeModelConfig(config);

console.log(
  `Evaluación de chat (${dataset.cases.length} mensajes ficticios · ${dataset.doc_type})`,
);
console.log(
  `Configuración: primary=${summary.primary ?? "none"}, fallback=${summary.fallback ?? "none"}, timeout=${config.timeoutMs}ms\n`,
);

let kwTotal = 0;
let kwNoKw = 0;
let modelTotal = 0;
let modelNoKw = 0;
let noKwCount = 0;

console.log(
  "| ID | Esperado | Sin KW | Keywords | Modelo | interpreted_by | ms |",
);
console.log("|---|---|---|---|---|---|---|");

for (const item of dataset.cases) {
  const kwMatched = matchRuleByKeywords(rulepack, item.message);
  const kwRef = kwMatched ? kwMatched.rule_ref : null;
  const kwOk = kwRef === item.expected_rule_ref;
  if (kwOk) {
    kwTotal += 1;
  }

  const started = Date.now();
  const modelRes = await interpretWithModel({
    message: item.message,
    rulepack,
    config,
  });
  const elapsedMs = Date.now() - started;
  const modelOk = modelRes.rule_ref === item.expected_rule_ref;
  if (modelOk) {
    modelTotal += 1;
  }

  if (!item.has_keywords && item.expected_rule_ref !== null) {
    noKwCount += 1;
    if (kwOk) {
      kwNoKw += 1;
    }
    if (modelOk) {
      modelNoKw += 1;
    }
  }

  console.log(
    `| ${item.id} | ${item.expected_rule_ref ?? "null"} | ${item.has_keywords ? "no" : "sí"} | ${kwRef ?? "null"} ${kwOk ? "✅" : "❌"} | ${modelRes.rule_ref ?? "null"} ${modelOk ? "✅" : "❌"} | ${modelRes.interpreted_by} | ${elapsedMs} |`,
  );
}

console.log("\nResumen:");
console.log(
  `- Keywords: ${kwTotal}/${dataset.cases.length} total (${kwNoKw}/${noKwCount} en mensajes con regla sin palabras clave)`,
);
console.log(
  `- Adaptador (${summary.primary ?? summary.fallback ?? "keywords"}): ${modelTotal}/${dataset.cases.length} total (${modelNoKw}/${noKwCount} en mensajes con regla sin palabras clave)`,
);
