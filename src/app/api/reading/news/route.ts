import { NextRequest } from "next/server";
import { corsPreflightResponse, jsonWithCors } from "@/lib/server/cors";
import { newsPiece, newsTrial, publicNews } from "@/lib/server/newsStore";

export const dynamic = "force-dynamic";

/**
 * 읽기 탭 뉴스 — 서버가 하루 한 편씩 더한 기사(server/newsMake.ts). 로그인 없이 누구나 읽는 글이라 사용자와 상관없다.
 *   GET            → { works } 목록(새것부터)
 *   GET ?id=<글>   → 글 하나
 *   GET ?trial=1   → 켜기 전 시험으로 만든 것(켠 뒤에는 404)
 */
export async function OPTIONS(request: NextRequest) {
  return corsPreflightResponse(request);
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const id = searchParams.get("id");
  const found = searchParams.has("trial") ? await newsTrial() : id ? await newsPiece(id) : { works: await publicNews() };
  return found ? jsonWithCors(request, found) : jsonWithCors(request, { error: "NOT_FOUND" }, { status: 404 });
}
