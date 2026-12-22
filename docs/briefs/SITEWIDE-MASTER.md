# ORA COLLECTIVE STUDIOS — Sitewide design, navigation and client experience
## Master implementation prompt

Work in the existing ORA Base44 app. Implement in unpublished preview, verify, repair and present the result. This supersedes earlier desktop-only scope limits and includes the earlier services brief. Reconcile work already done. Never create a second copy of a working feature. The approved current desktop homepage is the visual reference. Extend its light, architectural, editorial character across the entire customer journey. A client should recognize ORA from landing through project updates and know the next useful action on every screen.

## RUN ORDER

Complete passes 0–6 in sequence. Proceed through safe work without asking for routine approvals. At each pass save a recoverable checkpoint where supported, record what changed, run the relevant tests and fix regressions before expanding the change. If context or credits run short, leave a concise handoff with last verified pass, changed files, unresolved issues and next test. Resume from that state without regenerating completed screens.

Do not publish, merge, change domains, send live messages, charge, schedule real meetings or create production test records. Verify preview isolation including automations and outgoing integrations. Mock side effects if preview shares live services. Do not alter credentials, permissions, data models, pricing, business rules or automation triggers as part of the visual migration. If a necessary repair requires one of those changes, identify the exact blocker, propose a separate minimal fix and continue independent work. Preserve unrelated edits.

---

## 0 — READ THE CURRENT APP BEFORE EDITING

Identify the current version and recovery method. Inspect the actual rendered desktop homepage at 1440 × 900 including the approximately 1440 × 754 hero, the open menu, everything below the fold and the footer. Capture a baseline at 390 × 844 too. If screenshots are unavailable, use code and computed values where available and explicitly flag visual verification pending. Do not reconstruct the homepage from this brief. The current approved desktop version wins over stale screenshots, default templates and older copy. If Base44 has newer work than the repository, preserve it.

Trace the router, layouts, shared controls, theme, auth branches and existing server handlers. Inspect `src/routes/index.jsx`, `StudioDesktopHero`, `LandingHero`, `StudioGlimpse`, `LandingFooter`, `src/index.css`, `src/design/tokens.css`, `IntakeExperience`, `useIntake`, `content.js`, `schema`, the chapter components, `ReviewPanel`, `Confirmation` and the login and project views. Follow moved files and imports. Inspect dialogs, portals, redirects, transactional templates and links generated outside the main navigation.

Make two working tables before changing anything.

- Screen | URL or state | roles | entry points | current visual issues | keep, restyle, rewire, consolidate or blocked | test.
- Visible control | actual handler or href | expected result | route or state | data passed | Back behavior | failure recovery.

Include footer, QR, legacy bookmarks, message links, empty and error states. Record baseline test failures. Do not assume a page exists because an old prompt mentioned it.

Known starting points to verify:

- The desktop hero uses a real studio image with live type. Older code switches to a different campaign below 1200px. Inspect both, especially 1199px.
- Explore and both service links previously shared `EXPLORE_STUDIO_HREF`. Trace each separately. Do not replace every `#studio` occurrence.
- Font loading was scoped to the home route. The intake used dark `--ora-*` tokens while global components used a different palette. A single body background change will leave dark panels or invisible text.
- The public `#studio` anchor and restricted `/studio` dashboard have different audiences. Keep them separate.
- Project submission already exists. Trace a draft from entry to the exact payload, validation, record, confirmation, communication and staff view before touching that path.

---

## 1 — EXTRACT THE HOMEPAGE DESIGN SYSTEM

Freeze the approved desktop composition. Preserve the ORA lockup, open spaces inside the mark, room photograph, garments, lighting, crop, wall text placement, line breaks, link positions and first-screen height. Reuse original assets and existing overlay treatments. Keep all clickable labels as real HTML. No additional graphics, generated rooms, people, filters, feature strips, holiday copy or baked-in navigation. Where click destinations are wrong, change wiring only. Keep intentional seasonal settings available without automatically displaying old campaigns.

Measure the actual header margins, logo dimensions, letter spacing, arrow size, underline, menu lines, link spacing, headline weights and colors. Extract those into shared components and CSS variables. Preserve the home-specific position math inside its stage. Inner pages use normal flow and grids. Reuse the same logo, arrow drawing, Menu control, link behavior and typography. Use inverse ink on light surfaces. Compare before and after with fonts loaded at the same viewport. If extracting a component shifts the hero, keep its positioning wrapper and share only the inner control.

Use these defaults where the homepage supplies no equivalent. Map them to semantic roles once.

