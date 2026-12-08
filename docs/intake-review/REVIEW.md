# Intake landing (`/`): readiness report, round 4 (security and launch preparation)

PR #1 · branch `claude/new-chat-129r5a` · **Hero design approved. Not merged, not deployed.** Merge and deploy wait for the real Base44 checks in §5.

**Previews** are in [`previews/`](previews/):
- [`compare-frame06-vs-hero.jpg`](previews/compare-frame06-vs-hero.jpg): Figma Frame 06 above, the approved hero below.
- [`hero-desktop-1440.jpg`](previews/hero-desktop-1440.jpg), [`hero-desktop-1920.jpg`](previews/hero-desktop-1920.jpg) and [`hero-mobile-iphone13.jpg`](previews/hero-mobile-iphone13.jpg).
- `desktop-*` and `mobile-*`: every step of the intake, captured by the browser test run.

**Test results:** [`previews/e2e-results.json`](previews/e2e-results.json).

## 1. Readiness at a glance

| Area | Status |
| --- | --- |
| Hero design (Frame 06) | ✅ Approved; preserved as approved |
| Three-chapter intake, validation, uploads, submission | ✅ Intake logic unchanged; 65/65 browser checks, 44/44 unit tests |
| Private studio settings (`StudioSetting`) | ✅ **Admin-only in production since 2026-12-08** (DEPLOYMENT-PLAN §8). Public pages get an allowlist through the server (§8). |
| Submission rate limiting | ✅ 5 per 15 min and 20 per 24 h per visitor IP, on all three public forms (§8). Needs deploy |
| Seasonal greeting on/off from settings | ✅ Built and verified, including first page load and backend failures (§3). Needs `base44 deploy` for the new fields |
| About us link | ✅ Goes to the "Inside ORA" section on this page until `/explore` exists |
| Accessibility (axe, WCAG 2.1 AA) | ✅ 0 violations, desktop and mobile |
| Production build | ✅ Succeeds; no server-only code in the browser bundle |
| Phone-only leads saved | ⚠️ Code ready; needs `base44 deploy` of the `Project` schema |
| Deployment plan | ✅ Verified against the live app (read-only) and backed up privately: [`DEPLOYMENT-PLAN.md`](DEPLOYMENT-PLAN.md). **Not executed**; each step needs your approval |
| Emails to people who aren't app users | ⛔ Need a verified custom domain on the app; none is connected (DEPLOYMENT-PLAN §4) |
| Real Base44 test (email and phone leads, anonymous uploads, notifications) | ⛔ Script ready (`tests/live/live-verify.cjs`); not run. **Blocks merge and deploy** |
| Signed-in `/studio` workspace | ✅ Unchanged |

## 2. The approved hero

Frame 06 (node 46:2) is the visual authority, and the Figma file was not modified.

- **Unchanged from Frame 06:** Rick's original photograph, edge matte and lighting, the atelier set, the ORA lock-up, and the type: Cormorant Garamond, Inter, and Instrument Serif for the greeting.
- **Headline:** "The vision is yours. / The process is ours." It uses Frame 06's staggered pair: an indented lead line over a larger key line. "Ideation to Creation." is saved for the public homepage.
- **Right side:**
  - one line on what ORA does;
  - **Begin your project**, using Frame 06's underline and champagne arrow;
  - a quieter *Explore our studio* link.
- **Lower bar:** Frame 06's collection-bar treatment, carrying the intake's three chapters: *I Your Vision · II Your Preferences · III Let's Connect*. It has 2px champagne rules between items. On phones, each title is set on two even lines.
- **Credit:** "Featuring Renrick Palmer", bottom left of the photograph on desktop and on phones.
- **Seasonal greeting:** "Merry Christmas and Happy New Year!" followed by Luke 2:10, *"Do not be afraid. I bring you good news that will cause great joy for all the people."*
  - It sits lower right on desktop, above the stage bar, at 80% opacity so it stays behind the headline.
  - Sizes: 18px greeting and 17.5px scripture on desktop; 16.5px and 16px on phones.
