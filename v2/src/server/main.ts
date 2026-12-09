import { existsSync, readdirSync, readFileSync } from "node:fs";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import { createServer as createHttpServer } from "node:http";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { checkTextAgainstRulepack } from "../engine/checker.ts";
import type { LessonState, LessonV3 } from "../engine/lesson.ts";
import { LessonError, nowUtc } from "../engine/lesson.ts";
import type { RulepackV1 } from "../engine/rulepack.ts";
import { loadRulepacksFromDir } from "../engine/rulepack.ts";
import { generateSkillMarkdown } from "../engine/skills.ts";
import type { NoteV2 } from "../engine/writer.ts";
import { NoteError, validateNoteV2, writeDeterministicDraft } from "../engine/writer.ts";
import { buildChatInterpretation, interpretChatNoModel } from "./chat.ts";
import type { ModelConfig } from "./model.ts";
import {
  interpretWithModel,
  loadModelConfigFromEnv,
  summarizeModelConfig,
} from "./model.ts";
import { LessonStore, StoreError, defaultDbPath } from "./store.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const V2_ROOT = resolve(__dirname, "../..");
const OPENAPI_PATH = resolve(V2_ROOT, "contract/openapi.json");
const RULEPACKS_DIR = resolve(V2_ROOT, "rulepacks");
const FIXTURES_DIR = resolve(V2_ROOT, "fixtures");
const WEB_DIR = resolve(V2_ROOT, "src/web");
const MAX_BODY_BYTES = 1024 * 1024;

const WEB_ASSETS: Record<string, { file: string; contentType: string }> = {
  "/": { file: "index.html", contentType: "text/html; charset=utf-8" },
  "/index.html": { file: "index.html", contentType: "text/html; charset=utf-8" },
  "/styles.css": { file: "styles.css", contentType: "text/css; charset=utf-8" },
  "/app.js": { file: "app.js", contentType: "application/javascript; charset=utf-8" },
};

export interface ServerOptions {
  dbPath?: string;
  port?: number;
  host?: string;
  allowedOrigins?: string[];
  rulepacksDir?: string;
  fixturesDir?: string;
  modelConfig?: ModelConfig;
}

export interface RunningServer {
  server: Server;
  store: LessonStore;
  port: number;
  host: string;
  url: string;
  allowedOrigins: string[];
  close: () => Promise<void>;
}

function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/+$/, "");
}

function isJsonContentType(headerValue: string | string[] | undefined): boolean {
  if (typeof headerValue !== "string") {
    return false;
  }
  const mediaType = headerValue.split(";")[0]?.trim().toLowerCase();
  return mediaType === "application/json";
}

function setCorsHeaders(res: ServerResponse, matchedOrigin: string | null): void {
  res.setHeader("Vary", "Origin");
  if (matchedOrigin !== null) {
    res.setHeader("Access-Control-Allow-Origin", matchedOrigin);
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  }
}

function sendJson(
  res: ServerResponse,
  status: number,
  body: unknown,
  matchedOrigin: string | null = null,
): void {
  setCorsHeaders(res, matchedOrigin);
  const payload = `${JSON.stringify(body, null, 2)}\n`;
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload),
  });
  res.end(payload);
}

function sendText(
  res: ServerResponse,
  status: number,
  contentType: string,
  text: string,
  matchedOrigin: string | null = null,
): void {
  setCorsHeaders(res, matchedOrigin);
  res.writeHead(status, {
    "Content-Type": contentType,
    "Content-Length": Buffer.byteLength(text),
  });
  res.end(text);
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let total = 0;

  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > MAX_BODY_BYTES) {
      throw new StoreError(400, "BODY_TOO_LARGE", "El cuerpo JSON excede 1 MB");
    }
    chunks.push(buf);
  }

  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) {
    return {};
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new StoreError(400, "INVALID_JSON", "Cuerpo JSON malformado");
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new StoreError(400, "INVALID_JSON", "El cuerpo debe ser un objeto JSON");
  }
  return parsed as Record<string, unknown>;
}