- Canvas warm ivory `#F6F4ED`. Secondary plane limestone `#EAE6DD`. Input surface `#FFFEFA`. Ink `#211A15`. Supporting copy `#5B534A`. Quiet separator `#CDC6BA`. Essential control boundary `#766D62`. Focus `#704322`. Error `#902F26`. Success `#315B40`. Test actual combinations including opacity.
- Read the token syntax before implementation. Existing Tailwind variables using `hsl(var(...)/alpha)` need HSL channel values. Convert the palette there or use dedicated hex variables outside that adapter. Do not insert hex into an HSL wrapper. Map surface, text, raised, panel, field, border, link, disabled, placeholder and status roles together. Inspect hard-coded utility classes, inline color, SVG strokes, autofill, loading skeletons, toasts, date pickers, dropdowns and portaled dialogs. Give portals the same scoped theme. Prevent a dark flash on initial render. Leave external provider screens alone.
- Display type uses Cormorant Garamond real regular and italic. Body, controls, numbers and form labels use Inter. Load in a shared layout so direct route entry works. Keep approved hero sizes. Inside pages use h1 `clamp(44px,6vw,88px)` at 1.02 line height, h2 `clamp(32px,4vw,56px)` at 1.08, body 16–18px at 1.55, interface text 14–16px and short uppercase labels 12–13px with measured tracking. Keep body lines around 55–65 characters. Use italics for a short emphasis, never entire instructions.
- Center content up to 1320px with padding-inline `clamp(20px,4vw,60px)`. Use 12 columns desktop, 8 tablet and 4 phone. Align shared edges and use deliberate asymmetry, e.g. a five-column title and seven-column explanation. Use a 4/8/12/16/24/32/48/64/96 spacing scale. Use 72–112px between editorial sections on desktop and 40–64px on phones. Keep form groups tighter. Use 1px rules, square edges and a few purposeful material details. Avoid floating cards, pill navigation, thick borders, glass, glow, decorative gradients, oversized numbers and black page backgrounds.
- Borrow warmth from the wood, concrete and textiles in the real studio. Use a single relevant detail crop where resolution supports it. Preserve approved garment and logo details. If the crop would be soft or repetitive, use typography and space. Do not repeat the full room on every page. ORA is an apparel design and production studio serving organizations and brands. Avoid storefront conventions, carts and product pricing.
- Build reusable `PublicHeader`, `MenuDialog`, `ServiceLink`, `ActionLink`, `FormField`, `StepProgress`, `StatusMessage` and `Footer` equivalents by adapting existing components. Use a text link with the homepage diagonal arrow for navigation. Use a clearly visible forward action for Continue, a left arrow for Back and an explicit verb for submission. Reserve a solid espresso button with ivory text for high-commitment actions when needed. Retain familiar operational controls in dense workspaces. Each step has one primary next action.
- Maintain the light theme across loading, success, error and empty states. Hover can underline or move the arrow 2px over 150–200ms. Provide the same emphasis on keyboard focus. Respect reduced motion. No scroll hijacking.

---

## 2 — CONNECT THE NAVIGATION ONCE

Create one shared source for public destinations and one for the two service definitions. Each definition has a stable key, current display name, short homepage description, examples, detail destination and intake intent. Derive header, menu, service links, footer, chooser and relevant messages from it. Use the router's existing conventions, including TanStack route generation if still present. Prefer current equivalent URLs. Use the paths below where missing. Keep old inbound URLs working with aliases or redirects that preserve valid query and hash state. Never hand-edit generated route trees.

Approved control → behavior:

- ORA lockup → home. On home return to the top without losing the draft.
- Start a Project ↗ → project chooser at `/#begin`, or resume the active project intake with a clear option to change. No marketing detour.
- Menu → light, full-height editorial navigation. Include Home, Services with Branded Apparel and Custom Apparel beneath it, Our Process, About the Studio, Start a Project and the account action. Use current approved equivalents if renamed. Do not crowd the closed header with these links.
- Explore our services ↗ → `/services`, the comparison.
- Branded Apparel → `/services/branded-apparel`. Custom Apparel → `/services/custom-apparel`. Give each its own href. Make the name, description and arrow one link, with no nested targets.
- Our Process → `/process`. About the Studio → `/about`. Retain `/#studio` as a valid public destination. Do not route public studio information to admin.
- Account → Sign in at `/login` for guests, My projects at `/projects` for clients, Studio at `/studio` for authorized admins. Reuse actual auth guards and loading state. Keep account access visible without forcing a login to inquire.
- Footer → reuse the same destinations, current verified contact method and existing policy links. Preserve legitimate utility actions. Remove obsolete Essential/Signature collection labels, seasonal captions and previous campaign CTAs from active public paths. Keep historical records and legitimate project names intact.

