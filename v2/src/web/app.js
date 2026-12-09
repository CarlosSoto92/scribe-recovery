const state = {
  docTypes: [],
  docType: "rnc_calidad",
  noteId: "",
  baselineByKey: new Map(),
  oneOffRuleTypes: [],
  currentDraftText: "",
};

const el = {
  docTypeSelect: document.getElementById("docTypeSelect"),
  noteIdSelect: document.getElementById("noteIdSelect"),
  reviewerInput: document.getElementById("reviewerInput"),
  docHeading: document.getElementById("docHeading"),
  docMeta: document.getElementById("docMeta"),
  scoreBadge: document.getElementById("scoreBadge"),
  closureBadge: document.getElementById("closureBadge"),
  closureAlert: document.getElementById("closureAlert"),
  closureActions: document.getElementById("closureActions"),
  draftText: document.getElementById("draftText"),
  baselineText: document.getElementById("baselineText"),
  rulesList: document.getElementById("rulesList"),
  skillVersionBadge: document.getElementById("skillVersionBadge"),
  activeLessonsList: document.getElementById("activeLessonsList"),
  skillMarkdown: document.getElementById("skillMarkdown"),
  chatLog: document.getElementById("chatLog"),
  quickChips: document.getElementById("quickChips"),
  chatForm: document.getElementById("chatForm"),
  chatInput: document.getElementById("chatInput"),
  btnSimulateBlocked: document.getElementById("btnSimulateBlocked"),
  btnSimulateValid: document.getElementById("btnSimulateValid"),
  btnReloadDraft: document.getElementById("btnReloadDraft"),
};

async function apiJson(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.method === "POST") {
    headers["Content-Type"] = "application/json";
  }
  const res = await fetch(path, { ...options, headers });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || `HTTP ${res.status}`);
  }
  return data;
}

function getReviewer() {
  const val = el.reviewerInput.value.trim();
  return val.length > 0 ? val : "Marisol";
}

function getSelectedDocTypeInfo() {
  return state.docTypes.find((d) => d.doc_type === state.docType) || null;
}

function renderCheckReport(check) {
  el.scoreBadge.textContent = `${check.passed}/${check.total} reglas`;
  el.scoreBadge.className = `badge ${
    check.passed === check.total ? "badge-ok" : "badge-warn"
  }`;

  const info = getSelectedDocTypeInfo();
  const hasGate = Boolean(info && info.has_closure_gate);
  el.closureBadge.classList.toggle("hidden", !hasGate);
  el.closureActions.classList.toggle("hidden", !hasGate);

  if (check.closure === "blocked") {
    el.closureBadge.textContent = "CIERRE BLOQUEADO";
    el.closureBadge.className = "badge badge-danger";
    el.closureAlert.textContent =
      check.closure_message ||
      "Cierre bloqueado: falta validación objetiva de eficacia.";
    el.closureAlert.classList.remove("hidden");
  } else if (check.closure === "valid") {
    el.closureBadge.textContent = "Cierre válido (eficacia verificada)";
    el.closureBadge.className = "badge badge-ok";
    el.closureAlert.classList.add("hidden");
  } else {
    el.closureBadge.textContent = "Abierta en validación";
    el.closureBadge.className = "badge badge-open";
    el.closureAlert.classList.add("hidden");
  }

  el.rulesList.replaceChildren();
  for (const r of check.results) {
    const li = document.createElement("li");
    li.className = `rule-item ${r.ok ? "ok" : "fail"}`;

    const left = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = `${r.rule_ref} · ${r.rule_type}`;
    left.appendChild(title);

    if (!r.ok && r.failures.length > 0) {
      const p = document.createElement("p");
      p.className = "rule-failures";
      p.textContent = r.failures.join(" | ");
      left.appendChild(p);
    }

    const badge = document.createElement("span");
    badge.className = `badge ${r.ok ? "badge-ok" : "badge-danger"}`;
    badge.textContent = r.ok ? "CUMPLE" : "FALLA";

    li.append(left, badge);
    el.rulesList.appendChild(li);
  }
}

