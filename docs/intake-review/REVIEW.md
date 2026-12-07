# Intake landing (`/`) — first review

Branch: `claude/ora-intake-landing-246xxa` · Not deployed · Not merged into `main`.

Previews: [`previews/`](previews/) (desktop 1440×900 and iPhone 13, rendered at 2×). Machine-readable test results: [`previews/e2e-results.json`](previews/e2e-results.json).

## 1. Assessment before building

| Source | What I found | How it shaped the build |
| --- | --- | --- |
| GitHub repo | Base44 app on TanStack Start. `/` held a single-page **order form**, `/begin` a 4-step **guided intake**, and a signed-in **studio workspace** at `/studio`. Brand: cream `#F2EBDD`, charcoal `#252525`, Instrument Serif + Plus Jakarta Sans, square corners, the cream ORA logo PNG. | Kept every route working. The order form moved from `/` to `/order`, unchanged. The landing reuses the approved logo file as-is, plus the approved lines "Every creation begins with an idea.", "Tell us what you envision. We'll guide you through the rest." and "The vision is yours. The process is ours." |
| Base44 | Entities (`Project`, `ProjectFile`, `ProjectLineItem`, `ProjectActivity`, `StudioTask`, `AutomationLog`, `StudioSetting`), email templates (`InquiryConfirmation`, `StudioInquiryAlert`), private uploads via `UploadPrivateFile`, signed URLs, and studio settings (response hours, intake open/closed). | Reused all of these. No new entities, integrations or templates. |
| Figma | The Figma connector is signed in, but no file link exists in the repo or the conversation, and the connector can't list files. | **Not inspected.** The visuals follow the brand system already in the repo. All visual values sit in one token file, so aligning with Figma is a token edit (see §3). **Please share the ORA Figma file link.** |

## 2. What's implemented

**Opening.** A cinematic hero on a near-black "ink" surface with a slow projector light and film grain, both CSS-only. The hook animates word by word without needing JavaScript. A framed "title card" shows the ORA artwork. There are two actions: **Begin your project** (scrolls to the intake and focuses Chapter I) and **Explore our studio**. A contents strip lists the three chapters.

**Three chapters** on a cream "paper" surface. Desktop has a sticky chapter rail; mobile has a segmented progress bar and a sticky action bar.