Use links for destinations and buttons for state changes. Preserve open-in-new-tab behavior for links. Mark current navigation accurately. In the menu trap focus, lock background scroll, support Escape and Close and restore focus on dismissal. On navigation close first and focus the destination heading. Avoid an unconditional `onClose` handler pulling focus back to Menu. Restore scrolling on resize and unmount. Handle browser Back, deep links, refresh, anchor offsets and repeated clicks. Ensure direct entry does not depend on visiting home first. Update titles, descriptions, social previews and browser theme colors where stale. Keep private routes out of public navigation and search indexing.

---

## 3 — BUILD THE REMAINING VIEWS

### Home below the hero
Continue on warm ivory with the same outer margins. Remove any abrupt dark band between the room and the intake. Give `#begin` a visible heading and a logical focus target. Avoid a second homepage or a duplicate full services comparison. Retain a concise studio introduction at `#studio` and a quiet footer. Ensure skipped or hidden content cannot trap keyboard focus.

### Tablet and phone homepage
Use the approved desktop identity across sizes. If a newer approved small-screen layout exists, preserve it and align controls. Otherwise retire the visible legacy portrait campaign. From 768–1199px use a light header and a wide, undistorted studio image. Place the title on the wall only if it fits clear of the rack and machines. Otherwise use live type on ivory immediately adjacent to the photograph. Below 768px use a compact logo and Menu row, preserve a visible Start a Project action, then show the studio and “Ideation to Creation.” with the same regular/italic distinction. Keep Explore our services and both labeled service links in natural reading order. If the header crowds at 320px, move Start a Project beside the title, never hide it only inside Menu. Prefer a full-width natural-ratio image over a tall crop that loses the studio. Use responsive sources and dimensions so only the needed image loads. Keep one accessible H1 and one intake instance. Avoid duplicate IDs and hidden downloads.

### Services
Open with “How would you like to start?” Use two aligned editorial columns separated by space or a single rule. Stack them on phones. Put each action next to its explanation. Reuse exact approved homepage descriptions where present.

- Branded Apparel — “Start with an existing garment. Personalize it with your branding.” Explain that ORA sources premade pieces and adds the client's artwork. Examples include embroidered staff polos, printed event shirts and branded caps.
- Custom Apparel — “Start with an original concept. Develop it to your specifications.” Explain that ORA develops the garment itself. Examples include a hoodie with a specific fit or a uniform with purpose-built pockets.

Each title links to its detail page. Offer “Not sure which is right for you?” beneath both paths. Never classify the service by organization type.

### Service details
Use the same layout for both. Begin with the service name, one clear sentence, one contextual start action and a relevant existing image or open space. Follow with three short sections covering best fit, how it works and what clients can bring. Finish with the same start action and one discreet crossover link.

- **Branded Apparel.** “We source existing garments and apply your logo or artwork.” Explain selection of garment, color and quantity, decoration and placement, approval and production. State that an idea or reference can start the conversation. CTA “Start a Branded Apparel Project”. Crossover “Need a different fit or construction? Explore Custom Apparel.”
- **Custom Apparel.** “We develop an original garment around your fit, fabric and construction requirements.” Explain concept, specifications, material sourcing, sampling as needed, approval and production coordination. A sketch, reference, tech pack or sample is useful. Never require all four. CTA “Start a Custom Apparel Project”. Crossover “Adding artwork to an existing piece? Explore Branded Apparel.”

### Our Process
Use a vertical sequence with short aligned labels and plain explanations. Walk through one polo example in parallel. Branded selects an existing polo and confirms embroidery. Custom develops the pattern, materials and fit. Identify where ORA needs client input, what is reviewed and what unlocks the next step using actual business rules. Separate an inquiry from an order and an estimate from approval. Finish with Start a Project.

### About the Studio
Explain ORA's role in design, sourcing, development and production coordination for businesses, organizations and brands. Use the existing approved story and verified contact details. Do not imply the studio illustration proves equipment ownership. Avoid invented testimonials, guarantees, minimums, lead times or capabilities.

### Sign-in, recovery and account
Use one narrow form on the shared canvas. Preserve authentication providers, reset flows, errors and safe return destinations. Explain why sign-in is useful. After authentication return to the requested authorized project or the correct role landing page. Never discard an active inquiry or expose a different client's record. Keep a route back to the public site.

