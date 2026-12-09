import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import { createServer as createHttpServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { loadRulepackFromFile } from "../../src/engine/rulepack.ts";
import { matchRuleByKeywords } from "../../src/server/chat.ts";
import { startServer } from "../../src/server/main.ts";
import { loadModelConfigFromEnv } from "../../src/server/model.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const V2_ROOT = resolve(__dirname, "../..");

interface FakeModelServer {
  url: string;
  requests: Array<{
    auth: string | undefined;
    body: {
      model: string;
      temperature: number;
      messages: Array<{ role: string; content: string }>;
    };
  }>;
  close: () => Promise<void>;
}

async function startFakeOpenAiServer(
  handler: (
    reqBody: {
      model: string;
      temperature: number;
      messages: Array<{ role: string; content: string }>;
    },
    res: ServerResponse,
  ) => Promise<void> | void,
): Promise<FakeModelServer> {
  const requests: FakeModelServer["requests"] = [];
  const server: Server = createHttpServer(
    async (req: IncomingMessage, res: ServerResponse) => {
      if (req.method !== "POST" || req.url !== "/v1/chat/completions") {
        res.writeHead(404);
        res.end();
        return;
      }
      const chunks: Buffer[] = [];
      for await (const chunk of req) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      requests.push({ auth: req.headers.authorization, body: parsed });
      await handler(parsed, res);
    },
  );

  await new Promise<void>((resolveReady) => {
    server.listen(0, "127.0.0.1", () => resolveReady());
  });
  const addr = server.address();
  const port = typeof addr === "object" && addr !== null ? addr.port : 0;

  return {
    url: `http://127.0.0.1:${port}/v1`,
    requests,
    close: () =>
      new Promise<void>((resolveClose, rejectClose) => {
        server.close((err) => (err ? rejectClose(err) : resolveClose()));
      }),
  };
}

describe("D8 model adapter with local fake OpenAI-compatible servers (zero network)", () => {
  let tempDir = "";

  before(() => {
    tempDir = mkdtempSync(join(tmpdir(), "scribe-v2-d8-"));
  });

  after(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("uses primary model for a message without keywords, preserves trigger, sends only message + rules, and hides API key", async () => {
    const secretKey = "sk-fake-secret-never-expose-999";
    const fakePrimary = await startFakeOpenAiServer((_body, res) => {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          choices: [{ message: { content: '{"rule_ref": "RNC-DOC-01"}' } }],
        }),
      );
    });

    const app = await startServer({
      dbPath: join(tempDir, "primary.db"),
      port: 0,
      modelConfig: {
        primary: {
          baseUrl: fakePrimary.url,
          modelName: "fake-nim-8b",
          apiKey: secretKey,
        },
        fallback: {
          baseUrl: "http://127.0.0.1:11434/v1",
          modelName: "qwen2.5:3b-instruct",
        },
        timeoutMs: 2000,
      },
    });

    try {
      // /health exposes model names but NEVER the API key
      const healthRes = await fetch(`${app.url}/health`);
      const healthText = await healthRes.text();
      assert.ok(!healthText.includes(secretKey));
      const health = JSON.parse(healthText) as {
        model: { primary: string; fallback: string; keywords: boolean };
      };
      assert.deepEqual(health.model, {
        primary: "fake-nim-8b",
        fallback: "qwen2.5:3b-instruct",
        keywords: true,
      });

      const msgWithoutKeywords = "en la línea todavía trabajan con la hoja vieja";
      const chatRes = await fetch(`${app.url}/v2/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doc_type: "rnc_calidad",
          document_id: "RNC-2026-118",
          message: msgWithoutKeywords,
        }),
      });
      assert.equal(chatRes.status, 200);
      const chatText = await chatRes.text();
      assert.ok(!chatText.includes(secretKey));
      const chat = JSON.parse(chatText) as {
        mode: string;
        interpreted_by: string;
        matched_rule_ref: string;
        proposed_lesson: { trigger: string; rule_ref: string };
      };
      assert.equal(chat.mode, "model");
      assert.equal(chat.interpreted_by, "model:fake-nim-8b");
      assert.equal(chat.matched_rule_ref, "RNC-DOC-01");
      assert.equal(chat.proposed_lesson.trigger, msgWithoutKeywords);

      // Verify payload sent to fake model: temperature=0, Bearer auth, NO document_id or names
      assert.equal(fakePrimary.requests.length, 1);
      const req = fakePrimary.requests[0];
      assert.equal(req.auth, `Bearer ${secretKey}`);
      assert.equal(req.body.temperature, 0);
      assert.equal(req.body.messages.length, 2);
      assert.equal(req.body.messages[1].content, msgWithoutKeywords);
      assert.ok(!req.body.messages[0].content.includes("RNC-2026-118"));
      assert.ok(!req.body.messages[0].content.includes("Marisol"));
      assert.ok(req.body.messages[0].content.includes("RNC-DOC-01"));
    } finally {
      await app.close();
      await fakePrimary.close();
    }
  });

  it("falls back to keywords when primary returns an invented rule_ref", async () => {
    const fakePrimary = await startFakeOpenAiServer((_body, res) => {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          choices: [{ message: { content: '{"rule_ref": "RNC-INVENTADA-99"}' } }],
        }),
      );
    });

    const app = await startServer({
      dbPath: join(tempDir, "invented.db"),
      port: 0,
      modelConfig: {
        primary: { baseUrl: fakePrimary.url, modelName: "fake-bad-model" },
        fallback: null,
        timeoutMs: 1000,
      },
    });

    try {
      const chatRes = await fetch(`${app.url}/v2/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doc_type: "rnc_calidad",
          document_id: "RNC-2026-118",
          message: "No actualizaron el AMEF ni el plan de control.",
        }),
      });
      assert.equal(chatRes.status, 200);
      const chat = (await chatRes.json()) as {
        interpreted_by: string;
        matched_rule_ref: string;
      };
      assert.equal(chat.interpreted_by, "keywords");
      assert.equal(chat.matched_rule_ref, "RNC-AMEF-01");
    } finally {
      await app.close();
      await fakePrimary.close();
    }
  });

  it("falls back to fallback model when primary times out", async () => {
    const fakeSlowPrimary = await startFakeOpenAiServer(async (_body, res) => {
      await new Promise((r) => setTimeout(r, 250));
      if (!res.writableEnded) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            choices: [{ message: { content: '{"rule_ref": "RNC-DOC-01"}' } }],
          }),
        );
      }
    });
    const fakeFallback = await startFakeOpenAiServer((_body, res) => {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          choices: [{ message: { content: '{"rule_ref": "RNC-REAC-01"}' } }],
        }),
      );
    });

    const app = await startServer({
      dbPath: join(tempDir, "timeout.db"),
      port: 0,
      modelConfig: {
        primary: { baseUrl: fakeSlowPrimary.url, modelName: "slow-nim" },
        fallback: { baseUrl: fakeFallback.url, modelName: "qwen2.5:3b-instruct" },
        timeoutMs: 60,
      },
    });

    try {
      const chatRes = await fetch(`${app.url}/v2/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doc_type: "rnc_calidad",
          document_id: "RNC-2026-118",
          message: "no dice qué hacer si varía la temperatura",
        }),
      });
      assert.equal(chatRes.status, 200);
      const chat = (await chatRes.json()) as {
        interpreted_by: string;
        matched_rule_ref: string;
      };
      assert.equal(chat.interpreted_by, "model_fallback:qwen2.5:3b-instruct");
      assert.equal(chat.matched_rule_ref, "RNC-REAC-01");
    } finally {
      await app.close();
      await fakeSlowPrimary.close();
      await fakeFallback.close();
    }
  });

  it("falls back to fallback model when primary returns HTTP 500", async () => {
    const fakeBrokenPrimary = await startFakeOpenAiServer((_body, res) => {
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "upstream error" }));
    });
    const fakeFallback = await startFakeOpenAiServer((_body, res) => {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          choices: [{ message: { content: '{"rule_ref": "RNC-AMEF-01"}' } }],
        }),
      );
    });

    const app = await startServer({
      dbPath: join(tempDir, "http500.db"),
      port: 0,
      modelConfig: {
        primary: { baseUrl: fakeBrokenPrimary.url, modelName: "broken-nim" },
        fallback: { baseUrl: fakeFallback.url, modelName: "qwen2.5:3b-instruct" },
        timeoutMs: 1000,
      },
    });

    try {
      const chatRes = await fetch(`${app.url}/v2/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doc_type: "rnc_calidad",
          document_id: "RNC-2026-118",
          message: "la matriz de riesgos de ingeniería sigue desactualizada",
        }),
      });
      assert.equal(chatRes.status, 200);
      const chat = (await chatRes.json()) as {
        interpreted_by: string;
        matched_rule_ref: string;
      };
      assert.equal(chat.interpreted_by, "model_fallback:qwen2.5:3b-instruct");
      assert.equal(chat.matched_rule_ref, "RNC-AMEF-01");
    } finally {
      await app.close();
      await fakeBrokenPrimary.close();
      await fakeFallback.close();
    }
  });

  it("defaults to keywords with null models when no env vars are set", async () => {
    const emptyConfig = loadModelConfigFromEnv({});
    const app = await startServer({
      dbPath: join(tempDir, "noenv.db"),
      port: 0,
      modelConfig: emptyConfig,
    });

    try {
      const health = (await (await fetch(`${app.url}/health`)).json()) as {
        model: { primary: null; fallback: null; keywords: boolean };
      };
      assert.deepEqual(health.model, {
        primary: null,
        fallback: null,
        keywords: true,
      });

      const chat = (await (
        await fetch(`${app.url}/v2/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            doc_type: "rnc_calidad",
            document_id: "RNC-2026-118",
            message: "Falta plan de reacción con límite de control.",
          }),
        })
      ).json()) as { mode: string; interpreted_by: string; matched_rule_ref: string };
      assert.equal(chat.mode, "no_model");
      assert.equal(chat.interpreted_by, "keywords");
      assert.equal(chat.matched_rule_ref, "RNC-REAC-01");
    } finally {
      await app.close();
    }
  });

  it("validates v2/eval/chat_messages.json has 24 synthetic messages (6 per rule + 6 null)", () => {
    const dataset = JSON.parse(
      readFileSync(resolve(V2_ROOT, "eval/chat_messages.json"), "utf8"),
    ) as {
      synthetic: boolean;
      cases: Array<{
        id: string;
        message: string;
        expected_rule_ref: string | null;
        has_keywords: boolean;
      }>;
    };
    const pack = loadRulepackFromFile(resolve(V2_ROOT, "rulepacks/rnc_calidad.json"));
    assert.equal(dataset.synthetic, true);
    assert.equal(dataset.cases.length, 24);

    const counts = new Map<string, number>();
    for (const c of dataset.cases) {
      const key = c.expected_rule_ref ?? "null";
      counts.set(key, (counts.get(key) ?? 0) + 1);
      if (!c.has_keywords && c.expected_rule_ref !== null) {
        // Confirm no-keyword cases genuinely do NOT match keywords
        assert.equal(
          matchRuleByKeywords(pack, c.message),
          null,
          `El caso sin keywords ${c.id} no debería coincidir con keywords`,
        );
      }
    }
    assert.equal(counts.get("RNC-DOC-01"), 6);
    assert.equal(counts.get("RNC-AMEF-01"), 6);
    assert.equal(counts.get("RNC-REAC-01"), 6);
    assert.equal(counts.get("null"), 6);
  });
});
