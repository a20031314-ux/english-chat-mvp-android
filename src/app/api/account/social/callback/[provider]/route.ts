import { NextRequest, NextResponse } from "next/server";
import { backWith, identify, issueTicket, readState, returnTarget, socialBase } from "@/lib/server/socialLogin";

export const dynamic = "force-dynamic";

/**
 * 카카오(GET)·애플(POST 폼)이 로그인 뒤 돌려보내는 곳. 신원을 확인해 표로 두고 앱으로 돌아간다.
 * 콘솔에 등록하는 주소: https://www.languagebank.net/api/account/social/callback/kakao · …/apple
 */
type Context = { params: Promise<{ provider: string }> };

async function handle(request: NextRequest, context: Context, values: { get(name: string): unknown }) {
  const text = (name: string) => {
    const value = values.get(name);
    return typeof value === "string" ? value : "";
  };
  const state = readState(text("state"));
  if (!state || state.provider !== (await context.params).provider) {
    return NextResponse.redirect(backWith(returnTarget(null), { login_error: "failed" }), 303);
  }
  const error = text("error");
  if (error) {
    const cancelled = error === "access_denied" || error === "user_cancelled_authorize";
    if (!cancelled) console.error(`[account] ${state.provider} returned`, error, text("error_description").slice(0, 200));
    return comeBack(backWith(state.back, { login_error: cancelled ? "cancelled" : "failed" }));
  }
  const code = text("code");
  const result = code ? await identify(state.provider, code, socialBase(request.url), text("user")) : null;
  return comeBack(backWith(state.back, result ? { login: await issueTicket(result, state.challenge) } : { login_error: "failed" }));
}

/**
 * 웹은 바로 넘기고, 앱은 앱을 여는 페이지를 거친다 — 크롬은 누른 적 없이 이어진 이동으로 앱을 여는 것을
 * 막을 때가 있어서, 그때 누를 버튼이 남는다.
 */
function comeBack(url: string) {
  if (/^https?:/.test(url)) return NextResponse.redirect(url, 303);
  const page = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>languagebank</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#000}</style>
<a href="${url.replace(/&/g, "&amp;")}" style="padding:14px 28px;border-radius:12px;background:#e8e8e4;color:#111;font:600 16px system-ui;text-decoration:none">languagebank →</a>
<script>location.replace(${JSON.stringify(url)})</script>`;
  return new NextResponse(page, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

export async function GET(request: NextRequest, context: Context) {
  return handle(request, context, request.nextUrl.searchParams);
}

export async function POST(request: NextRequest, context: Context) {
  return handle(request, context, await request.formData().catch(() => new FormData()));
}
