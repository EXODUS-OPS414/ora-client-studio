# Operational foundation: acceptance results

Branch `claude/ops-foundation` (Base44 branch preview, **Test Data only**). Nothing has been merged
or published. Production data was not used by any test.

- **Accounts.** The studio administrator plus two unrelated test customers (client A and client B,
  plus-addresses of the studio inbox), each signed in as a real app user.
- **Devices.** Desktop at 1440 × 900 and 1280 × 860; iPhone 13; Pixel 7.
- **Suite.** `tests/acceptance/`, run with `tests/acceptance/run-all.sh`. Every run creates two
  fresh inquiries and takes them through the whole lifecycle.

## The two journeys

| Journey | Path | Result |
|---|---|---|
| Admin | Command Centre KPI → queue (filter kept in the URL) → project at the exact item → action with required outcome or reason → project, queues, counts and the client's page all update → Back returns to the same filtered queue | See phases 1, 2, 3, 5, 7, 9, 11, 13 below |
| Customer | Sign in → only their own projects → stage and "Waiting on you" → complete the action (quote, artwork, booking) → creative board → leave and return later, or lose the session or connection, without losing work | See phases 4, 6, 8, 10, 12, 13 below |

## Navigation matrix

Every Command Centre count opens a queue, and every queue item opens the project on the right tab,
scrolled to the item, with a breadcrumb and Back link to that queue.

| From | Opens | Lands on | Verified in |
|---|---|---|---|
| New inquiries | `/studio/queues/new` | Overview | p1 |
| Scope review | `/studio/queues/scope` | Overview | p1 |
| Quotes out | `/studio/queues/quotes_out` | Quotes tab, `#quote-…` | p3 |
| Artwork to review | `/studio/queues/artwork` | Files tab, `#file-…` | p13 |
| Client approvals | `/studio/queues/approvals` | Approvals tab, `#approval-…` | p5 |
| Blocked projects (reason and resolution shown) | `/studio/queues/blocked` | Overview, hold panel | p2 |
| Consultation required | `/studio/queues/consultation` | Communications tab | p7 |
| Follow-up due | `/studio/queues/follow_up` | Overview | p13 |
| Failed notifications (delivery record, Resend) | `/studio/queues/failed` | Communications tab, `#delivery-…` | p11 |
| Client messages | `/studio/queues/messages` | Communications tab, `#message-…` | p7 |
| In production | `/studio/queues/in_production` | Production tab | p9 |
| Client "Waiting on you" | Client project | Approvals tab at the quote or artwork, or Consultation | p4, p6 |
| Client project list "Next step" | Client project | The tab for that step | p4, p8 |
| Unknown queue, project, tab or someone else's project | — | Clear not-found state with a way back; an unknown tab falls back to Overview | p10, p4 |

## Defects found by this testing, and fixed

| Defect | Fix | Verified |
|---|---|---|
| A failed save showed the browser's "Failed to fetch". | Network failures now say "Could not reach the studio. Check your connection and try again; nothing you entered is lost." and offer Try again. | p6, on the preview |
| A client message in the queue opened the Communications tab but not the message. | Queue items carry `#message-…`, and each message has that anchor. | p7, on the preview |

## Results of the final clean run

RESULTS_TABLE

## Real integrations

- **Email.** Every client-facing step sent a real email to the controlled client addresses, and
  each arrived in the studio inbox. The ones seen were: request received, quotation ready, payment
  confirmed, artwork ready (and revision round 1), choose a consultation time, and the calendar
  invitation. The Resend in p11 delivered once from a double click: 2 attempts recorded, and no
  change to the project.
- **Calendar.** Booking created a real Google Calendar event on the studio calendar, with a Meet
  link shown to the client. The client was invited by email.

## Limits and notes

- The sandbox preview runs in development mode. Pages take 10–15 s to become interactive, and a
  signed-out deep link takes about as long to reach sign-in. The published build is compiled and
  won't have that delay. Measure page speed again after publishing.
- Concurrent edits were tested with one administrator in two tabs. There is only one studio
  account, so two different administrators were not tested.
- Each run leaves QA projects, consultations and calendar events in **Test Data and the studio
  calendar**, all named "ORA Test Client A/B" or marked "QA". They are safe to delete. Production is
  untouched apart from the two test customer accounts, because Base44 user accounts are shared
  across data environments.
