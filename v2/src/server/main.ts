import { readFileSync } from "node:fs";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import { createServer as createHttpServer } from "node:http";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import type { LessonState, LessonV3 } from "../engine/lesson.ts";
import { LessonError } from "../engine/lesson.ts";
import { LessonStore, StoreError, defaultDbPath } from "./store.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OPENAPI_PATH = resolve(__dirname, "../../contract/openapi.json");
const MAX_BODY_BYTES = 1024 * 1024;

export interface ServerOptions {
  dbPath?: string;
  port?: number;
  host?: string;
}

export interface RunningServer {
  server: Server;
  store: LessonStore;
  port: number;
  host: string;
  url: string;
  close: () => Promise<void>;
}

function setCorsHeaders(res: ServerResponse): void {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  setCorsHeaders(res);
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
): void {
  setCorsHeaders(res);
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

export function createAppServer(store: LessonStore): Server {
  const openapiText = readFileSync(OPENAPI_PATH, "utf8");

  return createHttpServer(async (req, res) => {
    try {
      const method = (req.method ?? "GET").toUpperCase();
      if (method === "OPTIONS") {
        setCorsHeaders(res);
        res.writeHead(204);
        res.end();
        return;
      }

      const url = new URL(req.url ?? "/", "http://127.0.0.1");
      const pathname = url.pathname;

      if (pathname === "/health") {
        if (method !== "GET") {
          sendJson(res, 405, { error: "METHOD_NOT_ALLOWED", message: "Usa GET /health" });
          return;
        }
        sendJson(res, 200, { status: "ok", version: "2.0.0" });
        return;
      }

      if (pathname === "/openapi.json") {
        if (method !== "GET") {
          sendJson(res, 405, { error: "METHOD_NOT_ALLOWED", message: "Usa GET /openapi.json" });
          return;
        }
        sendText(res, 200, "application/json; charset=utf-8", openapiText);
        return;
      }

      if (pathname === "/v2/feedback") {
        if (method !== "POST") {
          sendJson(res, 405, { error: "METHOD_NOT_ALLOWED", message: "Usa POST /v2/feedback" });
          return;
        }
        const body = await readJsonBody(req);
        const created = store.insertProposed(body as never);
        sendJson(res, 201, created);
        return;
      }

      if (pathname === "/v2/lessons") {
        if (method !== "GET") {
          sendJson(res, 405, { error: "METHOD_NOT_ALLOWED", message: "Usa GET /v2/lessons" });
          return;
        }
        const docType = url.searchParams.get("doc_type") ?? undefined;
        const state = url.searchParams.get("state") ?? undefined;
        const lessons = store.listLatestLessons({ doc_type: docType, state });
        sendJson(res, 200, { lessons });
        return;
      }

      if (pathname === "/v2/audit") {
        if (method !== "GET") {
          sendJson(res, 405, { error: "METHOD_NOT_ALLOWED", message: "Usa GET /v2/audit" });
          return;
        }
        const format = (url.searchParams.get("format") ?? "json").toLowerCase();
        const events = store.listAllEvents();
        if (format === "csv") {
          sendText(res, 200, "text/csv; charset=utf-8", eventsToCsv(events));
          return;
        }
        if (format === "json") {
          sendJson(res, 200, { events });
          return;
        }
        sendJson(res, 400, {
          error: "INVALID_FORMAT",
          message: "format debe ser 'csv' o 'json'",
        });
        return;
      }

      const historyMatch = pathname.match(/^\/v2\/lessons\/([^/]+)\/history$/);
      if (historyMatch) {
        if (method !== "GET") {
          sendJson(res, 405, {
            error: "METHOD_NOT_ALLOWED",
            message: "Usa GET /v2/lessons/{id}/history",
          });
          return;
        }
        const lessonId = decodeURIComponent(historyMatch[1]);
        const history = store.getLessonHistory(lessonId);
        if (history.length === 0) {
          sendJson(res, 404, {
            error: "NOT_FOUND",
            message: `Lección no encontrada: ${lessonId}`,
          });
          return;
        }
        sendJson(res, 200, { lesson_id: lessonId, history });
        return;
      }

      const actionMatch = pathname.match(
        /^\/v2\/lessons\/([^/]+)\/(approve|reject|retire)$/,
      );
      if (actionMatch) {
        if (method !== "POST") {
          sendJson(res, 405, {
            error: "METHOD_NOT_ALLOWED",
            message: "Las transiciones de estado solo se permiten por POST",
          });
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
        const updated = store.appendTransition(lessonId, targetMap[action], {
          reviewed_by: body.reviewed_by as string,
          approved_by: body.approved_by as string | undefined,
          reviewed_at: body.reviewed_at as string | undefined,
          reason: body.reason as string,
        });
        sendJson(res, 200, updated);
        return;
      }

      sendJson(res, 404, {
        error: "NOT_FOUND",
        message: `Ruta no encontrada: ${pathname}`,
      });
    } catch (err) {
      if (err instanceof StoreError) {
        sendJson(res, err.status, { error: err.code, message: err.message });
        return;
      }
      if (err instanceof LessonError) {
        const status = err.code === "INVALID_TRANSITION" ? 409 : 400;
        sendJson(res, status, { error: err.code, message: err.message });
        return;
      }
      sendJson(res, 500, {
        error: "INTERNAL_ERROR",
        message: (err as Error).message,
      });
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
  const server = createAppServer(store);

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

  return {
    server,
    store,
    port: actualPort,
    host: "127.0.0.1",
    url: `http://127.0.0.1:${actualPort}`,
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
    }
  }
  return opts;
}

const isEntrypoint =
  process.argv[1] !== undefined &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  const opts = parseCliArgs(process.argv.slice(2));
  const running = await startServer(opts);
  console.log(`Scribe v2 escuchando en ${running.url} (db: ${running.store.dbPath})`);

  const shutdown = async () => {
    await running.close();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}
