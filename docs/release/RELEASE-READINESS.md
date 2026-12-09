# Release readiness: corrective release

Branch `claude/ops-corrective`, cut from the tested foundation at 76fec5c. Nothing has been merged
or published. Production records, test data, calendar events and customer accounts are untouched.
The frozen branches (`claude/ops-foundation` and its Base44 branch) are unchanged.

**Status of this report: draft.** Server-level verification is complete. The browser run on the
Base44 Test Data preview has not happened yet, because it needs a Base44 branch import, and an
import applies the entity additions to the live app (see §8). Sections marked *pending* are
filled in after that run.

## 1. Recommendation

**NO-GO today; GO is in reach.** Every audit blocker has a code fix with automated evidence, but
four things stand between this branch and a real paying customer:

1. The browser acceptance run on the Test Data preview (desktop and phone, admin and customer).
2. The sender DNS records (held for your approval). Without them, client email can land in spam.
3. The legacy-project migration steps in §8, done on the day of release.
4. Your final approval to merge and publish.

If the browser run passes and you approve the DNS records, the recommendation becomes GO.

## 2. Audit findings and what changed

| # | Finding (audit at 7e21dd8) | Resolution | Evidence |
|---|---|---|---|
| B1 | The whiteboard could show a note to every client, and a typed project code attached a note to a project. | Notes are private by default. Sharing asks for confirmation naming the exact recipient and project. The typed-code field is gone. Clients see only notes whose sharing was confirmed. Legacy shared notes stay hidden until someone re-confirms them. | Unit: "legacy notes matched only by a typed project code never reach the client". Browser: p12, p14 *(pending)* |
| B2 | A project was linked to whoever signed in with the same email, without proof that they own it. | A project joins a portal account only with proof: a signed-in submission from that address, a single-use claim link sent to it (stored hashed, valid 30 days, refused for any other account), or a studio attestation with a reason. Client commands check ownership on the server. | Unit: claim link, expired claim, wrong account, unconfirmed client cannot act; scenario 11 |
| B3 | There was no payment ledger, so the studio could not tell what was paid or block an unpaid release. | A payment ledger records deposits, payments, refunds, credits and voids, each with a reference and audit history. It blocks repeated references and refunds larger than what was received. Shipping, pickup and completion are refused while a balance is due. Net terms need explicit approval. | Unit: "payments and release" (4 tests); scenarios 1, 5, 6, 9 |
| B4 | The intake couldn't take real orders: minimum 20 pieces, ranges only, no organization, decoration, delivery or date. | Exact count from 1 piece, or "Not sure yet". Individual or organization (with its name). The new garment list. Decoration. Shipping or pickup. Optional requested date. Still about 60–90 s, mostly taps, no budget question. | Unit: 9 intake tests, LHA intake; browser p0 *(pending)* |
| B5 | Decisions were outstanding. | Your six decisions are implemented (§3) or held exactly as instructed (DNS, sign-in link). | This report |
| — | Assignment created a duplicate on every repeat. | `ensureAssignment` reads both SDK result shapes. | Unit regression test |
| — | Automations "Retry" re-sent an inquiry confirmation, whatever had failed. | Retry resends the exact stored message, once. The old function is removed. | Code; browser p11, p16 *(pending)* |
| — | Email links lost their `#anchor` through sign-in. | Plain anchors (`#payment`, `#delivery`) survive. Anything else after `#` is dropped; other sites are still refused. | Unit: 2 tests; browser p14 *(pending)* |
| — | The Payments due queue pointed at an anchor that didn't exist. | It now lands on the Balance panel. | Scenario 9 |
| — | Archived projects never left the register. | The register has an archive filter. | Browser p16 *(pending)* |
| — | Studio messages trusted a typed project code. | The code is attached only for the signed-in owner; anything else is marked "Project mentioned (not verified)". The body is escaped. | Code review |
| — | A quote below the margin target could be sent unexplained. | Sending needs a reason, and the reason joins the project's history. | Unit: explained exceptions |
| — | CSV exports could carry spreadsheet formulas. | Cells starting with `= + - @` are neutralised. | Code review |
| — | Localhost was a trusted origin in production. | Refused when running in production. | Code review |

