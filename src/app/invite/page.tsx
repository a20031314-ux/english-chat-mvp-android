import type { Metadata } from "next";
import { APP_NAME } from "@/lib/appName";
import { InviteLanding } from "./InviteLanding";

export const metadata: Metadata = {
  title: `${APP_NAME} invite`,
  description: `You're invited to learn languages together on ${APP_NAME}.`,
};

/** 초대 링크가 여는 웹 페이지(앱이 없는 사람용). 내용은 브라우저에서 /api/invite로 읽는다. */
export default function InvitePage() {
  return <InviteLanding />;
}
