# Intake landing (`/`): readiness report, round 3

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
| Three-chapter intake, validation, uploads, submission | ✅ Unchanged this round; 65/65 browser checks, 31/31 unit tests |
| Seasonal greeting on/off from settings | ✅ Built and verified, including first page load and backend failures (§3). Needs `base44 deploy` for the new fields |
| About us link | ✅ Goes to the "Inside ORA" section on this page until `/explore` exists |
| Accessibility (axe, WCAG 2.1 AA) | ✅ 0 violations, desktop and mobile |
| Production build | ✅ Succeeds; no server-only code in the browser bundle |
| Phone-only leads saved | ⚠️ Code ready; needs `base44 deploy` of the `Project` schema |
| Real Base44 test (email and phone leads, anonymous uploads, notifications) | ⛔ Not yet run. **Blocks merge and deploy** |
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

**How it's read.** The `/` route's loader reads the settings on the server, in `src/lib/seasonal-fns.js` and `src/lib/seasonal.server.js`. The greeting is therefore already decided in the first HTML the visitor receives.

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
| Seasonal settings read | `src/lib/seasonal-fns.js`, `src/lib/seasonal.server.js` | Change how the greeting is loaded |
| Intake logic and server | `useIntake.js`, `schema.js`, `intake-fns.js`, `intake.server.js` | Not touched by any visual work in this PR |

## 5. Before merge and deploy

These need the real Base44 app. This environment has no Base44 app ID or login, so none of them can run here.

1. **Deploy the schema to a preview.** Run `base44 deploy` with:
   - `Project.client_email` made optional (for phone-only leads);
   - the four `StudioSetting` seasonal fields.
2. **Email-only lead:** submit from `/` on the preview. Confirm:
   - the project appears in `/studio`;
   - the studio alert email arrives;
   - the client confirmation email arrives.
3. **Phone-only lead:** submit with only a phone number. Confirm:
   - the project saves and appears in `/studio`;
   - the studio alert arrives;
   - no client email is attempted; the reason is logged.
4. **Anonymous upload:** while signed out, attach a JPG or PDF and submit. Confirm:
   - `UploadPrivateFile` accepts it;
   - the file opens from the project in `/studio`;
   - no `intake_file_check` failure is logged.
5. **Notifications:** set the studio notification email in Studio settings if it isn't set already.
6. **Greeting:** in the data dashboard, set `seasonal_note_enabled` to `false`. Reload `/` and confirm there's no greeting and no flash. Then set it back.
7. **Browser suite against the preview:** `npm run test:e2e -- <preview-url>`. Note: this suite stubs uploads and submission, so items 2–4 are the real checks.

## 6. Test results (this round)

| Suite | Command | Result |
| --- | --- | --- |
| Browser end-to-end, desktop and mobile, including axe WCAG 2.1 AA | `npm run test:e2e` (with `npm run dev` running) | **65/65 pass** |
| Unit tests: intake rules, submission handler, seasonal settings | `npm test` | **31/31 pass** |
| Lint | `npm run lint` | Clean |
| Production build | `npm run build` | Succeeds. No intake or seasonal server code in `dist/client` |

## 7. Notes and open items

- **Settings privacy, recommended before launch:** `StudioSetting` is publicly readable (`rls.read` is open). Any visitor can therefore fetch `studio_email` and `default_owner_email` through the Base44 API.
  - This predates this PR.
  - The new greeting read doesn't expose those fields.
  - Fix in a separate change: restrict reads to admins, then move the intake's own settings read (`useStudioSettings` in `IntakeExperience`) to a server function that returns only public fields.
- **Explore and About us:** both go to the "Inside ORA" section (`#studio`) on this page. When the public site at `/explore` is built, change `ABOUT_HREF` and `EXPLORE_STUDIO_HREF` in `content.js` to `/explore#about` and `/explore`.
- **Weight:** Rick's photograph is served lossless (623 KB) and preloaded. A visually identical lossy version would be about 145 KB.
- **Also open:**
  - per-visitor rate limiting before paid traffic;
  - an `og:image` from approved artwork;
  - an SMS path for phone leads (today the studio is alerted by email only).