## 3. Your decisions, as built

| Decision | Implementation |
|---|---|
| 1. Retain 7ef4e4e | Untouched. |
| 2. Investigate production activity read-only | Done: `PRODUCTION-AND-DNS-FINDINGS.md`. |
| 3. DNS: prepare, don't change | The exact add-only Squarespace records are in the findings document. **Held.** Nothing changed in DNS or Google Workspace. |
| 4. Payment policy as settings | Settings has a Payment policy: standard deposit percentage (default 50%), margin target (35%) and a net-terms switch. Each quote can use a percentage or fixed-amount deposit, or full upfront. Net-15 and Net-30 need a ticked approval and a reason; nothing grants credit automatically. Every exception has a reason, approver and time in the history. The balance is due before shipping or pickup. |
| 5. Customer sign-in link later | Not generated. No passwords reset. The tooling exists ("Send a portal link") but has not been used. |
| 6. Retain test data | Nothing deleted. |

## 4. What the studio can do now

- **Intake.** One piece to thousands. Individual or organization. Quarter-zips, polos, hoodies, T-shirts, jackets, hats, uniforms, other. Embroidery, printing, custom development. Shipping or pickup. A requested date. Up to 6 private uploads. Duplicate double-sends within 10 minutes become one project.
- **Quoting.** Per-piece and package lines on the same quote; a package line shows exactly its price (11 pieces at $350 is $350.00, no derived discount). Deposit by percentage, fixed amount or full upfront. Internal cost estimates with projected margin against the 35% target; a quote below target can't be sent without a reason, which is kept in the project history. Quotes v1, v2… with client accept or request changes.
- **Money.** The ledger records payments (Square, card, cash, check, bank transfer, other), refunds, credits and voids, with references and audit history. Production is gated on the deposit and release on the balance. Net terms are approved per client. An internal finance report shows revenue, collected, outstanding, costs and margin by category; the client never sees costs or margin.
- **Production.** Supplier and decorator orders (reference, ordered, expected, received, cost). Delays move the promised date and tell the client. Inspection uses a 6-line checklist and must pass to release; a failure goes back to production with rework notes. Packing, shipment (carrier, tracking number and link built automatically for UPS, USPS, FedEx and DHL), pickup scheduling, and delivery confirmed by the studio or the client. Problems reported after delivery are resolved by the studio. Archive and restore.
- **Repeat business.** Reorder a completed project: garments, decoration, delivery and approved artwork carry over; the price never does, so it is quoted afresh. Repeat taps don't create a second order.
- **Navigation.** Every Command Centre number opens its queue, including the new Payments due, Late or at risk, and Open issues. Every queue item opens the exact panel. Emails open the exact project, tab and card, including through sign-in. The portal on a phone has the same destinations as on desktop.

## 5. Known limitations (honest list)

- **No card payments in the app.** Square is not integrated (you asked for preparation only). Clients pay through the invoice or link the studio sends, and the studio records the payment with the Square receipt as its reference. The method list, references and ledger are ready for a Square integration later.
- **Samples are not a separate workflow.** A sample is a quote line plus a supplier order ("Sample room", received date). Its approval goes through the normal artwork approval, with a photo.
- **The intake has no size breakdown.** Sizes are agreed when quoting (the size-run field exists on the project).
- **A legacy project has no ledger entries.** Payments recorded before this release exist only as `payment_recorded_at`, so §8 step 3 applies.
- **Requested dates are requests.** Only the studio's promised date is a commitment. That is deliberate.
- **Email deliverability depends on the held DNS change.**
- **Base44 has no record version history by default.** Enable it before release so a mistaken edit can be traced (§9).

## 6. Verification

