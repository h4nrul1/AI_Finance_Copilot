export const DEFAULT_OPENAI_MODEL = "gpt-4o-mini";

/**
 * The OpenAI model to call. A blank OPENAI_MODEL counts as unset: GitHub Actions and some hosts pass an empty string
 * for an undefined variable, and sending an empty model name makes every request fail.
 */
export function openAIModel(env: Record<string, string | undefined> = process.env) {
  return env.OPENAI_MODEL?.trim() || DEFAULT_OPENAI_MODEL;
}
