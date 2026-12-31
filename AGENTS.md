<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Browser verification cadence

The same rule as `.cursor/rules/browser-verify-on-push.mdc`, restated here
because Claude Code reads this file and never looks in `.cursor/`. Change one
and change the other; a rule that only reaches one assistant is worse than no
rule, because the work looks verified and is not.

Do **not** open the browser after each change. Feature work finishes with code
and tests, or the closest non-browser substitute. Keep the session moving.

Run the browser only when asked to **commit** or **push**, and treat that as a
wrap-up rather than as another round of work:

1. List the day's **user-visible functional changes** — screens, flows,
   languages. A short checklist, not a diff summary.
2. Exercise each changed flow once with **realistic input**, not an empty
   screen. If sentence analysis changed, open a real chat line, open 문장분석,
   and read what it generated.
3. Take **one to three screenshots** of those screens — not a gallery. Show
   them in the wrap-up, and copy them to `tmp/verify/YYYY-MM-DD/`, which is
   already gitignored.
4. Commit or push as asked. Do **not** start a new fix loop from what the pass
   turned up.
5. End the wrap-up with **다음 날 확인**: what was tried, the screenshots,
   pass or fail, and any concrete mismatch (for example: 쓰임 still rendering in
   Japanese). The user reads this later and decides what is worth fixing.

When the diff has nothing user-visible in it, skip the browser and say so in the
wrap-up rather than staging a visit to have something to report.

Never treat the pass as "keep going until it looks right", never hold a commit
open while repairing everything it found, and never fold coding, tests and a
long browser pass into one turn that does not end.

# Test app, straight to the site

The test app loads https://www.languagebank.net (user 2026-11-29). When a
change to a screen or the server is finished, commit it and push to main in
that same turn. Do not wait for "사이트에 올려줘". The public site gets the
same deploy; that is intended. Do not rebuild or reinstall the APK. The Play
app keeps its bundled files and does not pick this up.

Do not attach the browser wrap-up above to this push. That pass runs only when
the user asks to save or push as a wrap-up.

Do not push secrets, anything under `tmp/`, signing files, or a tree while
`npm run build:capacitor` has moved `src/app/api` aside. Do not push a commit
that fails the type check. Do not include another chat's unfinished files.

# Language combinations

The app teaches fourteen languages through fourteen interface languages, and
work drifts towards English taught in Korean without anyone deciding it. Every
feature is checked beyond that pair before it is called done.

1. **Strings.** A new screen string goes into ko, en and es in `copy.ts` and
   into the eleven generated locales in `src/lib/locales/overlays.json`.
   `node --experimental-strip-types scripts/translate-ui-overlays.mjs --check`
   must report 0 for every locale, and `npm run check:languages` must pass.
2. **Text handling.** Code that splits or matches words goes through
   `src/lib/wordSegments.ts`, so Japanese, Chinese and Thai are cut into words
   rather than read as one, and never strips `\p{M}` (Thai and Hindi vowel
   signs). Korean attaches particles to words; matching allows for that.
   Add a test with at least one spaceless script and one non-English Latin one.
3. **Content per language.** Anything generated or stored in one interface
   language (a map, a translation, an answer) says what to do when the app is
   switched to another.
4. **The browser pass** (see above) runs each changed flow in at least three
   combinations besides English-in-Korean: a spaceless learning language with
   the app in Korean (ja/zh/th), English with the app in a generated locale
   (e.g. ja), and a right-to-left interface (ar) with a third learning
   language (e.g. es). Set them through localStorage `appTargetLanguage` and
   `appUiLocale`. 다음 날 확인 lists each combination with pass or fail.

# Store listing and Play releases

Release notes and the Google Play listing live in `fastlane/metadata/android/`
and are written with the `store-listing` skill (`.claude/skills/store-listing/`).
Claude Code edits those files and opens a PR; GitHub Actions uploads to Play
after a person merges, and production releases wait for a person's approval.
Never run fastlane or touch signing files from here — `.claude/settings.json`
denies it. How the pieces fit: `fastlane/STORE_AUTOMATION.md`.

# Hub: shared memory across chats

Work is split across chats by role — feature work (`dev`), internal checks
(`qa`), store and releases (`store`) — but they share one memory in `hub/`, so a
new chat continues where the last one stopped. `hub/README.md` has the rules
(in Korean, for the person reading it):

- Start: `git pull`, read `hub/STATE.md` (CLAUDE.md imports it), the role file
  in `hub/work/roles/` that matches the request, and lines addressed to that role
  in `hub/work/inbox.md`. `/hub-dev`, `/hub-qa`, `/hub-store` do this explicitly.
- A role edits only its own file. Requests to another role go to
  `hub/work/inbox.md`; `hub/STATE.md` changes only for things that concern every
  role (versions, standing decisions).
- End: the commit that finishes the work also updates the role file and adds
  one entry to `hub/chat/log/YYYY-MM.md`. Keep the hub short; finished items leave
  the open list and live only in the log.