| Layer | What | Result |
|---|---|---|
| Unit: intake | Validation, uploads, bots, duplicates, ownership on submission, new order fields, legacy payloads, sign-in return paths, rate limits, public settings | **Pass** |
| Unit: workflow | State machine, idempotency, stale versions, recovery, notifications, client-safe view, ownership and claims, payments and release | **Pass** |
| Unit: release scenarios | All twelve (below) through the real command pipeline | **12 / 12 pass** |
| Unit: explained exceptions | A quote below the margin target can't be sent without a reason; the reason joins the project history | **Pass** |
| Total `npm test` | | **112 / 112 pass** |
| Lint (`eslint --quiet src tests`) and production build | | **Clean** |
| Browser acceptance on Test Data (16 phases, desktop and phone, admin and two customers) | | *Pending: needs the branch import* |

The twelve scenarios:

| # | Scenario | Server | Browser |
|---|---|---|---|
| 1 | LHA: 11 embroidered women's quarter-zips, $350, $175 / $175 | Pass | p0, p3, p5, p9, p15 *(pending)* |
| 2 | Single garment, paid upfront | Pass | — |
| 3 | Multi-garment organization (per-piece and package lines) | Pass | — |
| 4 | Premium development: revisions, a paid extra round, sample order | Pass | p6 (revisions) *(pending)* |
| 5 | Approved Net-30, then overdue invoice in Payments due | Pass | — |
| 6 | Cancelled with partial refund | Pass | — |
| 7 | Production delay, client told, Late queue | Pass | p16 (queue) *(pending)* |
| 8 | Failed inspection, rework, passed | Pass | — |
| 9 | Shipment attempt with a balance outstanding | Pass | p9 *(pending)* |
| 10 | Completed, then reorder | Pass | p15 *(pending)* |
| 11 | Unauthorized and cross-project access | Pass | p4, p14 *(pending)* |
| 12 | Legacy inquiry with no version field | Pass | — |

## 7. Security verification

- **Ownership.** No project reaches a portal without proof of the address (§2, B2). Client commands are refused server-side, with a 404, for anyone but the confirmed owner. Scenario 11 checks cross-client actions, studio-only commands, unconfirmed same-email accounts, and that nothing is written by a refused attempt.
- **Internal data.** The client view is built from an allowlist. Tests assert it never contains internal notes, cost figures, margin, estimated costs, drafts or staff-only notes (unit test and scenario 1).
- **New entities** (ProjectClaim, ProjectPayment, ProjectCost, SupplierOrder, QualityCheck, ProjectFulfillment, ProjectIssue): every operation is admin-only. Clients reach their own data only through server functions.
- **Claim tokens** are stored only as hashes. They expire after 30 days, are single use, and are refused for any other account (that account is shown only a masked address).
- **Whiteboard.** Private by default; recipient-confirmed sharing; legacy shared notes hidden until re-confirmed.
- **Return paths.** Same-origin paths only; auth pages refused; only plain element anchors kept.
- **Not re-introduced.** `StudioSetting` stays admin-only. No new secrets. No new dependencies.

## 8. Database changes and migration

All changes are **additions**. There are no removed or renamed fields, no changed rules on existing
entities, and no new required fields on existing entities. Diff from 76fec5c: 899 lines added,
0 removed, in `base44/entities/`.

| Entity | Change |
|---|---|
| Project | Order (order_type, organization, exact or undecided quantity, decoration, delivery method, ship-to), terms and approval, cached finance figures, inspection and fulfilment status, archive, reorder link, margin exception, delay count |
| Quote | Line `pricing` and `line_total`, terms and deposit mode, terms reason and approval, estimated costs |
| StudioSetting | default_deposit_percent, target_gross_margin, net_terms_enabled |
| StudioBoardNote | shared_confirmed_at/by, removed_at/by |
| New (admin-only) | ProjectClaim, ProjectPayment, ProjectCost, SupplierOrder, QualityCheck, ProjectFulfillment, ProjectIssue |

