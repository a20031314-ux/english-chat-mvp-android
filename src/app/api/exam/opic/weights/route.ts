import { NextRequest } from "next/server";
import weights from "@/lib/exam/opic/weights.json";
import { corsPreflightResponse, jsonWithCors } from "@/lib/server/cors";

/** 오픽 모의고사 출제 비중(scripts/opic-weights.mjs가 만든 파일) — 앱이 여기서 읽어, 비중을 새로 올리면 앱 업데이트 없이 바뀐다. */
export async function OPTIONS(request: NextRequest) {
  return corsPreflightResponse(request);
}

export async function GET(request: NextRequest) {
  return jsonWithCors(request, weights);
}
