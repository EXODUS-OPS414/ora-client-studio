# Sitewide design pass — public surfaces (passes 1–3)

Branch: `sitewide-design-update` · unpublished preview only · no data model, pricing, business
rule or automation changes · nothing published.

## What this pass covers

The approved desktop homepage composition is untouched. Its **navigation and service wiring** now
come from one shared source, and the public pages it points to exist for the first time.

Completed:

- **Pass 1 — shared public design system.** Light editorial tokens (`src/design/public.css`, mapped
  as `pub-*` in `tailwind.config.js`): warm ivory canvas, limestone plane, ink, supporting copy,
  separators, focus, error and success. Cormorant Garamond display + Inter interface type, loaded in
  the root document so a direct link to any page renders in the right face. Shared controls:
  diagonal arrow, text action link, menu, header, footer, page intro, editorial section.
- **Pass 2 — navigation from one source.** `src/components/public/navigation.js` holds the two
  service definitions (name, approved homepage description, examples, detail route, start action)
  and every public destination. The menu, header, footer, services comparison, both detail pages
  and the homepage hero all read from it. The menu is a light, full-height editorial panel with
  Services → Branded Apparel / Custom Apparel, Our Process, About the Studio, Start a Project and
  the account action; it locks background scroll, closes on Escape, returns focus to the trigger
  only when dismissed (never after a navigation), and releases scroll on unmount.
- **Pass 3 — the remaining public views.** `/services` (comparison), `/services/branded-apparel`,
  `/services/custom-apparel`, `/process`, `/about`, and the sign-in frame restyled onto the shared
  canvas with a route back to the public site.

## Route and control map

| Control | Behaviour |
| --- | --- |
| ORA lockup | home (`/`) |
| Menu | light full-height panel: Home, Services, Our Process, About the Studio, Start a Project, account, Close |
| Start a Project ↗ | `/#begin` (desktop hero scrolls the live intake) |
| Explore our services ↗ | `/services` |
| Branded Apparel | `/services/branded-apparel` |
| Custom Apparel | `/services/custom-apparel` |
| Our Process | `/process` |
| About the Studio | `/about` |
| Account | `/login` (guest) · `/projects` (client) · `/studio` (admin) |
| Footer | the same destinations + Message the studio (verified contact form) |
| Service detail CTA | `/#begin` (see deferred item 1) |

`#studio` remains a valid public destination (the homepage studio section, linked from the intake
and the footer). `/studio` stays the restricted staff workspace and is never linked from public
navigation.

## Changed files

New: `src/design/public.css`, `src/components/public/{navigation.js,Arrow.jsx,ActionLink.jsx,MenuButton.jsx,PublicHeader.jsx,PublicFooter.jsx,PublicShell.jsx,PageIntro.jsx,Section.jsx,ServiceColumn.jsx,services-content.js,ServiceDetail.jsx,process-content.js,MessageStudio.jsx}`,
`src/routes/{services.index.jsx,services.branded-apparel.jsx,services.custom-apparel.jsx,process.jsx,about.jsx}`,
`tests/unit/navigation.test.mjs`.

Edited: `src/index.css` (token import), `tailwind.config.js` (`pub` colours), `src/routes/__root.jsx`
(fonts), `src/routes/index.jsx` (hero wiring, footer, title), `src/components/landing/StudioDesktopHero.jsx`
(two service routes, shared menu), `src/components/landing/LandingHero.jsx` (menu + service links
below 1200px, Start a Project never hidden), `src/components/auth/AuthLayout.jsx` (public canvas),
`src/components/portal/PortalShell.jsx` (interface type), `package.json` (test list).

## Verification

- Initial HTML returns 200 for `/`, `/services`, `/services/branded-apparel`, `/process`, `/about`.
  `/login` is client-rendered by design (`ssr: false`).
- Unit suite: 237 pass, 3 fail — all three are the pre-existing claim-link/privacy assertions in
  `workflow.test.mjs` and `scenarios.test.mjs`, in code this pass did not touch.
- New `tests/unit/navigation.test.mjs`: 4 pass (distinct service routes, approved destinations,
  approved wording, role-based account action).

Not verified (no browser/screenshot tool available here): rendered layout at 320/375/390/768/1024/
1199/1200/1280/1440/1920, the desktop before/after overlay, the open menu, focus order, and contrast
over the hero photograph. Reproduce manually by opening `/`, `/services`, `/services/branded-apparel`,
`/services/custom-apparel`, `/process`, `/about`, `/login` at those widths, opening Menu with the
keyboard (Tab → Enter), pressing Escape, and tabbing through each page.

## Deferred (next passes)

1. **Pass 4 — continuous project entry.** `?service=branded|custom|guide` intent, a garment-first
   chooser, Resume vs Start a different project, and service detail CTAs that skip the chooser.
   Deferred because it needs an "approach" value the intake currently cannot store without touching
   the submission payload or data model, which this pass was scoped out of.
2. **Pass 5 — communication and operations audit.** Event-by-event trace of submission, missing
   details, consultation, quote/approval/payment and message links.
3. **Homepage below the hero.** The intake still runs on the dark espresso tokens; moving it onto
   the ivory canvas is the largest remaining visual piece and belongs with pass 4, since the two
   touch the same components.
4. **Client portal detail pass.** `/projects` and `/projects/:code` already lead with stage and a
   "Waiting on you" block; the deeper typographic pass is still open.

## Rollback

Revert this branch's files to the last commit, or delete the five new route files and
`src/components/public/` and `src/design/public.css`, then restore `src/routes/index.jsx`,
`src/components/landing/StudioDesktopHero.jsx`, `src/components/landing/LandingHero.jsx`,
`src/components/auth/AuthLayout.jsx` and `src/components/portal/PortalShell.jsx` from version history.