function csvCell(value: unknown): string {
  const str = value === null || value === undefined ? "" : String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function eventsToCsv(events: readonly LessonV3[]): string {
  const header = [
    "lesson_id",
    "version",
    "doc_type",
    "rule_type",
    "rule_ref",
    "state",
    "reviewed_by",
    "approved_by",
    "reviewed_at",
    "reason",
    "source_document_id",
    "source_chat_message_id",
    "created_at",
  ];
  const lines = [header.join(",")];
  for (const ev of events) {
    lines.push(
      [
        ev.lesson_id,
        ev.version,
        ev.doc_type,
        ev.rule_type,
        ev.rule_ref,
        ev.state,
        ev.reviewed_by,
        ev.approved_by,
        ev.reviewed_at,
        ev.reason,
        ev.source.document_id,
        ev.source.chat_message_id,
        ev.created_at,
      ]
        .map(csvCell)
        .join(","),
    );
  }
  return `${lines.join("\n")}\n`;
}

function loadFixturesCatalog(fixturesDir: string): Map<string, Map<string, NoteV2>> {
  const catalog = new Map<string, Map<string, NoteV2>>();
  if (!existsSync(fixturesDir)) {
    return catalog;
  }
  for (const docDir of readdirSync(fixturesDir).sort()) {
    const fullDocDir = join(fixturesDir, docDir);
    let files: string[];
    try {
      files = readdirSync(fullDocDir)
        .filter((f) => f.endsWith(".json"))
        .sort();
    } catch {
      continue;
    }
    const notesById = new Map<string, NoteV2>();
    for (const file of files) {
      const parsed = JSON.parse(readFileSync(join(fullDocDir, file), "utf8"));
      const note = validateNoteV2(parsed);
      notesById.set(note.note_id, note);
    }
    if (notesById.size > 0) {
      catalog.set(docDir, notesById);
    }
  }
  return catalog;
}

export function createAppServer(
  store: LessonStore,
  getAllowedOrigins: () => ReadonlySet<string>,
  options: {
    rulepacksDir?: string;
    fixturesDir?: string;
    modelConfig?: ModelConfig;
  } = {},
): Server {
  const openapiText = readFileSync(OPENAPI_PATH, "utf8");
  const rulepacks: Map<string, RulepackV1> = loadRulepacksFromDir(
    options.rulepacksDir ?? RULEPACKS_DIR,
  );
  const fixturesCatalog = loadFixturesCatalog(options.fixturesDir ?? FIXTURES_DIR);
  const modelConfig = options.modelConfig ?? loadModelConfigFromEnv(process.env);
  let draftCounter = 0;

  return createHttpServer(async (req, res) => {
    let matchedOrigin: string | null = null;
    try {
      const originHeader = req.headers.origin;
      if (originHeader !== undefined) {
        const normalized = normalizeOrigin(
          Array.isArray(originHeader) ? originHeader[0] : originHeader,
        );
        if (!getAllowedOrigins().has(normalized)) {
          sendJson(
            res,
            403,
            {
              error: "ORIGIN_NOT_ALLOWED",
              message: `Origen no permitido: ${normalized}`,
            },
            null,
          );
          return;
        }
        matchedOrigin = normalized;
      }

      const method = (req.method ?? "GET").toUpperCase();
      if (method === "OPTIONS") {
        setCorsHeaders(res, matchedOrigin);
        res.writeHead(204);
        res.end();
        return;
      }

      if (method === "POST" && !isJsonContentType(req.headers["content-type"])) {
        sendJson(
          res,
          415,
          {
            error: "UNSUPPORTED_MEDIA_TYPE",
            message: "Todo POST requiere Content-Type: application/json",
          },
          matchedOrigin,
        );
        return;
      }

      const url = new URL(req.url ?? "/", "http://127.0.0.1");
      const pathname = url.pathname;

      const webAsset = WEB_ASSETS[pathname];
      if (webAsset) {
        if (method !== "GET") {
          sendJson(
            res,
            405,
            { error: "METHOD_NOT_ALLOWED", message: `Usa GET ${pathname}` },
            matchedOrigin,
          );
          return;
        }
        const assetPath = join(WEB_DIR, webAsset.file);
        if (!existsSync(assetPath)) {
          sendJson(
            res,
            404,
            { error: "NOT_FOUND", message: `Recurso web no encontrado: ${pathname}` },
            matchedOrigin,
          );
          return;
        }
        sendText(
          res,
          200,
          webAsset.contentType,
          readFileSync(assetPath, "utf8"),
          matchedOrigin,
        );
        return;
      }

      if (pathname === "/health") {
        if (method !== "GET") {
          sendJson(
            res,
            405,
            { error: "METHOD_NOT_ALLOWED", message: "Usa GET /health" },
            matchedOrigin,
          );
          return;
        }
        sendJson(
          res,
          200,
          {
            status: "ok",
            version: "2.0.0",
            model: summarizeModelConfig(modelConfig),
          },
          matchedOrigin,
        );
        return;
      }

      if (pathname === "/openapi.json") {
        if (method !== "GET") {
          sendJson(
            res,
            405,
            { error: "METHOD_NOT_ALLOWED", message: "Usa GET /openapi.json" },
            matchedOrigin,
          );
          return;
        }
        sendText(
          res,
          200,
          "application/json; charset=utf-8",
          openapiText,
          matchedOrigin,
        );
        return;
      }

      if (pathname === "/v2/doc-types") {
        if (method !== "GET") {
          sendJson(
            res,
            405,
            { error: "METHOD_NOT_ALLOWED", message: "Usa GET /v2/doc-types" },
            matchedOrigin,
          );
          return;
        }
        const docTypes = Array.from(rulepacks.values()).map((pack) => {
          const fixtureIds = Array.from(
            fixturesCatalog.get(pack.doc_type)?.keys() ?? [],
          );
          const storedNoteIds = store
            .listNotes(pack.doc_type)
            .map((n) => n.note_id);
          const noteIds = Array.from(new Set([...fixtureIds, ...storedNoteIds]));
          return {
            doc_type: pack.doc_type,
            label: pack.label,
            status: pack.status,
            rule_count: pack.rules.length,
            has_closure_gate: Boolean(pack.closure_gate),
            rules: pack.rules.map((r) => ({
              rule_type: r.rule_type,
              rule_ref: r.rule_ref,
              description: r.description,
            })),
            note_ids: noteIds,
          };
        });
        sendJson(res, 200, { doc_types: docTypes }, matchedOrigin);
        return;
      }

      if (pathname === "/v2/notes") {
        if (method !== "POST") {
          sendJson(
            res,
            405,
            { error: "METHOD_NOT_ALLOWED", message: "Usa POST /v2/notes" },
            matchedOrigin,
          );
          return;
        }
        const body = await readJsonBody(req);
        const saved = store.saveNote(body);
        if (!rulepacks.has(saved.doc_type)) {
          throw new StoreError(
            404,
            "UNKNOWN_DOC_TYPE",
            `No existe rulepack para doc_type: ${saved.doc_type}`,
          );
        }
        sendJson(
          res,
          201,
          { note_id: saved.note_id, doc_type: saved.doc_type, saved: true },
          matchedOrigin,
        );
        return;
      }

      if (pathname === "/v2/drafts") {
        if (method !== "POST") {
          sendJson(
            res,
            405,
            { error: "METHOD_NOT_ALLOWED", message: "Usa POST /v2/drafts" },
            matchedOrigin,
          );
          return;
        }
        const body = await readJsonBody(req);
        let note: NoteV2 | null = null;

        if (body.note !== undefined) {
          try {
            note = validateNoteV2(body.note);
          } catch (err) {
            if (err instanceof NoteError) {
              throw new StoreError(400, "INVALID_NOTE", err.message);
            }
            throw err;
          }
        } else {
          const docType = body.doc_type;
          const noteId = body.note_id;
          if (typeof docType !== "string" || typeof noteId !== "string") {
            throw new StoreError(
              400,
              "INVALID_DRAFT_REQUEST",
              "Envía { doc_type, note_id } o un objeto { note }",
            );
          }
          note =
            store.getNote(docType, noteId) ??
            fixturesCatalog.get(docType)?.get(noteId) ??
            null;
          if (!note) {
            throw new StoreError(
              404,
              "NOTE_NOT_FOUND",
              `Nota no encontrada: ${docType}/${noteId}`,
            );
          }
        }

        const pack = rulepacks.get(note.doc_type);
        if (!pack) {
          throw new StoreError(
            404,
            "UNKNOWN_DOC_TYPE",
            `No existe rulepack para doc_type: ${note.doc_type}`,
          );
        }

        const oneOffRaw = body.one_off_rule_types;
        let oneOffRuleTypes: string[] = [];
        if (oneOffRaw !== undefined) {
          if (
            !Array.isArray(oneOffRaw) ||
            !oneOffRaw.every((v) => typeof v === "string")
          ) {
            throw new StoreError(
              400,
              "INVALID_ONE_OFF_RULES",
              "one_off_rule_types debe ser una lista de strings",
            );
          }
          oneOffRuleTypes = oneOffRaw;
        }

        draftCounter += 1;
        const events = store.listAllEvents();
        const draft = writeDeterministicDraft(note, events, {
          draftSeq: draftCounter,
          rulepack: pack,
          oneOffRuleTypes,
        });
        const check = checkTextAgainstRulepack(draft.text, pack);
        sendJson(
          res,
          200,
          {
            ...draft,
            one_off_rule_types: oneOffRuleTypes,
            check,
          },
          matchedOrigin,
        );
        return;
      }

      if (pathname === "/v2/check") {
        if (method !== "POST") {
          sendJson(
            res,
            405,
            { error: "METHOD_NOT_ALLOWED", message: "Usa POST /v2/check" },
            matchedOrigin,
          );
          return;
        }
        const body = await readJsonBody(req);
        if (typeof body.doc_type !== "string" || typeof body.text !== "string") {
          throw new StoreError(
            400,
            "INVALID_CHECK_REQUEST",
            "POST /v2/check requiere doc_type y text",
          );
        }
        const pack = rulepacks.get(body.doc_type);
        if (!pack) {
          throw new StoreError(
            404,
            "UNKNOWN_DOC_TYPE",
            `No existe rulepack para doc_type: ${body.doc_type}`,
          );
        }
        const report = checkTextAgainstRulepack(body.text, pack);
        sendJson(res, 200, report, matchedOrigin);
        return;
      }

      if (pathname === "/v2/chat") {
        if (method !== "POST") {
          sendJson(
            res,
            405,
            { error: "METHOD_NOT_ALLOWED", message: "Usa POST /v2/chat" },
            matchedOrigin,
          );
          return;
        }
        const body = await readJsonBody(req);
        if (
          typeof body.doc_type !== "string" ||
          typeof body.document_id !== "string" ||
          typeof body.message !== "string"
        ) {
          throw new StoreError(
            400,
            "INVALID_CHAT_REQUEST",
            "POST /v2/chat requiere doc_type, document_id y message",
          );
        }
        const pack = rulepacks.get(body.doc_type);
        if (!pack) {
          throw new StoreError(
            404,
            "UNKNOWN_DOC_TYPE",
            `No existe rulepack para doc_type: ${body.doc_type}`,
          );
        }

        const explicitRuleType =
          typeof body.rule_type === "string" ? body.rule_type : undefined;

        let interpreted;
        if (explicitRuleType) {
          interpreted = interpretChatNoModel(pack, {
            document_id: body.document_id,
            message: body.message,
            rule_type: explicitRuleType,
          });
        } else {
          const modelResult = await interpretWithModel({
            message: body.message,
            rulepack: pack,
            config: modelConfig,
          });
          const matchedRule =
            modelResult.rule_ref !== null
              ? (pack.rules.find((r) => r.rule_ref === modelResult.rule_ref) ?? null)
              : null;
          interpreted = buildChatInterpretation(pack, {
            document_id: body.document_id,
            message: body.message,
            matched_rule: matchedRule,
            interpreted_by: modelResult.interpreted_by,
          });
        }

        if (!interpreted.matched_rule || !interpreted.proposed_input) {
          sendJson(
            res,
            200,
            {
              mode: interpreted.mode,
              interpreted_by: interpreted.interpreted_by,
              matched_rule_type: null,
              matched_rule_ref: null,
              reply: interpreted.reply,
              proposed_lesson: null,
              actions: [],
              suggestions: interpreted.suggestions,
            },
            matchedOrigin,
          );
          return;
        }

        const proposedLesson = store.insertProposed(interpreted.proposed_input);
        sendJson(
          res,
          200,
          {
            mode: interpreted.mode,
            interpreted_by: interpreted.interpreted_by,
            matched_rule_type: interpreted.matched_rule.rule_type,
            matched_rule_ref: interpreted.matched_rule.rule_ref,
            reply: interpreted.reply,
            proposed_lesson: proposedLesson,
            actions: ["approve", "only_this_document", "reject"],
          },
          matchedOrigin,
        );
        return;
      }

      if (pathname === "/v2/feedback") {
        if (method !== "POST") {
          sendJson(
            res,
            405,
            { error: "METHOD_NOT_ALLOWED", message: "Usa POST /v2/feedback" },
            matchedOrigin,
          );
          return;
        }
        const body = await readJsonBody(req);
        const created = store.insertProposed({
          lesson_id: body.lesson_id as string,
          doc_type: body.doc_type as string,
          rule_type: body.rule_type as string,
          rule_ref: body.rule_ref as string,
          trigger: body.trigger as string,
          rule: body.rule as string,
          source: body.source as {
            doc_type: string;
            document_id: string;
            chat_message_id: string;
          },
          created_at: nowUtc(),
        });
        sendJson(res, 201, created, matchedOrigin);
        return;
      }

      if (pathname === "/v2/lessons") {
        if (method !== "GET") {
          sendJson(
            res,
            405,
            { error: "METHOD_NOT_ALLOWED", message: "Usa GET /v2/lessons" },
            matchedOrigin,
          );
          return;
        }
        const docType = url.searchParams.get("doc_type") ?? undefined;
        const state = url.searchParams.get("state") ?? undefined;
        const lessons = store.listLatestLessons({ doc_type: docType, state });
        sendJson(res, 200, { lessons }, matchedOrigin);
        return;
      }

      if (pathname === "/v2/skills") {
        if (method !== "GET") {
          sendJson(
            res,
            405,
            { error: "METHOD_NOT_ALLOWED", message: "Usa GET /v2/skills" },
            matchedOrigin,
          );
          return;
        }
        const events = store.listAllEvents();
        const skills = Array.from(rulepacks.values()).map((pack) => {
          const generated = generateSkillMarkdown(pack.doc_type, events, pack);
          return {
            doc_type: generated.doc_type,
            label: pack.label,
            version: generated.version,
            active_lesson_count: generated.lesson_ids.length,
            lesson_ids: generated.lesson_ids,
          };
        });
        sendJson(res, 200, { skills }, matchedOrigin);
        return;
      }

      const skillMatch = pathname.match(/^\/v2\/skills\/([^/]+)$/);
      if (skillMatch) {
        if (method !== "GET") {
          sendJson(
            res,
            405,
            {
              error: "METHOD_NOT_ALLOWED",
              message: "Usa GET /v2/skills/{doc_type}",
            },
            matchedOrigin,
          );
          return;
        }
        const docType = decodeURIComponent(skillMatch[1]);
        const pack = rulepacks.get(docType);
        if (!pack) {
          sendJson(
            res,
            404,
            {
              error: "UNKNOWN_DOC_TYPE",
              message: `No existe rulepack para doc_type: ${docType}`,
            },
            matchedOrigin,
          );
          return;
        }
        const generated = generateSkillMarkdown(docType, store.listAllEvents(), pack);
        sendJson(res, 200, generated, matchedOrigin);
        return;
      }

      if (pathname === "/v2/audit") {
        if (method !== "GET") {
          sendJson(
            res,
            405,
            { error: "METHOD_NOT_ALLOWED", message: "Usa GET /v2/audit" },
            matchedOrigin,
          );
          return;
        }
        const format = (url.searchParams.get("format") ?? "json").toLowerCase();
        const events = store.listAllEvents();
        if (format === "csv") {
          sendText(
            res,
            200,
            "text/csv; charset=utf-8",
            eventsToCsv(events),
            matchedOrigin,
          );
          return;
        }
        if (format === "json") {
          sendJson(res, 200, { events }, matchedOrigin);
          return;
        }
        sendJson(
          res,
          400,
          {
            error: "INVALID_FORMAT",
            message: "format debe ser 'csv' o 'json'",
          },
          matchedOrigin,
        );
        return;
      }

      const historyMatch = pathname.match(/^\/v2\/lessons\/([^/]+)\/history$/);
      if (historyMatch) {
        if (method !== "GET") {
          sendJson(
            res,
            405,
            {
              error: "METHOD_NOT_ALLOWED",
              message: "Usa GET /v2/lessons/{id}/history",
            },
            matchedOrigin,
          );
          return;
        }
        const lessonId = decodeURIComponent(historyMatch[1]);
        const history = store.getLessonHistory(lessonId);
        if (history.length === 0) {
          sendJson(
            res,
            404,
            {
              error: "NOT_FOUND",
              message: `Lección no encontrada: ${lessonId}`,
            },
            matchedOrigin,
          );
          return;
        }
        sendJson(res, 200, { lesson_id: lessonId, history }, matchedOrigin);
        return;
      }

      const actionMatch = pathname.match(
        /^\/v2\/lessons\/([^/]+)\/(approve|reject|retire)$/,
      );
      if (actionMatch) {
        if (method !== "POST") {
          sendJson(
            res,
            405,
            {
              error: "METHOD_NOT_ALLOWED",
              message: "Las transiciones de estado solo se permiten por POST",
            },
            matchedOrigin,
          );
          return;
        }
        const lessonId = decodeURIComponent(actionMatch[1]);
        const action = actionMatch[2];
        const targetMap: Record<string, Exclude<LessonState, "proposed">> = {
          approve: "approved",
          reject: "rejected",
          retire: "retired",
        };
        const body = await readJsonBody(req);
        // Server always stamps reviewed_at in UTC; client-supplied reviewed_at is ignored.
        const updated = store.appendTransition(lessonId, targetMap[action], {
          reviewed_by: body.reviewed_by as string,
          approved_by: body.approved_by as string | undefined,
          reviewed_at: nowUtc(),
          reason: body.reason as string,
        });
        sendJson(res, 200, updated, matchedOrigin);
        return;
      }

      sendJson(
        res,
        404,
        {
          error: "NOT_FOUND",
          message: `Ruta no encontrada: ${pathname}`,
        },
        matchedOrigin,
      );
    } catch (err) {
      if (err instanceof StoreError) {
        sendJson(
          res,
          err.status,
          { error: err.code, message: err.message },
          matchedOrigin,
        );
        return;
      }
      if (err instanceof LessonError) {
        const status = err.code === "INVALID_TRANSITION" ? 409 : 400;
        sendJson(
          res,
          status,
          { error: err.code, message: err.message },
          matchedOrigin,
        );
        return;
      }
      sendJson(
        res,
        500,
        {
          error: "INTERNAL_ERROR",
          message: (err as Error).message,
        },
        matchedOrigin,
      );
    }
  });
}

export async function startServer(options: ServerOptions = {}): Promise<RunningServer> {
  const host = options.host ?? "127.0.0.1";
  if (host !== "127.0.0.1" && host !== "localhost") {
    throw new StoreError(
      400,
      "HOST_NOT_ALLOWED",
      "El servidor local solo escucha en 127.0.0.1 (exponer a red requiere autorización T2)",
    );
  }
  const requestedPort = options.port ?? 8787;
  const store = new LessonStore(options.dbPath ?? defaultDbPath());

  const allowedOriginSet = new Set<string>();
  const server = createAppServer(store, () => allowedOriginSet, {
    rulepacksDir: options.rulepacksDir,
    fixturesDir: options.fixturesDir,
    modelConfig: options.modelConfig,
  });

  await new Promise<void>((resolveReady, rejectReady) => {
    server.once("error", rejectReady);
    server.listen(requestedPort, "127.0.0.1", () => {
      server.removeListener("error", rejectReady);
      resolveReady();
    });
  });

  const address = server.address();
  const actualPort =
    typeof address === "object" && address !== null ? address.port : requestedPort;

  const baseOrigins =
    options.allowedOrigins && options.allowedOrigins.length > 0
      ? options.allowedOrigins
      : [`http://127.0.0.1:${actualPort}`, `http://localhost:${actualPort}`];

  for (const origin of baseOrigins) {
    const cleaned = normalizeOrigin(origin);
    if (cleaned === "*") {
      await new Promise<void>((r) => server.close(() => r()));
      store.close();
      throw new StoreError(
        400,
        "WILDCARD_ORIGIN_FORBIDDEN",
        "No se permite '*' en --allow-origin por protección CSRF",
      );
    }
    if (cleaned.length > 0) {
      allowedOriginSet.add(cleaned);
    }
  }

  return {
    server,
    store,
    port: actualPort,
    host: "127.0.0.1",
    url: `http://127.0.0.1:${actualPort}`,
    allowedOrigins: Array.from(allowedOriginSet),
    close: async () => {
      await new Promise<void>((resolveClose, rejectClose) => {
        server.close((err) => {
          if (err) {
            rejectClose(err);
          } else {
            resolveClose();
          }
        });
      });
      store.close();
    },
  };
}

function parseCliArgs(argv: readonly string[]): ServerOptions {
  const opts: ServerOptions = {};
  const origins: string[] = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--db" && argv[i + 1]) {
      opts.dbPath = argv[i + 1];
      i += 1;
    } else if (arg === "--port" && argv[i + 1]) {
      const parsed = Number.parseInt(argv[i + 1], 10);
      if (Number.isNaN(parsed) || parsed < 0 || parsed > 65535) {
        throw new Error(`Puerto inválido: ${argv[i + 1]}`);
      }
      opts.port = parsed;
      i += 1;
    } else if (arg === "--host" && argv[i + 1]) {
      opts.host = argv[i + 1];
      i += 1;
    } else if (arg === "--allow-origin" && argv[i + 1]) {
      for (const part of argv[i + 1].split(",")) {
        const trimmed = part.trim();
        if (trimmed) {
          origins.push(trimmed);
        }
      }
      i += 1;
    }
  }
  if (origins.length > 0) {
    opts.allowedOrigins = origins;
  }
  return opts;
}

const isEntrypoint =
  process.argv[1] !== undefined &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  const opts = parseCliArgs(process.argv.slice(2));
  const running = await startServer(opts);
  console.log(
    `Scribe v2 escuchando en ${running.url} (db: ${running.store.dbPath}, origins: ${running.allowedOrigins.join(", ")})`,
  );

  const shutdown = async () => {
    await running.close();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}
