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
BASE44_BRANCH_ID=<branch id of the imported claude/ops-corrective branch> tests/acceptance/run-all.sh
```

Without `BASE44_BRANCH_ID` the helpers use the frozen `claude/ops-foundation` branch (76fec5c),
whose screens differ from the corrective release.

Running again: leave at least 10 minutes between runs, or the intake returns the previous run's
projects as duplicates (p0 fails if it does). The submission limits also apply on Test Data: 5
inquiries per visitor address in 15 minutes and 6 per email in 24 hours, and each run sends 2. A
single phase can be re-run on its own (`node p11-resend.cjs`) once p0 has written `.out/codes.json`;
p11 needs `python3 make-failed-delivery.py` first.

Results are written to `tests/acceptance/.out/results.json` and screenshots to
`tests/acceptance/.out/`. That folder is not committed.

## Phases

| Phase | Who | What it proves |
|---|---|---|
| p0 | clients A and B | Each submits an inquiry while signed in: an organization, 11 quarter-zips (typed count), embroidery, pickup. The review shows all four. |
| p1 | admin | Command Centre KPI → queue (search kept in the URL) → project with return context. Review needs an outcome and a next action. The page refreshes, Back returns to the filtered queue, and counts aren't stale. |
| p2 | admin | A hold needs a reason and a resolution. The Blocked queue shows both. Resume returns to the previous stage. |
| p3 | admin | The LHA quote: 11 pieces as one $350 package, no derived discount, $175 deposit, internal costs with a 38.9% projected margin. Unsaved work survives a reload. Quotes out → the exact quote. |
| p4 | client A (phone), client B | Own projects only. Stage and "Waiting on you". No internal data visible. A double tap on accept is recorded once. B can't open A's project or the Command Centre. |
| p5 | admin, two tabs | The $175 deposit on the ledger (a repeat of the same amount and reference is stopped), then creative development. A stale second tab is refused and offered "Load latest". A proof upload is internal by default. Sending for approval shares it. |
| p6 | client A (phone) | Asks for artwork changes (needs a note; revision count shown). Board draft survives a reload. A failed save offers retry and posts exactly once. Messages, consultation request, and returning later. |
| p7 | admin | Activity audit. Messages queue → the exact message → handled. Consultation queue → propose times. Deliver revision round 1. |
| p8 | client A (desktop) | Books a consultation (real Google Calendar event with a Meet link). Approves the artwork. |
| p9 | admin, client A | Production gate. Authorization needs explicit confirmation. Inspection checklist. Release is refused while $175 is due; the balance is recorded; pickup scheduled. The client sees the pickup and "paid in full" and confirms collection, which completes the project. |
| p10 | client B, admin (desktop and phone) | Expired session mid-save (draft kept, sign-in link returns). Signed-out deep link → sign-in with return. Invalid links. Keyboard tabs. Phone action bar. |
| p11 | admin | Failed notification (simulated in Test Data by `make-failed-delivery.py`) → Failed queue → Resend once (double click) → delivered. Business state unchanged. |
| p12 | admin, client B (Android) | Whiteboard visibility: sharing a note asks for confirmation naming the client and project. Quote changes requested → v2 replaces v1 → accepted. Client A can't see B's notes. |
| p13 | client B (phone), admin | Client upload → Artwork to review → the exact file → needs replacement (note required) → the client sees the note. The Follow-up due KPI matches its queue, and items return to it. |

The sandbox preview runs in development mode, so pages take 10–15 s to become interactive. The
helpers wait for hydration and for the expected content rather than using fixed delays.
| p14 | client B (phone), signed out | Client B can't open A's project, the studio or any internal or project note; B's own page has no cost, margin or supplier data. A signed-out email link keeps its tab and `#payment` through sign-in. |
| p15 | client A (phone) | Portal navigation on a phone. Payment card ($350, paid in full) and delivery card. Reports a problem after delivery. Reorders the completed project: a new project at inquiry stage, quoted afresh. |
| p16 | admin (desktop and phone) | Payments due, Late or at risk and Open issues open their queues. Finance report. Register archive filter. Automations retry wording. Payments tab on a phone. |

The twelve release scenarios also run at server level, on every `npm test`, in
`tests/unit/scenarios.test.mjs`.
