import { textAllowed } from "@/lib/server/textCheck";

/**
 * 튜터 설정에 사람이 적은 글의 검사. 통화 차례마다 같은 글이 오니 통과한 것은 이 서버가 기억하고 다시 묻지 않는다.
 * 글은 저장하지 않는다(메모리의 지문만). 못 물어보면 거절.
 */
const passed = new Set<string>();
const MAX_REMEMBERED = 5000;

async function fingerprint(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Buffer.from(bytes).toString("base64");
}

export async function castAllowed(text: string): Promise<boolean> {
  if (!text.trim()) return true;
  const key = await fingerprint(text);
  if (passed.has(key)) return true;
  if (!(await textAllowed(text))) return false;
  if (passed.size >= MAX_REMEMBERED) passed.clear();
  passed.add(key);
  return true;
}
