import type { GoogleGenAI } from '@google/genai';

/** Injection token that returns a lazily created Gemini client. */
export const GEMINI_CLIENT = Symbol('GEMINI_CLIENT');

/** Injection token with the Gemini model name resolved from the config. */
export const GEMINI_MODEL = Symbol('GEMINI_MODEL');

export const DEFAULT_MODEL = 'gemini-4-hydrogen';
export const DEFAULT_MAX_OUTPUT_TOKENS = 2048;

export type GeminiClientFactory = () => GoogleGenAI;
