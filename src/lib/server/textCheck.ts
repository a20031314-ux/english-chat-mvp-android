import { getOpenAIClient } from "@/lib/server/openai";

/** 모두에게 보일 글의 자동 검사(OpenAI moderation, 무료). 못 물어보면 거절 — 검사 없이 올리지 않는다(사진 검사 api/media와 같음). */
export async function textAllowed(text: string): Promise<boolean> {
  const client = getOpenAIClient();
  if (!client) return false;
  try {
    const result = await client.moderations.create({ model: "omni-moderation-latest", input: text });
    return !result.results.some((row) => row.flagged);
  } catch (error) {
    console.error("[text-check] moderation failed", error);
    return false;
  }
}
