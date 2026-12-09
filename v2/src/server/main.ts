import { readFileSync } from "node:fs";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import { createServer as createHttpServer } from "node:http";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import type { LessonState, LessonV3 } from "../engine/lesson.ts";
import { LessonError, nowUtc } from "../engine/lesson.ts";
import { LessonStore, StoreError, defaultDbPath } from "./store.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OPENAPI_PATH = resolve(__dirname, "../../contract/openapi.json");
const MAX_BODY_BYTES = 1024 * 1024;

export interface ServerOptions {
  dbPath?: string;
  port?: number;
  host?: string;
  allowedOrigins?: string[];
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

export function createAppServer(
  store: LessonStore,
  getAllowedOrigins: () => ReadonlySet<string>,
): Server {
  const openapiText = readFileSync(OPENAPI_PATH, "utf8");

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
        sendJson(res, 200, { status: "ok", version: "2.0.0" }, matchedOrigin);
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
  const server = createAppServer(store, () => allowedOriginSet);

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
