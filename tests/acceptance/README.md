# Operational acceptance suite

End-to-end checks of the operational foundation in a real browser, against the **isolated Base44
branch preview** with **Test Data** (`base44_data_env=dev`). They never touch production data.

Accounts: the studio administrator (the app owner) and two unrelated test customers,
`info+client-a@oracollectivestudios.com` and `info+client-b@oracollectivestudios.com`, both
provisioned as ordinary app users. Sign-in uses Base44's one-time sign-in token, so no passwords
are stored. Real emails go only to those two controlled addresses, which arrive in the info@
inbox. Real calendar invitations go on the info@ calendar.

## Running

Needs Playwright with Chromium, Python 3 and a Base44 token that the proxy adds to
`app.base44.com` requests. Each run creates two fresh inquiries, so it can be repeated.

```sh
tests/acceptance/run-all.sh
```

Results are written to `tests/acceptance/.out/results.json` and screenshots to
`tests/acceptance/.out/`. That folder is not committed.

## Phases

| Phase | Who | What it proves |
|---|---|---|
| p0 | clients A and B | Each submits an inquiry while signed in. |
| p1 | admin | Command Centre KPI → queue (search kept in the URL) → project with return context. Review needs an outcome and a next action. The page refreshes, Back returns to the filtered queue, and counts aren't stale. |
| p2 | admin | A hold needs a reason and a resolution. The Blocked queue shows both. Resume returns to the previous stage. |
| p3 | admin | Unsaved quote work survives a reload. Saving a draft, then confirming and sending. Quotes out → the exact quote. |
| p4 | client A (phone), client B | Own projects only. Stage and "Waiting on you". No internal data visible. A double tap on accept is recorded once. B can't open A's project or the Command Centre. |
| p5 | admin, two tabs | Payment, then creative development. A stale second tab is refused and offered "Load latest". A proof upload is internal by default. Sending for approval shares it. |
| p6 | client A (phone) | Asks for artwork changes (needs a note; revision count shown). Board draft survives a reload. A failed save offers retry and posts exactly once. Messages, consultation request, and returning later. |
| p7 | admin | Activity audit. Messages queue → the exact message → handled. Consultation queue → propose times. Deliver revision round 1. |
| p8 | client A (desktop) | Books a consultation (real Google Calendar event with a Meet link). Approves the artwork. |
| p9 | admin, client A | Production gate checklist. Authorization needs explicit confirmation. Every stage through to completion. The client tracker shows completion. |
| p10 | client B, admin (desktop and phone) | Expired session mid-save (draft kept, sign-in link returns). Signed-out deep link → sign-in with return. Invalid links. Keyboard tabs. Phone action bar. |
| p11 | admin | Failed notification (simulated in Test Data by `make-failed-delivery.py`) → Failed queue → Resend once (double click) → delivered. Business state unchanged. |
| p12 | admin, client B (Android) | Whiteboard visibility (internal and shared). Quote changes requested → v2 replaces v1 → accepted. Client A can't see B's notes. |
| p13 | client B (phone), admin | Client upload → Artwork to review → the exact file → needs replacement (note required) → the client sees the note. The Follow-up due KPI matches its queue, and items return to it. |

The sandbox preview runs in development mode, so pages take 10–15 s to become interactive. The
helpers wait for hydration and for the expected content rather than using fixed delays.

## Simulated customer scenario

`scenario-little-harvard.cjs` runs one realistic order end to end on Test Data: "Little Harvard
Academy (SIMULATED)" orders 11 embroidered quarter-zips for $350, using client A's test account.
It books no consultation, so no calendar event is created, and it processes no payment. Besides
pass/fail checks it records **observations** (what the business would have to work around).

```sh
cp tests/acceptance/.out/results.json /tmp/results-backup.json   # the scenario overwrites it
node tests/acceptance/scenario-little-harvard.cjs                 # new project from the intake
node tests/acceptance/scenario-little-harvard.cjs ORA-2026-0042   # resume an existing project at the quote
```

Results and findings: `docs/operations/PRE-LAUNCH-AUDIT.md`, appendix H.
