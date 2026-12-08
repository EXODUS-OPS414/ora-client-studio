# Hero — creative direction correction (review branch, not in PR #1)

Branch `claude/hero-review-r3`. Awaiting final visual approval. Not merged, not deployed.

| Preview | |
| --- | --- |
| [`compare-frame06-vs-revised.jpg`](compare-frame06-vs-revised.jpg) | Frame 06 above, revised hero below (1440) |
| [`desktop-1440.jpg`](desktop-1440.jpg) | Desktop 1440 × 900, 2× |
| [`desktop-1920.jpg`](desktop-1920.jpg) | Desktop 1920 × 1080 |
| [`mobile-iphone13-hero.jpg`](mobile-iphone13-hero.jpg) | iPhone 13, hero down to the start of the intake |

## What changed

- Headline: "The vision is yours. / The process is ours."
- Right side: the headline, one line on the service, *Begin your project*, and a quieter *Explore our studio*.
- Holiday greeting restored with "Merry" in Frame 06's position and type, at 80% opacity so it stays behind the headline, Rick and the CTA. The reference is now "Luke 2:10", matching the quoted verse.
- Frame 06's lower bar returns, carrying the intake's three chapters: *I Your Vision · II Your Preferences · III Let's Connect*.
  - Tracked caps, champagne italic numerals, 2px champagne rules between items.
  - A quiet footer to the hero, not a link bar.
  - On phones it becomes a compact three-column row, with each title on two even lines at 12px.
- "Featuring Renrick Palmer" now also shows on phones. It sits bottom-left of the photograph, clear of Rick, in the italic display face at 60% cream.
- Greeting 16 → 18px and scripture 16 → 17.5px on desktop, still lower right and above the stage bar. Phones: 16.5 / 16px.
- Nav *About us* links to `/explore#about`. That page isn't built yet, so the link shows the not-found page until it is.

## Greeting settings

There are four optional `StudioSetting` fields in `base44/entities/StudioSetting.jsonc`:

- `seasonal_note_enabled`
- `seasonal_note_greeting`
- `seasonal_note_reference`
- `seasonal_note_verse`

Once deployed, they're editable in the Base44 data dashboard:

- **Never set:** a field keeps the default text in `src/features/intake/content.js`.
- **Set to empty:** the field stays empty.

The page reads them on the server (`src/lib/seasonal-fns.js`, route loader on `/`), so a disabled greeting is never sent and never flashes. The read gives up after 1.5 s and falls back to the defaults. Only the four seasonal fields are returned.

**Not yet applied:** the schema change takes effect only with `base44 deploy`, which waits for your approval.

## Unchanged

Intake logic, validation, uploads, lead submission, server handlers and notifications.

## Checks on this branch

- Browser tests: 62/62
- Unit tests: 25/25, including 5 new ones for the greeting settings
- axe WCAG 2.1 AA: 0 violations
- Lint: clean