**When they take effect.** Base44 applies entity changes to the live app as soon as a branch
containing them is imported. They don't wait for a merge or publish. The published app ignores
fields it doesn't know, so this is invisible to visitors. It is still a change to the production
schema, so the import waits for your approval.

**Migration steps on release day.** Do these after publishing, in this order. Each is reversible
and touches only the named records.

1. **Existing projects' clients.** Projects created before this release are "unconfirmed", so they leave clients' portals until linked. For each active real client, either use "Send a portal link" (they confirm by signing in with that address) or "Confirm the client's email" with how you confirmed it. Test projects need nothing.
2. **Shared whiteboard notes.** Any note shared before this release is hidden from clients until re-shared through the confirmation.
3. **Payments recorded the old way.** For any active project past the deposit stage, record the historical payment on the ledger with reference `legacy-<date>` before release. Otherwise release is (correctly) blocked.
4. **Payment policy.** Check Settings → Payment policy (50% deposit, 35% target, net terms enabled for approval).

## 9. Deployment and rollback

**Deploy** (only with your approval):

1. Approve and run the Base44 import of `claude/ops-corrective` as a new branch. This applies the additive schema (§8).
2. Run the browser suite on that branch with Test Data (`BASE44_BRANCH_ID=… tests/acceptance/run-all.sh`) and review the results.
3. Approve the DNS records; add them in Squarespace; wait for SendGrid to verify.
4. Turn on record version history in Base44, if your plan offers it.
5. Merge the branch into main in GitHub (not "Merge to main" in the Base44 branch editor). Publish.
6. Do the §8 migration steps, then a live smoke test with the controlled test addresses.

**Rollback.** Republish the previous version (7ef4e4e lineage) from GitHub main. Don't restore a
Base44 checkpoint: that would also roll back data. The schema additions can stay: the old code
ignores them, and no data is lost. Ledger, inspection and fulfilment records made after release
remain for when the release is restored.

## 10. Owner walkthrough (the LHA order)

1. **The inquiry.** The coach submits: organization "LHA", Quarter-zips, 11, embroidery, pickup. You get the studio alert. The project appears under *New inquiries*.
2. **Review.** Record the outcome and next action. The project moves to *Scope review*.
3. **Quote.** On the Quotes tab, add a line "Women's quarter-zip, left-chest embroidery", 11, *Package price* $350. Terms: standard 50% deposit, which gives $175. Under internal costs, enter garments $154 and embroidery $60; the projected margin is 38.9%. Review and send. The client sees $350 total and $175 to start.
4. **Deposit.** When the $175 arrives, use Payments → *Record payment received*: amount 175, method Square, the receipt number as the reference. The client gets a receipt; the project is *Payment requirements satisfied*.
5. **Artwork.** Start creative, upload the proof, send it for approval. The client approves on their phone.
6. **Production.** Authorize production; add the supplier and embroiderer orders with their references and expected dates. If the blanks are late, use *Record a delay*: the client is told the new date and why.
7. **Inspection.** Tick all six checks to pass. A failure sends it back for rework.
8. **Balance.** The release button reads *Balance due before release* until the second $175 is recorded. Record it.
9. **Pickup.** Schedule the pickup time and place; the client is emailed. When they collect, they tap *Yes, I collected it*, or you record the pickup. The project completes.
10. **Next season.** The client taps *Reorder these items*. A new project arrives with the same garments, embroidery and approved artwork, ready for you to quote at today's price.

## 11. Decisions needed from you

1. **Import approval.** May I import `claude/ops-corrective` as a new Base44 branch? It applies the additive schema in §8 to the live app immediately, before any merge. Then I run the browser suite on Test Data.
2. **DNS.** Approve the held Squarespace records when you're ready (exact list in `PRODUCTION-AND-DNS-FINDINGS.md`).
3. **Release.** After the above, your final approval to merge and publish.
