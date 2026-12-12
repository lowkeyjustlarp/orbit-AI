// A tiny fake Gemini API for automated tests. It never contacts Google.
// Start: node e2e/mock-gemini.mjs   (listens on http://127.0.0.1:9999)
// Point the server at it with GEMINI_BASE_URL=http://127.0.0.1:9999 and any fake GEMINI_API_KEY.
import http from "node:http";

const PORT = Number(process.env.MOCK_PORT ?? 9999);
// 8x8 PNG (purple square), base64
const PNG =
  "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAFklEQVR4XmPsjvnGgA0wYRVlYBikEgB3mgHt1pRbkAAAAABJRU5ErkJggg==";

function sendJson(res, status, data) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(data));
}

http
  .createServer((req, res) => {
    let body = "";
    req.on("data", (d) => (body += d));
    req.on("end", async () => {
      const j = JSON.parse(body || "{}");
      const url = req.url ?? "";
      const stream = url.includes("streamGenerateContent");
      const parts = j.contents?.at(-1)?.parts ?? [];
      const lastText = parts.map((p) => p.text ?? "").join(" ");
      const sys = j.systemInstruction?.parts?.[0]?.text ?? "";

      if (url.includes("image")) {
        if (lastText.includes("NOIMAGE")) return sendJson(res, 200, { candidates: [{ content: { role: "model", parts: [{ text: "Sorry." }] } }] });
        return sendJson(res, 200, { candidates: [{ content: { role: "model", parts: [{ text: "A tiny purple square." }, { inlineData: { mimeType: "image/png", data: PNG } }] }, finishReason: "STOP" }] });
      }

      if (!stream) {
        const out = lastText.startsWith("Write a short")
          ? { title: "Mock Chat Title" }
          : lastText.startsWith("From the conversation")
            ? { facts: [] }
            : { followups: ["Tell me more", "Give an example", "Quiz me"] };
        return sendJson(res, 200, { candidates: [{ content: { role: "model", parts: [{ text: JSON.stringify(out) }] }, finishReason: "STOP" }] });
      }

      if (lastText.includes("QUOTA")) return sendJson(res, 429, { error: { code: 429, message: "Resource exhausted", status: "RESOURCE_EXHAUSTED" } });

      let text = "Here is a **mock** reply.\n\n```py\nprint('hi')\n```\n";
      if (sys.includes("TEXT ADVENTURE MODE")) text = "You stand before a glowing pixel gate.\n\n1. Open the gate\n2. Look around\n\n[Inventory: torch, map]\n[HP: 10/10]";
      if (lastText.includes("HTMLDEMO")) text = "```html\n<h1 id='t'>Hello preview</h1><script>console.log('preview ok')</script>\n```";
      res.writeHead(200, { "content-type": "text/event-stream" });
      for (const chunk of text.match(/[\s\S]{1,12}/g)) {
        res.write(`data: ${JSON.stringify({ candidates: [{ content: { role: "model", parts: [{ text: chunk }] } }] })}\r\n\r\n`);
        await new Promise((r) => setTimeout(r, 15));
        if (res.destroyed) return;
      }
      res.write(
        `data: ${JSON.stringify({ candidates: [{ content: { role: "model", parts: [{ text: "" }] }, finishReason: "STOP" }], usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 20, totalTokenCount: 30 } })}\r\n\r\n`,
      );
      res.end();
    });
  })
  .listen(PORT, "127.0.0.1", () => console.log(`mock gemini on ${PORT}`));
