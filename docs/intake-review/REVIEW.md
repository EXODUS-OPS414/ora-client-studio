# Intake landing (`/`) — readiness report, round 2

PR #1 · branch `claude/new-chat-129r5a` · **Not merged, not deployed.** Both wait for your approval.

Previews: [`previews/`](previews/) — desktop 1440 × 900 and iPhone 13, rendered at 2×. Start with
[`compare-frame06-vs-hero.jpg`](previews/compare-frame06-vs-hero.jpg) (Figma above, build below).
Test results: [`previews/e2e-results.json`](previews/e2e-results.json).

## 1. Readiness at a glance

| Area | Status |
| --- | --- |
| Visual design aligned to Frame 06 | ✅ Done — awaiting your review |
| Three-chapter intake, validation, uploads, submission | ✅ Unchanged and passing (62/62 browser checks, 20/20 unit tests) |
| Accessibility (axe, WCAG 2.1 AA) | ✅ 0 violations, desktop and mobile |
| Phone-only leads saved | ⚠️ Code ready; needs `base44 deploy` of the `Project` schema |
| Real Base44 test (emails, uploads, studio workspace) | ⛔ Not possible from this environment — no Base44 credentials |
| `/studio` route conflict | ❓ Needs your decision (see §5) |

## 2. Figma sources and how each was used

File: *ORA Collective Studios — Visual Master V1 · Homepage & Fast Intake*. Read through the Figma API; nothing in the file was changed.

| Frame | Role | Used for |
| --- | --- | --- |
| **06 · ORA HOLIDAY HERO / CINEMATIC BACKGROUND POLISH V3** (46:2) | Primary visual authority | The hero composition, palette, type, logo lock-up, nav, CTA and lower bar. All design tokens. |
| 03 · QUICK INTAKE / Desktop 1100 (3:48) | Layout context only | Two-panel structure, "01 / 03" step count with champagne progress, espresso fields, champagne CTA, tracked labels. |
| 04 · QUICK INTAKE / Mobile 390 (3:70) | Layout context only | Single column, full-width CTA, "Designed for a 60–90 second intake" note. |
| 01, 02, 05 | Historical | Not used. |

Frames 03 and 04's *contact-first* form structure was **not** reproduced; the three-chapter intake replaces it.

## 3. What changed in this round (presentation only)

**Hero — Frame 06, preserved.**
- **Layers from Figma, at Frame 06's exact positions:** the atelier set (74:7) and **Rick's original photograph** (46:30). The photo is lossless, at its original 1024 × 1536 pixels, with the designer's edge matte (46:29) as its alpha mask. On top of it:
  - Frame 06's reversible exposure and colour adjustments, as CSS filters;
  - the key, negative-fill and floor-bounce light (46:31–33);
  - the contact shadows (46:25–27);
  - the 7% soft-light "Light-Bearers" mark (46:23).
