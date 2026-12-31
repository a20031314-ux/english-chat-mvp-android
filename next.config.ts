import { readFileSync } from "node:fs";
import type { NextConfig } from "next";
import { communityOpen } from "./src/lib/community.ts";
import { DOOR_BASE_DOMAIN, DOOR_LANGS, DOORS } from "./src/lib/doors.ts";

/**
 * The app's own version, read from package.json so a release bumps one file and
 * not three. Inlined at build time, which is what a static export needs: there
 * is no server left to read an environment variable at request time.
 */
const appVersion = JSON.parse(
  readFileSync("./package.json", "utf8"),
).version as string;

/** Set by `scripts/build-capacitor.mjs` so `app/api` can be omitted during export. */
const capacitorStatic = process.env.CAPACITOR_STATIC === "1";

const nextConfig: NextConfig = {
  ...(capacitorStatic ? { output: "export" as const } : {}),
  env: {
    NEXT_PUBLIC_APP_VERSION: appVersion,
    // 이 화면을 만든 배포(Vercel이 빌드 때 줌) — 시험 앱 껍데기가 /api/build와 견줘 새 배포를 알린다(ShellUpdate).
    NEXT_PUBLIC_BUILD_SHA: process.env.VERCEL_GIT_COMMIT_SHA ?? "",
  },
  images: {
    unoptimized: true,
  },
  // 웹 광고(AdSense) 판매자 확인 파일. 앱 정적 빌드에는 서버가 없어서 넣지 않는다.
  // 창구(lib/doors.ts): call.languagebank.net 의 `/`·`/<언어>`는 소개 페이지, `?screen=`이 붙으면 같은 앱.
  ...(capacitorStatic
    ? {}
    : {
        // 커뮤니티를 숨긴 동안(lib/community.ts) 창구 소개 페이지는 본 앱으로. 다시 열 것이라 임시(307) —
        // `?screen=`으로 연 앱은 그 주소에 기록이 있어 옮기지 않는다.
        redirects: async () => {
          if (communityOpen()) return [];
          const home = `https://www.${DOOR_BASE_DOMAIN}/`;
          return [
            ...DOORS.flatMap((door) => {
              const has = [{ type: "host" as const, value: `${door.host}.${DOOR_BASE_DOMAIN}` }];
              return [
                { source: "/", has, missing: [{ type: "query" as const, key: "screen" }], destination: home, permanent: false },
                { source: `/:lang(${DOOR_LANGS.join("|")})`, has, destination: home, permanent: false },
              ];
            }),
            { source: "/door/:path*", destination: "/", permanent: false },
          ];
        },
        rewrites: async () => ({
          beforeFiles: (communityOpen() ? DOORS : []).flatMap((door) => {
            const host = [{ type: "host" as const, value: `${door.host}.${DOOR_BASE_DOMAIN}` }];
            const appQuery = [{ type: "query" as const, key: "screen" }];
            return [
              { source: "/", has: host, missing: appQuery, destination: `/door/${door.id}` },
              { source: `/:lang(${DOOR_LANGS.join("|")})`, has: host, destination: `/door/${door.id}/:lang` },
            ];
          }),
          afterFiles: [{ source: "/ads.txt", destination: "/api/ads/txt" }],
          fallback: [],
        }),
      }),
};

export default nextConfig;