- **Navigation:** *About us · Sign in / My projects · Start a project*.

## 3. Seasonal greeting settings

**Where to edit.** `StudioSetting` has four new optional fields in `base44/entities/StudioSetting.jsonc`. Once deployed, they're editable in the Base44 data dashboard. In the table, "never set" means the field is missing from the record.

| Field | Never set | Example |
| --- | --- | --- |
| `seasonal_note_enabled` | Shown (`true`) | `false` hides the greeting |
| `seasonal_note_greeting` | "Merry Christmas and Happy New Year!" | Any text; shown in capitals |
| `seasonal_note_reference` | "Luke 2:10" | Empty text shows no reference |
| `seasonal_note_verse` | The approved Luke 2:10 wording | Typed quotation marks are removed; the page adds its own |

**How it's read.** The `/` route's loader reads the settings on the server, in `src/lib/public-settings-fns.js` and `src/lib/public-settings.server.js`. The greeting is therefore already decided in the first HTML the visitor receives.

**What it returns.** Only the four seasonal fields, never the rest of `StudioSetting`. When the greeting is off, it sends no greeting text at all.

**Verified on the real server-rendering path,** with each backend scenario swapped in for one run and the real code restored afterwards:

| Backend | First HTML | In the browser | Page time (dev) |
| --- | --- | --- | --- |
| Greeting switched off | No greeting, no greeting text | Never appears, not even briefly | 0.04 s |
| Switched on, text edited | The edited text | Edited text | 0.05 s |
| Base44 error | Approved default | Approved default; no error page | 0.05 s |
| Base44 never answers | Approved default after the 1 s timeout | Approved default | 1.04 s |
| No Base44 app configured (this environment) | Approved default | Approved default | — |

If the settings request itself fails during in-app navigation, the loader also falls back to the default.

**Automated checks:**
- Unit tests cover the field rules and the five backend cases.
- A browser check confirms the first HTML and the hydrated page agree, which rules out a flash.

**Not yet applied to production.** The new fields take effect only after `base44 deploy`, which waits for your approval. Until then, the page shows the approved default greeting.

## 4. Design stays separate from function

| Layer | Files | Edit here to… |
| --- | --- | --- |
| Tokens | `src/design/tokens.css` → `ora-*` Tailwind utilities | Change colour, type, size, tracking, radii or motion |
| Figma assets | `src/assets/ora/` | Swap artwork |
| Presentational components | `src/components/landing/*` (props only) | Re-lay out a screen |
| Copy | `src/features/intake/content.js` | Change words, options or the default greeting |
| Public settings read | `src/lib/public-settings-fns.js`, `src/lib/public-settings.server.js` | Change which settings visitors may see |
| Intake logic and server | `useIntake.js`, `schema.js`, `intake-fns.js`, `intake.server.js` | Not touched by any visual work in this PR |

## 5. Before merge and deploy

See [`DEPLOYMENT-PLAN.md`](DEPLOYMENT-PLAN.md):
- the exact target app and its live version;
- what is isolated (test data: records only) and what is not (entity schemas and access rules are shared and apply live);
- the backup;
- the launch path: Test Data on, import this branch, test in preview with test data, merge, publish from the editor;
- rollback;
- the live verification (`tests/live/live-verify.cjs`).

Merge and deploy stay blocked until that verification passes.

## 6. Test results (this round)

| Suite | Command | Result |
| --- | --- | --- |
| Browser end-to-end, desktop and mobile, including axe WCAG 2.1 AA | `npm run test:e2e` (with `npm run dev` running) | **65/65 pass** |
| Unit tests: intake rules, submission handler, public settings, security regression, rate limiting | `npm test` | **44/44 pass** |
| Lint | `npm run lint` | Clean |
| Production build | `npm run build` | Succeeds. No intake, settings or rate-limit server code in `dist/client`; only the admin settings page reads `StudioSetting` directly |