### My projects and project detail
Use a compact list with project name/reference, plain-language stage, last meaningful update and next action. On mobile stack these in the same order. For an empty list offer Start a Project. Separate loading, empty, access denied and unavailable states. On detail put “What happens next” near the top. Show who is expected to act. Link directly to the outstanding request, proof, quote, booking or message when supported. Preserve existing files, history and reorders. Show “No action needed” only when verified. Keep staff-only notes and qualification internal.

### Remaining surfaces
Inventory all existing consultation, booking, request, proof, quote, payment, order, policy, error, not-found and access screens. Apply the same header, canvas, type, action vocabulary and recovery patterns to each owned surface. Keep hosted external handoffs intact. For staff-only workspaces reuse the light palette, readable labels and focus states where safe. Preserve dense tables, kanban interactions, filters, saved views, settings, operational status colors and permissions. Do not put a public hero or marketing menu inside the staff interface. Do not invent missing modules just to complete this list.

---

## 4 — MAKE PROJECT ENTRY CONTINUOUS

Use the existing `IntakeExperience`, `begin()`, `useIntake`, validation and submission handler. Keep a single source of draft state. Use a validated optional service intent such as `/?service=branded#begin`, `/?service=custom#begin` or `/?service=guide#begin`. Preserve QR and existing supported parameters. Unknown values fall back to the chooser. Never put personal details or upload URLs in navigation parameters. Apply intent once after hydration and draft restoration. Do not reset state from a render effect on each edit.

General entry asks “What are you looking to create?” with the two service names, definitions and examples. Include Help me choose and Reorder a previous project as quieter links. Service detail CTAs skip this choice. Show the selected path and a Change action. When a saved draft conflicts, offer Resume or Start a different project before replacing it.

Help me choose asks “Could we start with a garment that's already made?”

- “Yes, I need my design added.” Recommend Branded Apparel.
- “I need a different fit, material or construction.” Recommend Custom Apparel.
- “I'm still exploring.” Continue through existing guidance. Accept a short idea or a reference with current validation.

Explain the recommendation in one sentence and allow correction. No forced consultation. If both services are needed, let the client describe the second need in existing notes without making them submit twice.

Separate service approach from purpose. Preserve existing `project_type` values including uniforms, merchandise, brand_development, custom_garment, sample_development, reorder and guidance. Keep application keys unchanged. A fashion brand can print blanks and a school can develop a new fit. Ask “What is this for?” only when needed. Reuse the current Vision, Preferences and Connect logic where present. Never ask the same question twice under a different label.

- Branded prioritizes category, quantity or estimate, garment color, artwork readiness, placement, decoration and timing. Offer guidance when decoration is undecided.
- Custom prioritizes idea or development stage, garment type, fit, fabric, sample needs, quantity and timing. Skip beginner questions when specifications are complete.
- Reorder uses the existing reference/lookup and identifies what changed. Verify ownership before showing prior information. Never silently copy old prices or dates.
- Keep the opening inquiry short, aiming for 60–90 seconds for a simple case. Reuse existing contact capture and prefill permitted values. No budget question. Allow uncertainty wherever currently supported. Use persistent labels, helpful examples, explicit optional labels and mobile-friendly input types. Validate on Continue and after correction. Focus the first issue and keep all valid answers.
- Preserve manual service selections and remove only obsolete automatic suggestions on path changes. Keep chosen items visible. Retain common answers and compatible files. Exclude incompatible hidden values from validation and payload. Warn before losing substantive work. Back from review goes to the edited section and returns to review without replaying the entire form.
- Respect current autosave, older draft conversion, private file handling, size/count/type limits and idempotency key. Handle disabled storage without crashing. Show file progress, remove, retry and failure. Prevent Continue where a required transfer is unfinished. Never claim a local file survived refresh unless it did. Do not broaden sensitive data retained in browser storage.
- Review shows approach, purpose, garments, quantities, timing, files, contact and editable details. Use an existing supported field for approach and verify it survives server validation and reaches staff. If only details can carry it, format one labeled line at payload construction, preserve client text and enforce length limits. Do not let a generated label satisfy an idea-description requirement. If safe persistence is impossible, flag the gap. Never overwrite `project_type`.
- Submit once through the existing handler. Disable repeat clicks while pending, preserve the same idempotency key on retries and reconcile uncertain responses. Clear the completed draft only after confirmed save. Start another project generates a fresh draft and key. A network timeout must not be reported as a definite failure or invite duplicate submissions.

---

## 5 — VERIFY COMMUNICATION AND OPERATIONS