- **Logo lock-up:** the official ORA logo, the hairline divider, and "Collective Studios" exported from Figma as SVG.
- **Type:** Cormorant Garamond italic for the staggered headline (Frame 06's lead line then a larger key line) and Inter for the tracked caps.
- **Champagne details:** the underline CTA with Figma's own arrow, and the lower bar split by champagne rules, which here lists the three chapters ahead.
- **Credit:** "Featuring Renrick Palmer".
- **Differences from Frame 06:**
  - The intake's own copy and actions: "Every creation begins with an idea.", *Begin your project*, *Explore our studio*.
  - The holiday elements (lights, elf, greeting and scripture) are left out of the intake page.
- **Not reproduced:** the five "BACKGROUND FINISH" light passes (46:172–176). They sit beneath the opaque atelier photograph in Figma, so they are not visible in the approved render.
- **Mobile:** the set is reframed around Rick (a CSS focal-point crop of the same 1440 × 907 composition), with the headline set over a fade to espresso.

**Intake — its own presentation, same house.**
- **Desktop:** Frame 03's two panels.
  - *Left brand panel:* the kicker "Your idea. Our process.", the chapter list (italic numerals, champagne active rule, completed chapters revisitable), a window onto the atelier from Frame 06, and "Ideation to creation".
  - *Right panel:* "01 / 03" with champagne progress, a Cormorant chapter title, numbered questions, espresso option tiles that turn champagne when chosen, and tracked champagne field labels.
- **Phones:** Frame 04's single column, with a sticky full-width champagne Continue button and the 60–90 second note.
- **Confirmation, studio section and footer** restyled to match. The studio section uses the atelier photograph as a dimmed backdrop.

**Behaviour: unchanged.** No edits to `useIntake.js`, `schema.js`, the server functions or the tests. `IntakeExperience.jsx` only gained class names and props for the new panels.

## 4. Design stays separate from function

| Layer | Files | Edit here to… |
| --- | --- | --- |
| Tokens | `src/design/tokens.css` (each value noted with its Figma hex and node) → `ora-*` Tailwind utilities | Change colour, type, size, tracking, radii, motion. |
| Figma assets | `src/assets/ora/` (atelier, Rick, edge matte, logo, wordmark, Light-Bearers mark) | Swap artwork. |
| Presentational components | `src/components/landing/*` (props only) | Re-lay out a screen. |
| Copy | `src/features/intake/content.js` | Change words and options (option `value`s are stored data). |
| Logic / server | `useIntake.js`, `schema.js`, `intake-fns.js`, `intake.server.js` | Untouched by visual work. |

## 5. Backend and deployment blockers

1. **Phone-only leads** — `Project.client_email` is no longer required in `base44/entities/Project.jsonc`, but Base44 only applies that on deploy. Until `base44 deploy` runs, a lead that gives only a phone number fails to save. The same change also unblocks phone-only orders on `/order`, which already accepts them. I checked the studio code: for a phone-only project, client emails are skipped with a logged reason, and the project can't be claimed by a signed-in account (ownership is matched by email). Nothing breaks.
2. **Real Base44 test** — this environment has no Base44 CLI login or app credentials, so the live backend has never been called. The browser test stubs the upload and submission calls and asserts the exact payload. On a Base44 preview, after deploying:
   - submit one email lead and one phone lead, and confirm both studio alerts plus the client confirmation arrive and the projects appear in the studio workspace;
   - upload a real file as a signed-out visitor, and confirm `UploadPrivateFile` allows it and nothing is logged as `intake_file_check`;
   - set the studio notification email in Studio settings if it isn't set.
3. **Secure artwork uploads** — implemented and covered by tests: an allowlist in the browser and on the server (no SVG), private storage, a server check of each file's leading bytes and size, and refusal of a file reference already attached to another project. Only the live check in item 2 remains.
4. **`/studio` route conflict** — `/studio` is the signed-in studio workspace, so "Explore our studio" points to the studio section on this page (`#studio`). **Recommendation:** when the public studio homepage is approved, move the workspace to `/workspace`, keeping a redirect from `/studio/*` for staff bookmarks. The links in studio alert emails need updating at the same time. The other way round (public page at a new path) needs no migration. Your call — nothing is changed until you choose.

## 6. Test results (this round)

| Suite | Command | Result |
| --- | --- | --- |
| Browser end-to-end, desktop + mobile, incl. axe WCAG 2.1 AA | `npm run test:e2e` (with `npm run dev` running) | **62/62 pass** |
| Unit: rules + server handler | `npm test` | **20/20 pass** |
| Lint | `npm run lint` | Clean |
| Production build | `npm run build` | Succeeds; no intake server code in `dist/client` |

## 7. Notes and open items

- **Weight:** Rick's photograph is served lossless (623 KB) so his pixels are exactly the approved original, and the route preloads it. A visually identical lossy version would be about 145 KB — say if you'd prefer it.
- **Fonts:** Cormorant Garamond and Inter load from Google Fonts on `/` only.
- **Nav:** Frame 06's *Services* and *About us* pages don't exist yet, so the hero nav reads *Explore our studio · Sign in / My projects · Start a project*.
- **Still open:** per-visitor rate limiting before paid traffic; an `og:image` from approved artwork; an SMS path for phone leads (the studio is alerted by email today).
- **Environment:** this cloud environment now allows `s3-alpha-sig.figma.com` (Figma's original-image host) and holds a read-only Figma token for `api.figma.com`.
