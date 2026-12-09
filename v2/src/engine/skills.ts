import type { LessonV3 } from "./lesson.ts";
import { activeApprovedLessons, validateLesson } from "./lesson.ts";
import type { RulepackV1 } from "./rulepack.ts";

export interface GeneratedSkill {
  doc_type: string;
  version: number;
  lesson_ids: string[];
  markdown: string;
}

export function computeSkillVersion(
  history: readonly LessonV3[],
  docType: string,
): number {
  let count = 0;
  for (const item of history) {
    const valid = validateLesson(item);
    if (
      valid.doc_type === docType &&
      (valid.state === "approved" || valid.state === "retired")
    ) {
      count += 1;
    }
  }
  return count;
}

export function generateSkillMarkdown(
  docType: string,
  history: readonly LessonV3[],
  rulepack?: RulepackV1,
): GeneratedSkill {
  const version = computeSkillVersion(history, docType);
  const active = activeApprovedLessons(history, docType).sort((a, b) => {
    const byRef = a.rule_ref.localeCompare(b.rule_ref);
    if (byRef !== 0) {
      return byRef;
    }
    return a.lesson_id.localeCompare(b.lesson_id);
  });

  const label = rulepack ? rulepack.label : docType;
  const description = `Reglas aprobadas por Calidad para ${label} (v${version}).`;

  const lines: string[] = [
    "---",
    `name: ${docType}`,
    `description: ${description}`,
    `version: ${version}`,
    "---",
    "",
    `# Skill: ${label}`,
    "",
    `- **doc_type:** \`${docType}\``,
    `- **Versión:** \`v${version}\``,
    `- **Lecciones aprobadas vigentes:** ${active.length}`,
    "",
  ];

  if (active.length === 0) {
    lines.push("_Sin lecciones aprobadas vigentes para este tipo de documento._");
  } else {
    lines.push("## Reglas vigentes", "");
    for (const lesson of active) {
      lines.push(
        `### ${lesson.rule_ref} · \`${lesson.rule_type}\``,
        `- **Regla:** ${lesson.rule}`,
        `- **Disparador:** ${lesson.trigger}`,
        `- **Lección:** \`${lesson.lesson_id}@v${lesson.version}\``,
        `- **Aprobada por:** ${lesson.approved_by} (${lesson.reviewed_at})`,
        `- **Motivo:** ${lesson.reason}`,
        "",
      );
    }
  }

  return {
    doc_type: docType,
    version,
    lesson_ids: active.map((l) => `${l.lesson_id}@v${l.version}`),
    markdown: `${lines.join("\n").trimEnd()}\n`,
  };
}
