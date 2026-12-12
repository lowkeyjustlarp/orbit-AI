import { ApiError } from "@google/genai";

/** Error codes shared with the frontend (see client/src/types.ts). */
export type ErrorCode =
  | "BAD_REQUEST"
  | "MISSING_API_KEY"
  | "INVALID_API_KEY"
  | "QUOTA_EXCEEDED"
  | "RATE_LIMITED"
  | "MODEL_NOT_FOUND"
  | "SAFETY_BLOCKED"
  | "UPSTREAM_UNAVAILABLE"
  | "NETWORK_ERROR"
  | "INTERNAL_ERROR";

export interface PublicError {
  status: number;
  code: ErrorCode;
  message: string;
}

/**
 * Converts any thrown error into a safe, user-friendly error.
 * Never returns stack traces, request bodies or the API key.
 */
export function toPublicError(err: unknown): PublicError {
  if (err instanceof ApiError) {
    const text = err.message ?? "";
    if (/API[_ ]KEY[_ ]INVALID|API key not valid|PERMISSION_DENIED|unauthenticated/i.test(text) || err.status === 401 || err.status === 403) {
      return {
        status: 401,
        code: "INVALID_API_KEY",
        message: "The Gemini API key was rejected. Check GEMINI_API_KEY in server/.env and restart the server.",
      };
    }
    if (err.status === 429) {
      return {
        status: 429,
        code: "QUOTA_EXCEEDED",
        message: "Gemini quota or rate limit reached. Wait a minute and try again, or check your quota in Google AI Studio.",
      };
    }
    if (err.status === 404) {
      return {
        status: 400,
        code: "MODEL_NOT_FOUND",
        message: "The selected model is not available for this API key. Pick another model in Settings or change GEMINI_MODEL.",
      };
    }
    if (err.status === 400) {
      if (/search|grounding|tool/i.test(text)) {
        return { status: 400, code: "BAD_REQUEST", message: "Web search isn't available for this model or API key. Turn off web search and try again." };
      }
      if (/mime|inline|image|file|document|pdf/i.test(text)) {
        return { status: 400, code: "BAD_REQUEST", message: "Gemini couldn't read one of the attached files. Try a different file or format." };
      }
      return { status: 400, code: "BAD_REQUEST", message: "Gemini rejected the request. Try rephrasing or starting a new chat." };
    }
    if (err.status >= 500) {
      return {
        status: 503,
        code: "UPSTREAM_UNAVAILABLE",
        message: "Gemini is temporarily unavailable or overloaded. Please try again shortly.",
      };
    }
  }

  const message = err instanceof Error ? err.message : String(err);
  if (/fetch failed|ENOTFOUND|ECONNRESET|ETIMEDOUT|EAI_AGAIN|network/i.test(message)) {
    return {
      status: 503,
      code: "NETWORK_ERROR",
      message: "The server could not reach Gemini. Check your internet connection or firewall.",
    };
  }

  return { status: 500, code: "INTERNAL_ERROR", message: "Something went wrong while generating a response." };
}