async function refreshDraft() {
  if (!state.docType || !state.noteId) {
    return;
  }
  const key = `${state.docType}:${state.noteId}`;
  const draft = await apiJson("/v2/drafts", {
    method: "POST",
    body: JSON.stringify({
      doc_type: state.docType,
      note_id: state.noteId,
      one_off_rule_types: state.oneOffRuleTypes,
    }),
  });

  if (!state.baselineByKey.has(key)) {
    state.baselineByKey.set(key, draft.text);
  }

  state.currentDraftText = draft.text;
  el.docHeading.textContent = `${state.noteId} (${state.docType})`;
  const appliedLabel =
    draft.applied_lesson_ids.length > 0
      ? `Lecciones aplicadas: ${draft.applied_lesson_ids.join(", ")}`
      : "Sin lecciones aprobadas aplicadas";
  const oneOffLabel =
    state.oneOffRuleTypes.length > 0
      ? ` · Solo este documento: ${state.oneOffRuleTypes.join(", ")}`
      : "";
  el.docMeta.textContent = `${appliedLabel}${oneOffLabel}`;

  el.draftText.textContent = draft.text;
  el.baselineText.textContent = state.baselineByKey.get(key) || draft.text;
  renderCheckReport(draft.check);
}

async function refreshSkillAndLessons() {
  if (!state.docType) {
    return;
  }
  const [skill, lessonsResp] = await Promise.all([
    apiJson(`/v2/skills/${encodeURIComponent(state.docType)}`),
    apiJson(
      `/v2/lessons?doc_type=${encodeURIComponent(state.docType)}&state=approved`,
    ),
  ]);

  el.skillVersionBadge.textContent = `v${skill.version}`;
  el.skillMarkdown.textContent = skill.markdown;

  el.activeLessonsList.replaceChildren();
  if (lessonsResp.lessons.length === 0) {
    const empty = document.createElement("li");
    empty.className = "meta";
    empty.textContent = "Aún no hay lecciones aprobadas para este documento.";
    el.activeLessonsList.appendChild(empty);
    return;
  }

  for (const lesson of lessonsResp.lessons) {
    const li = document.createElement("li");
    li.className = "lesson-item";

    const info = document.createElement("div");
    const strong = document.createElement("strong");
    strong.textContent = `${lesson.rule_ref} (${lesson.lesson_id}@v${lesson.version})`;
    const detail = document.createElement("div");
    detail.className = "meta";
    detail.textContent = `Aprobada por ${lesson.approved_by} · ${lesson.reviewed_at}`;
    info.append(strong, detail);

    const retireBtn = document.createElement("button");
    retireBtn.type = "button";
    retireBtn.className = "btn btn-danger";
    retireBtn.textContent = "Retirar";
    retireBtn.addEventListener("click", async () => {
      retireBtn.disabled = true;
      try {
        const retired = await apiJson(
          `/v2/lessons/${encodeURIComponent(lesson.lesson_id)}/retire`,
          {
            method: "POST",
            body: JSON.stringify({
              reviewed_by: getReviewer(),
              reason: "Regla retirada desde el panel de Calidad.",
            }),
          },
        );
        appendBotMessage(
          `Regla ${retired.rule_ref} retirada (${retired.lesson_id}@v${retired.version}). La SKILL.md subió de versión sin esa regla.`,
        );
        await refreshAll();
      } catch (err) {
        appendBotMessage(`Error al retirar: ${err.message}`);
        retireBtn.disabled = false;
      }
    });

    li.append(info, retireBtn);
    el.activeLessonsList.appendChild(li);
  }
}

function appendUserMessage(text) {
  const div = document.createElement("div");
  div.className = "msg msg-user";
  div.textContent = text;
  el.chatLog.appendChild(div);
  el.chatLog.scrollTop = el.chatLog.scrollHeight;
}

