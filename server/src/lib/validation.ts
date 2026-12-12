import { z } from "zod";
import { config } from "../config.js";
import { LANGUAGE_IDS, MODE_IDS, PERSONALITY_IDS, STYLE_IDS } from "./modes.js";

const { limits } = config;

/** File types Gemini can read directly. Text/code files arrive as text/plain. */
export const ATTACHMENT_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/heic",
  "image/heif",
  "application/pdf",
  "text/plain",
] as const;

/** Size in bytes of a base64 string once decoded. */
export function base64Bytes(data: string): number {
  const padding = data.endsWith("==") ? 2 : data.endsWith("=") ? 1 : 0;
  return Math.floor((data.length * 3) / 4) - padding;
}

const attachmentSchema = z
  .object({
    name: z.string().min(1).max(200),
    mimeType: z.enum(ATTACHMENT_MIME_TYPES, { message: "That file type isn't supported." }),
    data: z.string().regex(/^[A-Za-z0-9+/]+={0,2}$/, "Attachment data is not valid base64."),
  })
  .superRefine((a, ctx) => {
    const max = a.mimeType === "text/plain" ? limits.maxTextAttachmentBytes : limits.maxAttachmentBytes;
    if (base64Bytes(a.data) > max) {
      ctx.addIssue({ code: "custom", message: `"${a.name}" is too large (max ${Math.round(max / 1024 / 1024)} MB).` });
    }
  });

export type Attachment = z.infer<typeof attachmentSchema>;

const messageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().max(limits.maxMessageChars, `A message is longer than ${limits.maxMessageChars} characters.`),
  attachments: z.array(attachmentSchema).max(limits.maxAttachmentsPerMessage, `You can attach up to ${limits.maxAttachmentsPerMessage} files per message.`).optional(),
});

export const chatRequestSchema = z
  .object({
    messages: z.array(messageSchema).min(1, "No messages were sent.").max(limits.maxMessages),
    mode: z.enum(MODE_IDS).default("general"),
    style: z.enum(STYLE_IDS).default("balanced"),
    personality: z.enum(PERSONALITY_IDS).default("nexus"),
    roleplay: z.boolean().default(false),
    /** Text adventure game mode */
    adventure: z.boolean().default(false),
    customPersonality: z
      .object({ name: z.string().trim().min(1).max(30), description: z.string().trim().min(1).max(600) })
      .optional(),
    duetWith: z.enum(PERSONALITY_IDS).optional(),
    userNotes: z.array(z.string().trim().min(1).max(200)).max(20).optional(),
    localTime: z.string().max(60).optional(),
    language: z.enum(LANGUAGE_IDS).default("auto"),
    webSearch: z.boolean().default(false),
    model: z.string().max(100).optional(),
    customInstructions: z
      .string()
      .max(limits.maxCustomInstructionChars, `Custom instructions exceed ${limits.maxCustomInstructionChars} characters.`)
      .optional(),
  })
  .superRefine((body, ctx) => {
    const last = body.messages[body.messages.length - 1];
    if (last.role !== "user") {
      ctx.addIssue({ code: "custom", message: "The last message must come from the user." });
    }
    if (last.content.trim().length === 0 && !last.attachments?.length) {
      ctx.addIssue({ code: "custom", message: "Message cannot be empty." });
    }
    if (body.messages.some((m) => m.role === "assistant" && m.attachments?.length)) {
      ctx.addIssue({ code: "custom", message: "Only your own messages can have attachments." });
    }
    const total = body.messages.reduce((sum, m) => sum + m.content.length, 0);
    if (total > limits.maxTotalChars) {
      ctx.addIssue({ code: "custom", message: "Conversation is too long to send. Start a new chat." });
    }
    const attachmentBytes = body.messages.reduce(
      (sum, m) => sum + (m.attachments ?? []).reduce((s, a) => s + base64Bytes(a.data), 0),
      0,
    );
    if (attachmentBytes > limits.maxRequestAttachmentBytes) {
      ctx.addIssue({ code: "custom", message: "Attachments are too large in total. Try fewer or smaller files." });
    }
    if (body.personality === "mine" && !body.customPersonality) {
      ctx.addIssue({ code: "custom", message: "Your custom character needs a name and description." });
    }
    if (body.duetWith && body.duetWith === body.personality) {
      ctx.addIssue({ code: "custom", message: "Duet mode needs two different characters." });
    }
    if (body.model && !config.allowedModels.includes(body.model)) {
      ctx.addIssue({ code: "custom", message: `Model "${body.model}" is not enabled on this server.` });
    }
  });

export type ChatRequest = z.infer<typeof chatRequestSchema>;

/** POST /api/assist: small helper tasks that return JSON. */
export const assistRequestSchema = z.object({
  task: z.enum(["title", "followups", "memory"]),
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4_000) }))
    .min(1)
    .max(6),
  language: z.enum(LANGUAGE_IDS).default("auto"),
});

export type AssistRequest = z.infer<typeof assistRequestSchema>;

export const imageRequestSchema = z.object({
  prompt: z.string().trim().min(1, "Describe the picture you want.").max(config.limits.maxImagePromptChars, "That description is too long."),
  aspectRatio: z.enum(["1:1", "16:9", "9:16", "4:3", "3:4"]).optional(),
});
export type ImageRequest = z.infer<typeof imageRequestSchema>;