Trace every existing customer-facing event from source action through saved state, staff visibility, any notification and the destination reached by the recipient. Record event, trigger, audience, channel, template, link, actual status, duplicate protection and recovery owner. Reuse existing automations. Change customer-facing labels and broken destinations at their source. Do not rename stored enums or rewrite historical messages. Preserve opt-outs, contact preferences, consent, rate limits and manual review.

- Submission saved → display returned `project_code`, what ORA will review and the next supported action. Only mention an email being sent when `email_status` indicates sent. For failed confirmation use “Your project is saved. Keep this reference for your records.” Offer the existing verified contact or retry path. Never resubmit the project to retry an email. For phone-only inquiries avoid inbox instructions and unsupported promises.
- Missing details → staff sees only unresolved items. Open the existing composer with a draft the staff member can review. Link the client to the correct authorized response. After a reply refresh the outstanding items and status. Preserve the conversation and avoid requesting information already provided.
- Consultation → show verified availability with date, timezone and duration. Recheck the slot when confirming. On conflict offer refreshed times. If the calendar is unreadable, state that times cannot be confirmed and offer the existing manual scheduling path. Never infer availability or claim a booking before confirmation.
- Approval, quote, payment and production events where supported → use the correct project and current version. Distinguish received, awaiting approval, approved, paid and in production. Derive status from authoritative records. Never infer payment from a return URL. Preserve existing review and confirmation requirements.
- All messages → use one clear action, correct service name and project reference where appropriate. Avoid exposing private files or internal notes. Test expired links, already-completed requests and logged-out recipients. Preserve valid access checks through login. Give a safe way back to My projects or verified help. Never promise timing or a channel the system cannot deliver.

---

## 6 — VERIFY THE RESULT AND STOP BEFORE RELEASE

Run the existing build, lint and unit suites. Inspect package scripts before running end-to-end tests. Use isolated fixtures and mock integrations only. Where present use injected upload and submit handlers in `useIntake`. Check intake, workflow, scenarios, qualification, communication, calendar and consultation tests. Add focused regression tests for new routing and state behavior. Do not weaken assertions to make tests pass.

### Visual acceptance

- Inspect 320, 375, 390, 768, 1024, 1199, 1200, 1280, 1440 and 1920px widths. Include phone landscape, short laptop heights, a visible mobile keyboard and 200% zoom. Check direct load and navigation, including slow fonts and failed images. Compare desktop before/after at identical dimensions with a transparent overlay. Fix shifted logo, headline, service arrows or crop. No unintended black sections, horizontal scroll, clipped labels, hidden actions or stale portrait.
- Test keyboard order, skip link, focus visibility, Escape, dialog focus return, reduced motion, semantic headings, screen reader labels, status announcements, error associations and 44px minimum touch targets. Aim for at least 4.5:1 normal text, 3:1 large text and 3:1 essential control contrast. Check over the actual photo. Report any tension with a frozen hero separately.
- Check production build route refreshes, missing assets, console errors, duplicate requests, layout shifts, broken anchors and both themes if an intentional theme setting exists. Do not preload the hero across the whole app.

### Functional acceptance — record expected and observed result for every case

1. Click every header, menu, footer and home action by mouse and keyboard. Explore compares. Each apparel link opens its own detail. Both contextual starts skip the chooser.
2. Complete staff polos, a brand printing stock shirts and a school developing original uniforms. Verify approach and purpose separately in review, test payload and staff view.
3. Complete an idea-only inquiry and a reference-only inquiry, try guidance without booking and verify a reorder.
4. Switch service mid-draft, use Back, edit review, refresh and return from sign-in. Verify common answers remain and incompatible fields stay out of submission.
5. Test a failed upload, duplicate click, timeout, retry and saved project with failed email. Confirm one record, one reference and no repeated notification.
6. Follow a test request through client reply and staff update. Check unavailable calendar, taken slot and successful simulated booking.
7. Verify guest, client and admin navigation. Confirm private data is unavailable to another client using isolated test accounts. Check expired links and old QR, `#studio` and `#begin` paths.
8. Verify existing downstream workflows with fixtures where present. Flag any unavailable integration, missing permissions or inaccessible role as unverified.

Return a concise review package with preview links, before/after desktop, phone and tablet views, open menu, service comparison, both details, chooser, intake, confirmation and project screens using fictitious data. Include route and CTA map, communication findings, changed files, tests passed/failed/unverified, remaining release blockers and rollback steps. If screenshots or execution are unavailable, give exact manual reproduction steps and do not claim those checks passed. Fix reproducible defects within scope, rerun affected checks and stop in unpublished preview.
