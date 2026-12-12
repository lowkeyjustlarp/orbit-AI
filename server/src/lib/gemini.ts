import { GoogleGenAI, type Content, type Part } from "@google/genai";
import { config } from "../config.js";
import type { AssistRequest, Attachment, ChatRequest, ImageRequest } from "./validation.js";
import { buildSystemInstruction } from "./modes.js";

// One shared client. The key lives only on the server.
let client: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  if (!client) {
    client = new GoogleGenAI({
      apiKey: config.apiKey,
      ...(config.geminiBaseUrl ? { httpOptions: { baseUrl: config.geminiBaseUrl } } : {}),
    });
  }
  return client;
}

export interface StreamUsage {
  promptTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
}

export interface WebSource {
  title: string;
  uri: string;
}

export interface Grounding {
  sources: WebSource[];
  queries: string[];
  /** Google's required "Search suggestions" widget (HTML + CSS). */
  searchSuggestionsHtml?: string;
}

export type StreamEvent =
  | { type: "delta"; text: string }
  | { type: "done"; model: string; usage?: StreamUsage; finishReason?: string; grounding?: Grounding };

/** Turns one attachment into a Gemini part. Text files become plain text. */
function attachmentToPart(a: Attachment): Part {
  if (a.mimeType === "text/plain") {
    const text = Buffer.from(a.data, "base64").toString("utf8");
    return { text: `--- Attached file: ${a.name} ---\n${text}\n--- End of ${a.name} ---` };
  }
  return { inlineData: { mimeType: a.mimeType, data: a.data } };
}

/** Converts app messages into the Gemini "contents" format (assistant -> model). */
function toContents(messages: ChatRequest["messages"]): Content[] {
  return messages
    .filter((m) => m.content.trim().length > 0 || m.attachments?.length)
    .map((m) => {
      const parts: Part[] = (m.attachments ?? []).map(attachmentToPart);
      if (m.content.trim()) parts.push({ text: m.content });
      return { role: m.role === "assistant" ? "model" : "user", parts };
    });
}

/**
 * Streams a Gemini response as a series of events.
 * Pass an AbortSignal to stop generation when the browser disconnects.
 */
export async function* streamChat(req: ChatRequest, signal: AbortSignal): AsyncGenerator<StreamEvent> {
  const model = req.model ?? config.defaultModel;

  const stream = await getClient().models.generateContentStream({
    model,
    contents: toContents(req.messages),
    config: {
      systemInstruction: buildSystemInstruction(req.mode, {
        customInstructions: req.customInstructions,
        personality: req.personality,
        roleplay: req.roleplay,
        customPersonality: req.customPersonality,
        duetWith: req.duetWith,
        userNotes: req.userNotes,
        localTime: req.localTime,
        style: req.style,
        language: req.language,
        webSearch: req.webSearch,
        adventure: req.adventure,
      }),
      ...(req.webSearch ? { tools: [{ googleSearch: {} }] } : {}),
      abortSignal: signal,
    },
  });

  let usage: StreamUsage | undefined;
  let finishReason: string | undefined;
  const sources = new Map<string, WebSource>();
  const queries = new Set<string>();
  let searchSuggestionsHtml: string | undefined;

  for await (const chunk of stream) {
    const text = chunk.text;
    if (text) yield { type: "delta", text };

    const meta = chunk.usageMetadata;
    if (meta) {
      usage = {
        promptTokens: meta.promptTokenCount,
        outputTokens: meta.candidatesTokenCount,
        totalTokens: meta.totalTokenCount,
      };
    }
    const candidate = chunk.candidates?.[0];
    if (candidate?.finishReason) finishReason = String(candidate.finishReason);

    const grounding = candidate?.groundingMetadata;
    if (grounding) {
      for (const g of grounding.groundingChunks ?? []) {
        if (g.web?.uri) sources.set(g.web.uri, { uri: g.web.uri, title: g.web.title || new URL(g.web.uri).hostname });
      }
      for (const q of grounding.webSearchQueries ?? []) if (q) queries.add(q);
      if (grounding.searchEntryPoint?.renderedContent) searchSuggestionsHtml = grounding.searchEntryPoint.renderedContent;
    }
  }

  const hasGrounding = sources.size > 0 || queries.size > 0 || !!searchSuggestionsHtml;
  yield {
    type: "done",
    model,
    usage,
    finishReason,
    grounding: hasGrounding ? { sources: [...sources.values()].slice(0, 12), queries: [...queries], searchSuggestionsHtml } : undefined,
  };
}

// ---------- Helper tasks (titles, follow-up suggestions) ----------