1. **Your Vision**: project type (6 tiles), garments (multi-select; "Not sure yet" is exclusive), approximate quantity (minimums start at 20, as the studio already enforces), development stage.
2. **Your Preferences**: involvement level (the studio's 3 existing options), optional artwork/mockup uploads (up to 6 files, 15 MB each, stored privately), optional details.
3. **Let's Connect**: name, plus one **email or phone** field that detects which was entered. A review panel with Edit links precedes submission.

There is **no budget question** anywhere, and no pricing, supplier matching or tracking.

**Speed.** The minimum path is about 10 interactions: 4 taps, Continue, 1 tap, Continue, name, contact, Send. That fits the 60–90 second target. The server records `intake_seconds` on each project, so the real completion time can be measured once it's live.

**Validation** runs on both sides from a single shared schema (`src/features/intake/schema.js`):
- **In the browser:** errors appear per chapter, focus moves to the first problem, and errors clear as the visitor answers.
- **On the server:** zod enums for every choice, length limits, the email/phone rule and a file-count limit. Unknown fields such as a budget are dropped.

**Backend submission** goes through the `submitLandingIntake` server function (`src/lib/intake-fns.js` → `src/lib/intake.server.js`). It creates:
- the `Project`, with project code, owner, next action and a due date from the studio's response hours
- line items per garment
- `ProjectFile` records in the artwork review queue
- a client-visible activity entry
- a high-priority `StudioTask`

Submissions are idempotent: a retry returns the original project.

**Secure uploads:**
- Files go to Base44 **private** storage and are never public URLs.
- An allowlist is enforced in the browser *and* on the server: PNG, JPG, WEBP, PDF, AI, EPS, PSD. **SVG is excluded** because it can carry script.
- The server reads each stored file's first bytes through a 2-minute signed URL. It refuses files whose bytes don't match their type, files over 15 MB, and file references already attached to another project.

**Lead notifications:**
- The `StudioInquiryAlert` email goes to the studio for every lead, email or phone.
- The `InquiryConfirmation` email goes to the client when they gave an email.
- Every send is written to `AutomationLog`, and a failure is surfaced on the confirmation screen.

**Confirmation** shows a thank-you, the project reference and "what happens next" (with the studio's real response hours). It offers "Create an account to follow along" (email leads only) and "Explore our studio".

**Resilience:**
- The draft saves to the device and restores after a reload.
- A failed submission keeps every answer.
- The "intake paused" studio setting is respected.
- Bots are filtered by a honeypot field and a minimum completion time of 6 seconds.

**Accessibility:**
- Native radio/checkbox inputs inside `fieldset`/`legend`, so arrow keys and screen readers work.
- Visible focus rings, a skip link, at least 44px touch targets, `prefers-reduced-motion` honoured, and focus management on chapter change and on confirmation.
- The axe WCAG 2.1 AA scan passes with zero violations on desktop and mobile.

## 3. Design is separate from functionality

| Layer | Files | Change it to… |
| --- | --- | --- |
| **Tokens** | `src/design/tokens.css` → `ora-*` Tailwind utilities (`tailwind.config.js`) | Restyle colour, type, spacing and motion. Maps 1:1 to Figma variables. |
| **Presentational components** | `src/components/landing/*` (props only; no data or business rules) | Re-lay out or redesign any screen. |
| **Content** | `src/features/intake/content.js` | Edit copy and options. Labels are free to change; `value`s are stored data. |
| **Logic** | `src/features/intake/useIntake.js`, `schema.js`, `IntakeExperience.jsx` (wiring) | Usually untouched by a redesign. |
| **Server** | `src/lib/intake-fns.js` (RPC), `src/lib/intake.server.js`, `src/lib/studio-core.server.js` | Untouched by a redesign. |

## 4. Test results

| Suite | Command | Result |
| --- | --- | --- |
| Unit: rules + server handler (against an in-memory Base44 stand-in) | `npm test` | **20/20 pass** |
| End-to-end browser: desktop + mobile, full flow, validation, keyboard, uploads, draft restore, error and success, axe | `npm run test:e2e` (with `npm run dev` running) | **62/62 pass** |
| Lint | `npm run lint` | Clean |
| Production build | `npm run build` | Succeeds. None of the new intake server code (file-signature checks, service-role writes) appears in the browser bundle. |
| Existing routes | `/order`, `/begin` | Render with no page errors |

The server unit tests cover:
- email and phone leads, including which emails are sent
- honeypot and too-fast bots
- intake closed (423)
- duplicate retry
- a file whose bytes don't match its type
- a file reference claimed twice
- storage unreachable (the file is attached and the gap logged)
- email provider failure
- no studio email configured

## 5. Not yet verified — needs the live Base44 app

This container has no Base44 credentials, so the real backend was not called. In the browser tests, the private upload and the server-function call were intercepted: the request payload was asserted and the responses were simulated. Before launch, on a Base44 preview:

1. **Deploy the entity change**: `client_email` is no longer *required* on `Project`, so phone-only leads can be saved (`base44 deploy`).
2. Submit one email lead and one phone lead. Confirm both emails arrive and the project appears in the studio workspace.
3. Upload a real file as an anonymous visitor. Confirm `UploadPrivateFile` allows anonymous callers (the existing intake already relies on this) and that the server byte check reports `verified` (nothing logged as `intake_file_check`).
4. Set the studio notification address in Studio settings if it isn't already set.

## 6. Still missing / decisions for you

- **Figma file link**, so I can compare against the approved frames and sync tokens.
- **`/studio` route conflict.** `/studio` is currently the signed-in studio workspace. "Explore our studio" therefore points at a short studio section on the landing page (`EXPLORE_STUDIO_HREF` in `content.js`, a one-line change). When the public studio homepage is built, the workspace will need a new path (for example `/workspace`) or the homepage a different one. That's your call.
- **Phone leads** get the studio alert but no automatic SMS; Base44 has no SMS integration in use here.
- **Rate limiting** beyond the honeypot and timing check, such as per-IP throttling. Recommended before paid traffic.
- **Social share image** (`og:image`): needs approved artwork.
- **Not built, as instructed:** the full `/studio` homepage, AI pricing, supplier matching, customer tracking.

## 7. Other changes in this branch

- `/` → the new landing; the previous order form → `/order`, unchanged, and linked from the landing footer.
- Shared server helpers moved verbatim from `server-fns.js` to `studio-core.server.js`, so the build keeps them out of the browser. Behaviour is unchanged and the build verifies it.
- `eslint.config.js` now lints `.mjs`/`.cjs` test files; `package.json` gains `test` and `test:e2e` scripts. No new dependencies.
- Network for this cloud session: a personal environment `ora-client-studio` allowing `base44.app` and `media.base44.com`, so previews load the real ORA logo.
