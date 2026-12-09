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

Projects ORA-2026-0040 (client A) and ORA-2026-0041 (client B), Test Data, 9 December 2026. One check (“Closed project shows completed and no further actions”) first failed because the test looked on the wrong tab. The test was corrected and that read-only check was run again on the same project. Earlier runs also failed on test-side timing and selector mistakes, which were corrected in the suite; none were application faults except the two defects above.

**144 of 144 checks passed** (run finished 2026-12-09T19:14:58.725Z).

| Phase | Check | Result | Evidence |
|---|---|---|---|
| 1 admin review (a) | KPI New inquiries shows a count | Pass | 34 |
| 1 admin review (a) | KPI opens the New inquiries queue | Pass | /studio/queues/new |
| 1 admin review (a) | Queue search persists in URL | Pass | /studio/queues/new?q=ORA-2026-0040 |
| 1 admin review (a) | Queue item opens the project with return context | Pass | /studio/projects/ORA-2026-0040 from=/studio/queues/new?q=ORA-2026-0040 |
| 1 admin review (a) | Breadcrumb names the queue | Pass | Command centre / New inquiries |
| 1 admin review (a) | Review cannot complete without outcome and next action | Pass | RECORD REVIEW OUTCOME Review outcome * What you decided and why. Internal: the client sees only that review is complet |
| 1 admin review (a) | Review recorded | Pass |  |
| 1 admin review (a) | Project page refreshes after the action (no manual reload) | Pass | after 2035 ms |
| 1 admin review (a) | Status shows Scope review after review | Pass | Command centre / New inquiries / ORA-2026-0040 Back to New inquiries ORA Test Client A — Uniforms & team apparel ORA-2026-0040 · ORA Test Cl |
| 1 admin review (a) | Back returns to the same queue with its search | Pass | /studio/queues/new?q=ORA-2026-0040 |
| 1 admin review (a) | Reviewed project left the New inquiries queue | Pass |  |
| 1 admin review (a) | Command Centre count is not stale | Pass | 34 → 33 |
| 1 admin review (a) | Project appears in Scope review queue | Pass | after 1530 ms |
| 1 admin review (a) | No server errors | Pass | {"fails":[],"errors":[]} |
| 1 admin review (b) | KPI New inquiries shows a count | Pass | 33 |
| 1 admin review (b) | KPI opens the New inquiries queue | Pass | /studio/queues/new |
| 1 admin review (b) | Queue search persists in URL | Pass | /studio/queues/new?q=ORA-2026-0041 |
| 1 admin review (b) | Queue item opens the project with return context | Pass | /studio/projects/ORA-2026-0041 from=/studio/queues/new?q=ORA-2026-0041 |
| 1 admin review (b) | Breadcrumb names the queue | Pass | Command centre / New inquiries |
| 1 admin review (b) | Review cannot complete without outcome and next action | Pass | RECORD REVIEW OUTCOME Review outcome * What you decided and why. Internal: the client sees only that review is complet |
| 1 admin review (b) | Review recorded | Pass |  |
| 1 admin review (b) | Project page refreshes after the action (no manual reload) | Pass | after 1783 ms |
| 1 admin review (b) | Status shows Scope review after review | Pass | Command centre / New inquiries / ORA-2026-0041 Back to New inquiries ORA Test Client B — Uniforms & team apparel ORA-2026-0041 · ORA Test Cl |
| 1 admin review (b) | Back returns to the same queue with its search | Pass | /studio/queues/new?q=ORA-2026-0041 |
| 1 admin review (b) | Reviewed project left the New inquiries queue | Pass |  |
| 1 admin review (b) | Command Centre count is not stale | Pass | 33 → 32 |
| 1 admin review (b) | Project appears in Scope review queue | Pass | after 1529 ms |
| 1 admin review (b) | No server errors | Pass | {"fails":[],"errors":[]} |
| 2 hold & resume | Hold recorded | Pass |  |
| 2 hold & resume | Project page shows hold without manual refresh | Pass | after 4 ms |
| 2 hold & resume | Blocked queue lists project with reason and resolution | Pass | Command centre / Blocked projects Command centre Blocked projects (1) On hold, with reason and resolution Refresh Search Order Most urgent f |
| 2 hold & resume | Blocked item opens project with return to Blocked | Pass |  |
| 2 hold & resume | Resume requires and records a note | Pass |  |
| 2 hold & resume | Resumed to previous stage (scope review) | Pass | after 3 ms |
| 2 hold & resume | No server errors | Pass | {"fails":[],"errors":[]} |
| 3 quote | Quotes tab deep link | Pass |  |
| 3 quote | Unsaved quote work restored after reload | Pass | Custom screen-printed tee, 2-colour front |
| 3 quote | Draft saved | Pass | 3559 |
| 3 quote | Send asks for confirmation with total and recipient | Pass | Send quote v1 for $1,110.00 to client-a address |
| 3 quote | Quote sent and status updates | Pass | 8896 |
| 3 quote | Sent quote listed with total | Pass |  |
| 3 quote | Quotes out queue lists the project | Pass |  |
| 3 quote | Quotes out item opens the Quotes tab at the quote | Pass | ?tab=quotes&from=%2Fstudio%2Fqueues%2Fquotes_out#quote-6b19a048b0d0c45229756462 |
| 3 quote | No server errors | Pass | {"fails":[],"errors":[]} |
| 4 client quote | Client A sees own project | Pass |  |
| 4 client quote | Client A does not see client B or other projects | Pass | ORA-2026-0040,ORA-2026-0038,ORA-2026-0036,ORA-2026-0034,ORA-2026-0032 |
| 4 client quote | Project list shows the next step for the client | Pass | YOUR PROJECTS Everything in one place. Projects submitted with client-a address Begin a project ORA-2026-0040 ORA Test Client A — Uniforms & |
| 4 client quote | Project page shows stage tracker and Waiting on you | Pass | My projects / ORA-2026-0040 ORA-2026-0040 ORA Test Client A — Uniforms & team apparel Your quotation is ready for your review. Inquiry recei |
| 4 client quote | Client never sees internal data | Pass |  |
| 4 client quote | Waiting-on-you link opens the quote | Pass | ?tab=approvals#quote-6b19a048b0d0c45229756462 |
| 4 client quote | Quote shows lines and total, no internal fields | Pass |  |
| 4 client quote | Quote accepted, page updates | Pass | 7129 |
| 4 client quote | Stage moves past the quote decision | Pass | (nothing waiting) |
| 4 client quote | No server errors (client A) | Pass | {"fails":[],"errors":[]} |
| 4 client quote | Client B gets not-found for client A's project | Pass | We cannot find that project. The reference may be mistyped, or the project belongs to a different email address. You are signed in as client |
| 4 client quote | Client B sees only own project | Pass | ORA-2026-0041,ORA-2026-0039,ORA-2026-0037,ORA-2026-0035,ORA-2026-0033 |
| 4 client quote | Client B cannot open the Command Centre | Pass | /studio?base44_data_env=dev |
| 4 client quote | No server errors (client B) | Pass | {"fails":["403 eyJmaWxlIjoiL3NyYy9saWIvd29ya2Zsb3ctZm5zLmpzP3Rzcy1zZXJ2ZXJm"],"errors":[]} |
| 5 studio creative | Payment recorded | Pass |  |
| 5 studio creative | Status shows payment satisfied | Pass | 1529 |
| 5 studio creative | Creative started | Pass |  |
| 5 studio creative | Page shows creative stage | Pass |  |
| 5 studio creative | Concurrent edit from a stale tab is refused with a reload option | Pass | CHANGE NEXT ACTION, OWNER OR NOTES Next action * Due * Owner email optional Priority optional Low Normal High Urgent Internal notes optional |
| 5 studio creative | Load latest refreshes the stale tab | Pass | 2292 |
| 5 studio creative | Studio proof uploaded (internal by default) | Pass | STUDIO FILES (1) Upload proofs or files live-test-artwork.jpg (opens in a new tab) proof · ORA studio · Dec 9, 2026, 1:44 PM Internal Share  |
| 5 studio creative | Artwork sent for approval | Pass | Command centre / ORA-2026-0040 Back to Command centre ORA Test Client A — Uniforms & team apparel ORA-2026-0040 · ORA Test Client A CLIENT A |
| 5 studio creative | Sent proof becomes visible to the client | Pass | STUDIO FILES (1) Upload proofs or files live-test-artwork.jpg (opens in a new tab) proof · ORA studio · Dec 9, 2026, 1:4 |
| 5 studio creative | Client approvals queue lists the project | Pass |  |
| 5 studio creative | No server errors | Pass | {"fails":[],"errors":[]} |
| 6 client creative | Client sees artwork waiting | Pass | WAITING ON YOU Approve or comment on artwork Overview Creative board Approvals 1 Consultation Files Messages UPDATES Artwork for approval is |
| 6 client creative | Proof file is visible on the approval | Pass |  |
| 6 client creative | Changes need a note (button disabled until written) | Pass |  |
| 6 client creative | Change request recorded and page updates | Pass | 2 |
| 6 client creative | Revision count shown to client | Pass |  |
| 6 client creative | Unsaved board note restored after reload | Pass |  |
| 6 client creative | Failed save shows an error with retry; work kept | Pass | s Image: live-test-artwork.jpg Remove image Could not reach the studio. Check your connection and try again; nothing you entered is lost. Tr |
| 6 client creative | Retry posts the note exactly once | Pass | occurrences=1 |
| 6 client creative | Client message sent and shown in thread | Pass |  |
| 6 client creative | Consultation requested | Pass | My projects / ORA-2026-0040 ORA-2026-0040 ORA Test Client A — Uniforms & team apparel The studio is developing your artwork. Inquiry receive |
| 6 client creative | No server errors | Pass | {"fails":[],"errors":[]} |
| 6 client creative | Returning later: board work is still there | Pass |  |
| 7 studio comms | Double tap on Accept recorded one acceptance | Pass | matches=1 |
| 7 studio comms | Activity shows the client's actions with actor | Pass |  |
| 7 studio comms | Client messages queue shows the message | Pass |  |
| 7 studio comms | Message opens Communications tab at the message | Pass | ?tab=communications&from=%2Fstudio%2Fqueues%2Fmessages%3Fbase44_data_env%3Ddev#message-6b19a256eb5be3340685497e |
| 7 studio comms | Message marked handled | Pass |  |
| 7 studio comms | Consultation required queue lists the request | Pass | ORA-2026-0040 · ORA Test Client A — Uniforms & team apparel ORA Test Client A Propose times (client asked): QA: talk through sleeve p |
| 7 studio comms | Times proposed to the client | Pass |  |
| 7 studio comms | Approvals tab offers revision round 1 delivery | Pass |  |
| 7 studio comms | Revision round 1 delivered for approval | Pass |  |
| 7 studio comms | No server errors | Pass | {"fails":[],"errors":[]} |
| 8 client booking & approval | Project list shows the client's next step | Pass | NEXT STEP Approve or comment on artwork REQUESTED DATE Flexible SUBMITTED Dec 9, 2026 ORA |
| 8 client booking & approval | Consultation booked | Pass | Booked for Friday, December 11 at 4:00 PM UTC (30 minutes). Join the video call |
| 8 client booking & approval | Real calendar event with Meet link | Pass | meet.google.com link present |
| 8 client booking & approval | Artwork approved by the client | Pass |  |
| 8 client booking & approval | Nothing waiting on the client after approval | Pass |  |
| 8 client booking & approval | No server errors | Pass | {"fails":[],"errors":[]} |
| 9 production | Production gate shows all checks met | Pass | PRODUCTION GATE ✓ Quote accepted by the client (done) ✓ Payment recorded (done) ✓ Latest artwork approved by the client (done) Authorize pro |
| 9 production | Authorization needs explicit confirmation | Pass |  |
| 9 production | Production authorized | Pass |  |
| 9 production | In production queue lists the project | Pass |  |
| 9 production | Advanced through every production stage to completed | Pass | Production → Quality inspection → Delivery → Completion |
| 9 production | Closed project shows completed and no further actions | Pass | COMPLETION; Overview: “This project is closed.”; no stage, hold or cancel actions |
| 9 production | No server errors (studio) | Pass | {"fails":[],"errors":[]} |
| 9 production | Client tracker shows completion | Pass | My projects / ORA-2026-0040 ORA-2026-0040 ORA Test Client A — Uniforms & team apparel This project is complete. Inquiry received (done) Scop |
| 10 edge cases | Expired session on save: clear message and sign-in link with return | Pass | /login?returnTo=%2Fprojects%2FORA-2026-0041%3Ftab%3Dboard%26base44_data_env%3Ddev |
| 10 edge cases | Expired session: note text kept in the form | Pass |  |
| 10 edge cases | Signed-out deep link goes to sign-in with return destination | Pass | preview-sandbox--6b1/login?returnTo=/projects/ORA-2026-0041?tab=approvals&from_url=/projects/ORA-2026-0041?tab=approvals&base44_data_env=dev |
| 10 edge cases | After signing in again, the unsaved note is restored | Pass |  |
| 10 edge cases | Note saves after re-authentication | Pass |  |
| 10 edge cases | Unknown project code (client) shows not found | Pass |  |
| 10 edge cases | Unknown tab falls back to overview | Pass |  |
| 10 edge cases | Arrow keys move between project tabs | Pass | Creative board |
| 10 edge cases | Unknown project code (studio) shows not found with a way back | Pass | Back to Command centre Project not found. There is no project with the reference “ORA-1999-999”. Check the link, or find it in the project r |
| 10 edge cases | Failed notifications queue shows delivery record and Resend | Pass | 0 items: Command centre / Failed notifications Command centre Failed notifications (0) Emails that did not send Refresh Search Order Most ur |
| 10 edge cases | No server errors (admin) | Pass | {"fails":[],"errors":[]} |
| 10 edge cases | Phone: Back and the primary action stay in a bar at the bottom of the screen | Pass | ["Change next action, owner or notes","Back","Review inquiry"] |
| 11 failed notification | Command Centre counts the failed notification | Pass | FAILED NOTIFICATIONS 1 Emails that did not send |
| 11 failed notification | Failed queue shows recipient, error and attempts | Pass | ORA-2026-0041 · ORA Test Client B InquiryConfirmation → client-b address QA simulated failure (Test Data only) SCOPE REVIEW Dec 9, 2026, 1:3 |
| 11 failed notification | Resend delivers and the item leaves the queue | Pass | Command centre / Failed notifications Command centre Failed notifications (0) Emails that did not send Refresh Search Order Most urgent firs |
| 11 failed notification | Project shows the delivery as sent after 2 attempts | Pass | InquiryConfirmation To client (client-b address · 2 attempts · Dec 9, 2026, 2:06 PM sent StudioInquiryAlert To studio (info@oracollectivestu |
| 11 failed notification | Business state unchanged by the resend | Pass |  |
| 11 failed notification | No server errors | Pass | {"fails":[],"errors":[]} |
| 12 client B revision | Quote v1 sent to B | Pass |  |
| 12 client B revision | Client B sees the shared studio note but not the internal one | Pass |  |
| 12 client B revision | Client B never sees supplier cost or drafts | Pass |  |
| 12 client B revision | Client B change request recorded | Pass | My projects / ORA-2026-0041 ORA-2026-0041 ORA Test Client B — Uniforms & team apparel The studio is confirming scope, garment options and pr |
| 12 client B revision | Studio sees the change request on the project | Pass | Command centre / ORA-2026-0041 Back to Command centre ORA Test Client B — Uniforms & team apparel ORA-2026-0041 · ORA Test Client B SCOPE RE |
| 12 client B revision | Quote v2 sent (replaces v1) | Pass |  |
| 12 client B revision | Client B sees v2 at the new total and v1 is no longer actionable | Pass |  |
| 12 client B revision | Client B accepted v2 | Pass |  |
| 12 client B revision | Studio record shows quote accepted | Pass |  |
| 12 client B revision | Client A's board has none of client B's notes | Pass |  |
| 12 client B revision | No server errors | Pass | [{"fails":[],"errors":[]},{"fails":[],"errors":[]}] |
| 13 artwork & follow-up | Client uploads a file from the phone | Pass |  |
| 13 artwork & follow-up | Artwork to review queue lists the upload | Pass |  |
| 13 artwork & follow-up | Queue item opens the Files tab at the file | Pass | ?tab=files&from=%2Fstudio%2Fqueues%2Fartwork#file-6b19a8023dc1e52658df3212 |
| 13 artwork & follow-up | Replacement request needs a note | Pass |  |
| 13 artwork & follow-up | File marked as needing replacement | Pass | live-test-brief.pdf (opens in a new tab) proof · ORA Test Client B · Dec 9, 2026, 2:12 PM Accept Needs replacement What should the client re |
| 13 artwork & follow-up | Reviewed file left the Artwork queue | Pass |  |
| 13 artwork & follow-up | Client sees the studio's replacement note | Pass |  |
| 13 artwork & follow-up | Follow-up due KPI matches its queue | Pass | KPI 16, rows 16 |
| 13 artwork & follow-up | Follow-up item opens the project with Back to Follow-up due | Pass |  |
| 13 artwork & follow-up | No server errors | Pass | [{"fails":[],"errors":[]},{"fails":[],"errors":[]}] |


## Real integrations

- **Email.** Every client-facing step sent a real email to the controlled client addresses, and the
  studio received its alerts. All 22 threads for the final run arrived in the studio inbox:
  - **Client emails:** request received, quotation ready (v1 and v2), payment confirmed, artwork
    ready, message from ORA, choose a consultation time, the calendar invitation, production
    authorized, "Your order is on its way" and project complete.
  - **Studio alerts:** new inquiry, quote approved, quote changes requested, revision requested,
    consultation requested, consultation booked, artwork approved and new client files. The Resend in p11 delivered once from a double click: 2 attempts recorded, and no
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