function appendBotMessage(text, chatResponse = null) {
  const wrap = document.createElement("div");
  wrap.className = "msg msg-bot";

  const p = document.createElement("div");
  p.textContent = text;
  wrap.appendChild(p);

  if (chatResponse && chatResponse.proposed_lesson) {
    const lesson = chatResponse.proposed_lesson;
    const card = document.createElement("div");
    card.className = "proposal-card";

    const meta = document.createElement("div");
    meta.className = "meta";
    const sourceLabel = chatResponse.interpreted_by || "keywords";
    meta.textContent = `Propuesta ${lesson.rule_ref} · ${lesson.lesson_id}@v${lesson.version} (${lesson.state}) · interpretado por: ${sourceLabel}`;
    card.appendChild(meta);

    const actions = document.createElement("div");
    actions.className = "proposal-actions";

    const approveBtn = document.createElement("button");
    approveBtn.type = "button";
    approveBtn.className = "btn btn-approve";
    approveBtn.textContent = "Aprobar";

    const oneOffBtn = document.createElement("button");
    oneOffBtn.type = "button";
    oneOffBtn.className = "btn btn-secondary";
    oneOffBtn.textContent = "Solo este documento";

    const rejectBtn = document.createElement("button");
    rejectBtn.type = "button";
    rejectBtn.className = "btn btn-danger";
    rejectBtn.textContent = "Descartar";

    const disableAll = () => {
      approveBtn.disabled = true;
      oneOffBtn.disabled = true;
      rejectBtn.disabled = true;
    };

    const markResolved = (badgeClass, badgeLabel, borderColor) => {
      actions.replaceChildren();
      const statusBadge = document.createElement("span");
      statusBadge.className = `badge ${badgeClass}`;
      statusBadge.textContent = badgeLabel;
      actions.appendChild(statusBadge);
      card.style.borderColor = borderColor;
    };

    approveBtn.addEventListener("click", async () => {
      disableAll();
      approveBtn.textContent = "Aprobando…";
      try {
        const approved = await apiJson(
          `/v2/lessons/${encodeURIComponent(lesson.lesson_id)}/approve`,
          {
            method: "POST",
            body: JSON.stringify({
              reviewed_by: getReviewer(),
              approved_by: getReviewer(),
              reason: `Aprobada en chat de Calidad para ${lesson.doc_type}.`,
            }),
          },
        );
        meta.textContent = `${approved.lesson_id}@v${approved.version} · ${approved.reviewed_at}`;
        markResolved("badge-ok", `✓ Aprobada por ${approved.approved_by}`, "#10b981");
        await refreshAll();
      } catch (err) {
        meta.textContent = `Error al aprobar: ${err.message}`;
      }
    });

    oneOffBtn.addEventListener("click", async () => {
      disableAll();
      oneOffBtn.textContent = "Aplicando…";
      try {
        await apiJson(
          `/v2/lessons/${encodeURIComponent(lesson.lesson_id)}/reject`,
          {
            method: "POST",
            body: JSON.stringify({
              reviewed_by: getReviewer(),
              reason: `Solo este documento: aplicada a ${state.noteId} sin crear regla`,
            }),
          },
        );
        if (!state.oneOffRuleTypes.includes(lesson.rule_type)) {
          state.oneOffRuleTypes.push(lesson.rule_type);
        }
        meta.textContent = `Aplicada solo al documento ${state.noteId} (sin modificar SKILL.md).`;
        markResolved("badge-warn", "✓ Solo este documento", "#f59e0b");
        await refreshAll();
      } catch (err) {
        meta.textContent = `Error: ${err.message}`;
      }
    });

    rejectBtn.addEventListener("click", async () => {
      disableAll();
      rejectBtn.textContent = "Descartando…";
      try {
        const rejected = await apiJson(
          `/v2/lessons/${encodeURIComponent(lesson.lesson_id)}/reject`,
          {
            method: "POST",
            body: JSON.stringify({
              reviewed_by: getReviewer(),
              reason: "Descartada por Calidad en revisión de chat.",
            }),
          },
        );
        meta.textContent = `${rejected.lesson_id}@v${rejected.version} · ${rejected.reviewed_at}`;
        markResolved("badge-danger", "✕ Descartada", "#f43f5e");
        await refreshAll();
      } catch (err) {
        meta.textContent = `Error al descartar: ${err.message}`;
      }
    });

    actions.append(approveBtn, oneOffBtn, rejectBtn);
    card.appendChild(actions);
    wrap.appendChild(card);
  }

  el.chatLog.appendChild(wrap);
  el.chatLog.scrollTop = el.chatLog.scrollHeight;
}

function renderQuickChips() {
  el.quickChips.replaceChildren();
  const info = getSelectedDocTypeInfo();
  if (!info) {
    return;
  }
  for (const rule of info.rules) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip";
    btn.textContent = `${rule.rule_ref}: ${rule.description.slice(0, 56)}…`;
    btn.addEventListener("click", () => {
      sendChatMessage(`Falta cumplir ${rule.rule_ref}: ${rule.description}`, rule.rule_type);
    });
    el.quickChips.appendChild(btn);
  }
}