- The hub page (https://claude.ai/artifact/S9UCzdZQ2Ck6VGDTKkSrEo) is a
  snapshot of these files. A chat that changes the hub runs
  `node scripts/hub-page.mjs` and republishes `tmp/hub/index.html` to that
  URL with the Artifact tool — never as a new artifact.

# App structure

`hub/app/STRUCTURE.md` (Korean, imported by CLAUDE.md) maps the whole app: the
screen flow and tab rules (hand-written, top) and, generated from the code by
`node scripts/structure.mjs`, each area's screen files, API routes, who else
uses them and the cross-tab signals (bottom). Before changing code, find the
area there and check what else uses it; work from that map, not from memory.
The commit that changes the app updates it: the top when a flow, tab or area
changes, `scripts/structure.json` when a screen file, API route or page is
added or moved. When the structure is unchanged, the chat's `hub/chat/log` entry
says `- 구조: 변화 없음`. The Stop hook enforces this and CI `structure`
fails when the map misses a file; on main, CI regenerates the bottom part.

# Screens

`hub/app/DESIGN.md` (Korean, imported by CLAUDE.md) sets what a screen may hold:
one job per screen, one main button at the bottom, one text or one icon per
button (Korean labels are nouns, not predicates), a shape and colour per button role, sizes and spacing, and no
placeholder text. Write its five lines before drawing a screen and go through
its nine checks before committing. Use the parts in `src/components/Controls.tsx`.
`npm run check:design` fails when a change adds a button or box that breaks it.

# Ads

`hub/app/ADS.md` (Korean) maps every ad in the app: principles and where ads
never go (hand-written, top), and, generated by `npm run ads:map`, each
interstitial moment, native slot, banner tab, server setting, ad unit and the
profit estimate (bottom). Read it before touching ads. A new interstitial
moment needs a line in `scripts/ads-map.mjs` `MOMENTS`, or CI `ads-map` fails;
on main, CI regenerates the bottom part. The hub page shows it as its own panel,
linked to the app-structure areas.

# Product doc

`PRODUCT.md` (Korean) says what the app is: its core values, screens,
features, limits, representative scenes and copy tone. Read it before
building a feature, writing store text or release notes, or making
screenshots, and work from it rather than from memory. A commit that changes
a screen, a feature, a limit or the tone updates `PRODUCT.md` in the same
commit. When it and the code disagree, the code is right and the doc is fixed.

# One feature, one name, nothing left behind

`hub/app/FEATURES.md` (Korean, generated from `scripts/features.json` by
`node scripts/features.mjs`) lists every feature once: its name, its copy key,
what it does, its code, and what it replaced. Before adding a button, mode or
tab, find the line that already does the job and extend it, reusing its name
and copy key; add a line only when nothing fits. When a feature replaces
another, the same commit deletes the old screen code, its strings in all
fourteen languages, its guide entry, its ledger line and the doc lines about
it — no switch that keeps both. Only server routes that published old app
builds still call stay, listed under 옛 앱 전용 with the version that lets them
go. Docs (`PRODUCT.md`, `hub/app/STRUCTURE.md`, `hub/app/QUIZ.md`, `hub/STATE.md`,
role files) describe the code as it is now; history goes to `hub/chat/log/`.
`npm run check:features` (CI `languages`) fails on a stale ledger, a copy key
no code reads any more, a new string identical to another key's, or new dead
code (`scripts/leftovers.mjs`).

# Scope, cross-tab asks, old code

A feature often lives in several tabs, and a change made in one chat silently
misses the others. Before changing a feature, run `node scripts/scope.mjs
<file|feature id|copy key>`: it lists every tab and screen the code reaches
(imports followed up to the first screen of another area, API callers, users
of a changed copy key) and functions of the same name defined elsewhere — a
second copy of the same logic that the change will not reach. The ledger's
쓰는 탭 column shows the same per feature. After the change, run
`node scripts/asks.mjs apply --from <tab> --base <start commit> --what "…"`:
each other tab reached gets a request to check its screens and answer
(`hub/chat/ASKS.md`); a one-way notice is not enough. The SessionStart hook
shows open requests, `/take N` answers that tab's first, and the Stop hook
blocks a chat whose change reaches another tab without requests.
When new code replaces old code, delete the old in the same commit; when that
is not yours to decide, `asks.mjs delete` puts the question to the user, and
the chat asks with AskUserQuestion. Never leave both running unasked. The log
entry carries `- 옛 것: …`, and `scripts/leftovers.mjs --check` (Stop hook, CI)
fails on newly dead files or exports; the 2026-11-09 backlog is the baseline
`scripts/leftovers.json`, which only shrinks.

# Hub layout

`hub/` keeps three things apart: `hub/chat/` runs the chats (tabs, handoff
notes, log, asks), `hub/work/` holds the work to do (roles, inbox, reports,
drafts, feedback), `hub/app/` describes the app (features, structure, quiz,
ads, data map, models, costs). Only `STATE.md`, `RULES.md` and `README.md`
stay at the top.
