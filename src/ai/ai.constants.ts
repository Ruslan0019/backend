import type { GoogleGenAI } from '@google/genai';

/** Injection token that returns a lazily created Gemini client. */
export const GEMINI_CLIENT = Symbol('GEMINI_CLIENT');

/** Injection token with the Gemini model name resolved from the config. */
export const GEMINI_MODEL = Symbol('GEMINI_MODEL');

/**
 * Free-tier friendly model. Override with `GEMINI_MODEL` when a model is
 * deprecated or its quota runs out.
 */
export const DEFAULT_MODEL = 'gemini-3.8-flash';

export const DEFAULT_MAX_OUTPUT_TOKENS = 2048;

/** Chat answers are intentionally short: free-tier quota is per token. */
export const CHAT_MAX_OUTPUT_TOKENS = 800;

/** Longer inputs are rejected before they reach the model. */
export const CHAT_MAX_INPUT_CHARS = 4000;

/** Above this many stored messages the Gemini chain is reset. */
export const CHAT_MAX_HISTORY_MESSAGES = 30;

/** Per-IP throttle for the chat endpoints. */
export const CHAT_THROTTLE_MAX = 10;
export const CHAT_THROTTLE_WINDOW_MS = 60_000;

/** Upper bound for a single Gemini call, in milliseconds. */
export const GEMINI_TIMEOUT_MS = 45_000;

export const AI_ERROR = {
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  CONVERSATION_NOT_FOUND: 'CONVERSATION_NOT_FOUND',
  CHAT_BUSY: 'CHAT_BUSY',
  AI_BLOCKED: 'AI_BLOCKED',
  AI_RATE_LIMITED: 'AI_RATE_LIMITED',
  AI_UPSTREAM_FAILED: 'AI_UPSTREAM_FAILED',
  AI_NOT_CONFIGURED: 'AI_NOT_CONFIGURED',
  AI_TIMEOUT: 'AI_TIMEOUT',
} as const;

export type AiErrorCode = (typeof AI_ERROR)[keyof typeof AI_ERROR];

export type GeminiClientFactory = () => GoogleGenAI;
