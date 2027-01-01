import type { CapacitorConfig } from "@capacitor/cli";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * iOS에 넣지 않을 플러그인. 광고(AdMob)는 NEXT_PUBLIC_IOS_ADS=1로 만들 때만 넣는다 — 그때 scripts/ios-project.mjs가
 * Info.plist에 AdMob 앱 ID도 넣는다. ID 없이 플러그인만 들어가면 SDK가 앱을 멈출 수 있다.
 * includePlugins는 허용 목록이라, 의존성 전체에서 이것만 빼서 만든다(새 플러그인은 저절로 iOS에도 들어감).
 */
const ANDROID_ONLY_PLUGINS = process.env.NEXT_PUBLIC_IOS_ADS?.trim() === "1" ? [] : ["@capacitor-community/admob"];
const iosPlugins = (() => {
  try {
    const pkg = JSON.parse(readFileSync(join(process.cwd(), "package.json"), "utf8")) as { dependencies?: Record<string, string> };
    return Object.keys(pkg.dependencies ?? {}).filter((name) => !ANDROID_ONLY_PLUGINS.includes(name));
  } catch {
    return undefined;
  }
})();

/**
 * 두 가지 빌드가 이 값으로 갈린다. 저장소에는 주소를 적지 않는다.
 *
 * - 시험 앱(디버그 APK): 만들 때 CAPACITOR_DEV_SERVER_URL=https://www.languagebank.net
 *   앱은 안에 넣은 화면 대신 운영 사이트를 연다. main에 올린 화면은 배포 뒤 그 앱에 바로 보인다.
 *   네이티브 플러그인이 바뀔 때만 APK를 다시 깐다.
 * - Play 출시(npm run pc:build, npm run build:android): 이 값을 넣지 않는다.
 *   앱은 www/ 안 파일을 연다. 사이트 배포와 따로다.
 *
 * 로컬 미리보기만 할 때는 http://192.168.0.10:3000 처럼 넣는다.
 */
const devServerUrl = process.env.CAPACITOR_DEV_SERVER_URL?.trim();

/**
 * appId reads like a leftover placeholder, and it is — but it is now permanent.
 * Play locks a package name to its app entry the moment a bundle is uploaded,
 * and 2.38 through 2.40 already went to the closed testing track under this one.
 * Changing it would mean a new Play listing, new testers, and a fresh RevenueCat
 * setup, while this name stays burned for the account either way. It is invisible
 * to users, so it stays. Everything a user reads says "영어공부".
 *
 * Keep in sync if it ever does change: android/app/build.gradle (namespace and
 * applicationId), the java/ package directories, and the RevenueCat Play app.
 */
const config: CapacitorConfig = {
  appId: "com.yourname.englishchat",
  appName: "영어공부",
  webDir: "www",
  android: {
    allowMixedContent: false,
  },
  // iOS(1차, `hub/work/drafts/ios-launch.md`): 웹뷰는 안전 영역 안에만(AppDelegate.swift
  // SafeAreaHostViewController), 불러오는 동안 비치는 바탕은 앱과 같은 검정.
  ios: {
    backgroundColor: "#000000",
    ...(iosPlugins ? { includePlugins: iosPlugins } : {}),
  },
  plugins: {
    CapacitorHttp: {
      enabled: true,
    },
    // Google 로그인만 쓴다. facebook을 켜 두면 Facebook SDK와 광고 ID 권한이
    // 번들에 들어가 Play의 "광고 ID 안 씀" 신고와 어긋난다(플러그인 README).
    SocialLogin: {
      providers: {
        google: true,
        facebook: false,
        apple: false,
        twitter: false,
      },
    },
  },
  ...(devServerUrl
    ? {
        server: {
          url: devServerUrl,
          cleartext: devServerUrl.startsWith("http://"),
          androidScheme: "https",
        },
      }
    : {}),
};

export default config;