## 7. Notes and open items

- **Explore and About us:** both go to the "Inside ORA" section (`#studio`) on this page. When the public site at `/explore` is built, change `ABOUT_HREF` and `EXPLORE_STUDIO_HREF` in `content.js` to `/explore#about` and `/explore`.
- **Weight:** Rick's photograph is served lossless (623 KB) and preloaded. A visually identical lossy version would be about 145 KB.
- **Also open:**
  - per-visitor rate limiting before paid traffic;
  - an `og:image` from approved artwork;
  - an SMS path for phone leads (today the studio is alerted by email only).

## 8. Security (round 4)

### Private studio settings
**Finding.** `StudioSetting` was readable by anyone (`rls.read: {}`). Any visitor could therefore fetch `studio_email` and `default_owner_email` through the Base44 API. It was the only entity with public read; the other 14 are admin-only already.

**Every place that reads it:**

| Reader | Who | Before | Now |
| --- | --- | --- | --- |
| `useStudioSettings` (on `/` and `/begin`) | Anonymous visitors | Read the whole record from the browser | Calls `getPublicSettings`, which returns only `intake_open` and `intake_closed_message` |
| Greeting loader on `/` | Anonymous visitors | Read the record as the visitor | Calls the same `getPublicSettings`, which returns only the four seasonal values |
| `loadSettings` in the intake and order handlers and studio functions | Server, service role | Unchanged | Unchanged |
| `/studio/settings` page | Signed-in admins | Reads from the browser | Unchanged (admin read is allowed) |
| `studioUpdateSettings` | Admins (`requireAdmin`) | Unchanged | Unchanged; partial update, so the greeting fields survive a save |

**Fix:**
- `rls.read` is now admin-only. Base44 refuses anonymous and non-admin reads.
- `getPublicSettings` reads with the service role and copies out an explicit allowlist, in `src/lib/public-settings.server.js`. Nothing else in the record is returned.

**Regression tests,** in `tests/unit/intake.test.mjs`, under *security*:
- the access rule must stay admin-only;
- the public function never returns either address, whatever the record holds;
- no browser code may read `StudioSetting` except the admin page;
- the server function must go through the allowlist.

I checked that the tests catch the insecure version: with the public read rule restored and a browser read added, the suite fails.

**Live check:** `tests/live/live-verify.cjs` requests `StudioSetting`, `SubmissionThrottle`, `Project`, `ProjectFile` and `ClientProfile` with no token. Each must be refused, and the page HTML must carry neither address.

### Submission rate limiting
**Coverage.** All three public submission functions: `/` intake (`submitLandingIntake`), `/begin` (`submitInquiry`) and `/order` (`submitOrder`). Each calls `guardSubmission` before anything else.

**Limits:**
- 5 submissions in any 15 minutes, and 20 in any 24 hours, per visitor IP.
- Over the limit, the form gets HTTP 429 with `Retry-After` and a polite message, and keeps the visitor's answers.

**How it works:**
- Hosted Workers get no KV or rate-limit bindings, so attempts are recorded in a new admin-only entity, `SubmissionThrottle`.
- Only a SHA-256 hash of the IP is stored.
- The IP is taken only from `cf-connecting-ip`, which Cloudflare sets; Base44's own Worker code uses the same header. `x-forwarded-for` is ignored because a visitor can forge it.

**Fails open.** If the IP header is missing or Base44 errors, the submission goes through and a warning is logged. A broken limiter must never lose a genuine lead.

**Still to confirm live:**
- `SubmissionThrottle` rows show **different** hashes from two different networks. If every row has the same hash, the platform is hiding real IPs; the limit would then apply site-wide and must be adjusted before ads.
- Anonymous **uploads** go straight from the browser to Base44's `UploadPrivateFile`, which this app can't rate-limit. Uploaded files are only attached to a project through the guarded submit.