async function sendChatMessage(message, explicitRuleType = undefined) {
  appendUserMessage(message);
  const submitBtn = el.chatForm.querySelector('button[type="submit"]');
  if (submitBtn) {
    submitBtn.disabled = true;
  }
  const thinkingEl = document.createElement("div");
  thinkingEl.className = "msg msg-bot meta";
  thinkingEl.textContent = "Interpretando mensaje…";
  el.chatLog.appendChild(thinkingEl);
  el.chatLog.scrollTop = el.chatLog.scrollHeight;

  try {
    const payload = {
      doc_type: state.docType,
      document_id: state.noteId,
      message,
    };
    if (explicitRuleType) {
      payload.rule_type = explicitRuleType;
    }
    const resp = await apiJson("/v2/chat", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    thinkingEl.remove();
    appendBotMessage(resp.reply, resp);
  } catch (err) {
    thinkingEl.remove();
    appendBotMessage(`Error al enviar al chat: ${err.message}`);
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
    }
  }
}

async function refreshAll() {
  await Promise.all([refreshDraft(), refreshSkillAndLessons()]);
}

function populateNotesForDocType() {
  const info = getSelectedDocTypeInfo();
  el.noteIdSelect.replaceChildren();
  const ids = info ? info.note_ids : [];
  for (const id of ids) {
    const opt = document.createElement("option");
    opt.value = id;
    opt.textContent = id;
    el.noteIdSelect.appendChild(opt);
  }
  state.noteId = ids[0] || "";
  state.oneOffRuleTypes = [];
  renderQuickChips();
}

async function init() {
  const [resp, health] = await Promise.all([
    apiJson("/v2/doc-types"),
    apiJson("/health"),
  ]);
  state.docTypes = resp.doc_types;

  const chatMetaEl = document.querySelector(".chat-pane .pane-header .meta");
  if (chatMetaEl && health.model) {
    const modeDesc = health.model.primary
      ? `Modelo: ${health.model.primary} (respaldo: ${health.model.fallback || "keywords"})`
      : health.model.fallback
        ? `Modelo local: ${health.model.fallback} (respaldo: keywords)`
        : "Modo sin modelo (keywords, offline)";
    chatMetaEl.textContent = `${modeDesc} · aprobación explícita por POST`;
  }

  el.docTypeSelect.replaceChildren();
  for (const item of state.docTypes) {
    const opt = document.createElement("option");
    opt.value = item.doc_type;
    opt.textContent = `${item.doc_type} — ${item.label}`;
    el.docTypeSelect.appendChild(opt);
  }

  if (state.docTypes.some((d) => d.doc_type === "rnc_calidad")) {
    state.docType = "rnc_calidad";
  } else if (state.docTypes.length > 0) {
    state.docType = state.docTypes[0].doc_type;
  }
  el.docTypeSelect.value = state.docType;
  populateNotesForDocType();

  appendBotMessage(
    "Hola. Revisa el documento a la izquierda y dime qué corregir (o usa los botones rápidos de abajo). Ninguna regla entra hasta que la apruebes.",
  );
  await refreshAll();
}

el.docTypeSelect.addEventListener("change", async () => {
  state.docType = el.docTypeSelect.value;
  populateNotesForDocType();
  await refreshAll();
});

el.noteIdSelect.addEventListener("change", async () => {
  state.noteId = el.noteIdSelect.value;
  state.oneOffRuleTypes = [];
  await refreshDraft();
});

el.chatForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const msg = el.chatInput.value.trim();
  if (!msg) {
    return;
  }
  el.chatInput.value = "";
  await sendChatMessage(msg);
});

el.btnSimulateBlocked.addEventListener("click", async () => {
  const forcedClosed = `${state.currentDraftText.replace(
    /Estado: Abierta[^\n]*/g,
    "",
  ).trim()}\nEstado: Cerrada.`;
  el.draftText.textContent = forcedClosed;
  const check = await apiJson("/v2/check", {
    method: "POST",
    body: JSON.stringify({ doc_type: state.docType, text: forcedClosed }),
  });
  renderCheckReport(check);
});

el.btnSimulateValid.addEventListener("click", async () => {
  const validClosed = [
    state.currentDraftText.replace(/Estado: Abierta[^\n]*/g, "").trim(),
    "Validación de eficacia: 0 PPM del cliente en 30 días y gráfica de control del autoclave estable (FICTICIO)",
    "Fecha de validación: 2027-01-12",
    "Estado: Cerrada.",
  ].join("\n");
  el.draftText.textContent = validClosed;
  const check = await apiJson("/v2/check", {
    method: "POST",
    body: JSON.stringify({ doc_type: state.docType, text: validClosed }),
  });
  renderCheckReport(check);
});

el.btnReloadDraft.addEventListener("click", async () => {
  await refreshDraft();
});

init().catch((err) => {
  appendBotMessage(`Error inicializando interfaz: ${err.message}`);
});
