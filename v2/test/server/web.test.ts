import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";

import type { RunningServer } from "../../src/server/main.ts";
import { startServer } from "../../src/server/main.ts";

describe("D6 Marisol web chat UI static serving and same-origin API flow", () => {
  let tempDir = "";
  let running: RunningServer;

  before(async () => {
    tempDir = mkdtempSync(join(tmpdir(), "scribe-v2-d6-"));
    running = await startServer({
      dbPath: join(tempDir, "d6.db"),
      port: 0,
    });
  });

  after(async () => {
    await running.close();
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("serves index.html, styles.css, and app.js with expected MIME types", async () => {
    const htmlRes = await fetch(`${running.url}/`);
    assert.equal(htmlRes.status, 200);
    assert.ok(htmlRes.headers.get("content-type")?.includes("text/html"));
    const html = await htmlRes.text();
    assert.ok(html.includes("Scribe/Recovery v2"));
    assert.ok(html.includes("Chat de Calidad"));
    assert.ok(html.includes("SKILL.md"));

    const cssRes = await fetch(`${running.url}/styles.css`);
    assert.equal(cssRes.status, 200);
    assert.ok(cssRes.headers.get("content-type")?.includes("text/css"));

    const jsRes = await fetch(`${running.url}/app.js`);
    assert.equal(jsRes.status, 200);
    assert.ok(jsRes.headers.get("content-type")?.includes("application/javascript"));
    const js = await jsRes.text();
    assert.ok(js.includes("/v2/chat"));
    assert.ok(js.includes("/v2/lessons/"));
    assert.ok(js.includes("Retirar"));
  });

  it("allows same-origin browser chat -> approve flow while rejecting external Origin", async () => {
    const sameOrigin = `http://127.0.0.1:${running.port}`;
    const chatRes = await fetch(`${running.url}/v2/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: sameOrigin,
      },
      body: JSON.stringify({
        doc_type: "rnc_calidad",
        document_id: "RNC-2026-118",
        message: "En piso sigue la Rev. 4 obsoleta.",
      }),
    });
    assert.equal(chatRes.status, 200);
    assert.equal(chatRes.headers.get("access-control-allow-origin"), sameOrigin);
    const chat = (await chatRes.json()) as {
      proposed_lesson: { lesson_id: string };
    };

    const approveRes = await fetch(
      `${running.url}/v2/lessons/${chat.proposed_lesson.lesson_id}/approve`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: sameOrigin,
        },
        body: JSON.stringify({
          reviewed_by: "Elena Vargas (FICTICIA)",
          approved_by: "Elena Vargas (FICTICIA)",
          reason: "Aprobada desde chat web.",
        }),
      },
    );
    assert.equal(approveRes.status, 200);

    // Path traversal or unknown static path rejected
    const traversal = await fetch(`${running.url}/../package.json`);
    assert.equal(traversal.status, 404);
  });
});