const LANGUAGE_HINT: Record<AssistRequest["language"], string> = {
  auto: "Use the same language the user writes in.",
  en: "Write in English.",
  id: "Write in Bahasa Indonesia.",
};

/** Asks Gemini for a small JSON answer. Returns the parsed result. */
export async function runAssist(req: AssistRequest): Promise<{ title?: string; followups?: string[]; facts?: string[] }> {
  const transcript = req.messages
    .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content.slice(0, 1_500)}`)
    .join("\n\n");

  if (req.task === "memory") return runMemory(req, transcript);

  const isTitle = req.task === "title";
  const instruction = isTitle
    ? `Write a short, specific title (2 to 6 words, no quotes, no emoji, no trailing period) for this conversation. ${LANGUAGE_HINT[req.language]}`
    : `Suggest exactly 3 short follow-up messages the USER might send next. Each under 12 words, natural, specific to the conversation, written from the user's point of view. ${LANGUAGE_HINT[req.language]}`;

  const schema = isTitle
    ? { type: "object", properties: { title: { type: "string" } }, required: ["title"] }
    : { type: "object", properties: { followups: { type: "array", items: { type: "string" } } }, required: ["followups"] };

  const response = await getClient().models.generateContent({
    model: config.assistModel,
    contents: [{ role: "user", parts: [{ text: `${instruction}\n\n<conversation>\n${transcript}\n</conversation>` }] }],
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: schema,
      maxOutputTokens: 300,
    },
  });

  let parsed: { title?: unknown; followups?: unknown } = {};
  try {
    parsed = JSON.parse(response.text ?? "{}");
  } catch {
    return {};
  }

  if (isTitle) {
    const title = typeof parsed.title === "string" ? parsed.title.replace(/^["'\s]+|["'.\s]+$/g, "").slice(0, 60) : "";
    return title ? { title } : {};
  }
  const followups = Array.isArray(parsed.followups)
    ? parsed.followups.filter((f): f is string => typeof f === "string" && f.trim().length > 0).map((f) => f.trim().slice(0, 120)).slice(0, 3)
    : [];
  return { followups };
}

/**
 * Picks out lasting facts the USER said about themselves (name they go by,
 * projects, preferences). Sensitive details are skipped on purpose.
 */
async function runMemory(req: AssistRequest, transcript: string): Promise<{ facts: string[] }> {
  const instruction = [
    "From the conversation, extract up to 3 short, lasting facts the USER stated about themselves that would help a friendly assistant later:",
    "the name they want to be called, ongoing projects, tools they use, and stated preferences.",
    "Only include things the user clearly said. Skip temporary details and anything sensitive (health, money, passwords, addresses, phone numbers, school name, age, religion, politics, relationships).",
    "Write each fact in third person, under 15 words, e.g. 'Prefers Python over Java'. Return an empty list if there is nothing.",
    LANGUAGE_HINT[req.language],
  ].join(" ");
  const response = await getClient().models.generateContent({
    model: config.assistModel,
    contents: [{ role: "user", parts: [{ text: `${instruction}\n\n<conversation>\n${transcript}\n</conversation>` }] }],
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: { type: "object", properties: { facts: { type: "array", items: { type: "string" } } }, required: ["facts"] },
      maxOutputTokens: 300,
    },
  });
  try {
    const parsed = JSON.parse(response.text ?? "{}") as { facts?: unknown };
    const facts = Array.isArray(parsed.facts)
      ? parsed.facts.filter((f): f is string => typeof f === "string" && f.trim().length > 0).map((f) => f.trim().slice(0, 150)).slice(0, 3)
      : [];
    return { facts };
  } catch {
    return { facts: [] };
  }
}

export interface GeneratedImage {
  mimeType: string;
  /** base64 */
  data: string;
  /** Any short text the model added */
  text?: string;
}

/** Generates one picture from a text prompt ("/image a pixel-art dragon"). */
export async function generateImage(req: ImageRequest): Promise<GeneratedImage | null> {
  const response = await getClient().models.generateContent({
    model: config.imageModel,
    contents: [{ role: "user", parts: [{ text: req.prompt }] }],
    config: {
      responseModalities: ["IMAGE", "TEXT"],
      ...(req.aspectRatio ? { imageConfig: { aspectRatio: req.aspectRatio } } : {}),
    },
  });
  const parts = response.candidates?.[0]?.content?.parts ?? [];
  const image = parts.find((p) => p.inlineData?.data && p.inlineData.mimeType?.startsWith("image/"));
  if (!image?.inlineData?.data) return null;
  const text = parts
    .map((p) => p.text ?? "")
    .join(" ")
    .trim();
  return { mimeType: image.inlineData.mimeType ?? "image/png", data: image.inlineData.data, text: text ? text.slice(0, 500) : undefined };
}
