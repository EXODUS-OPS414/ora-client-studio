# Pre-launch audit: ORA Client Studio operational foundation

**Date:** 2026-12-09
**Baseline audited:** commit `76fec5c` (`claude/ops-foundation`, Base44 branch preview). Nothing has been merged or published.
**Method:** code review of every server function and route, plus live probes of the published site's permissions. The full acceptance suite passed 144 of 144 checks (`ACCEPTANCE-MATRIX.md`). One new simulated customer order was run on **Test Data only** (appendix H).
**Changed during this audit:** one Test Data project (`ORA-2026-0042`, "Little Harvard Academy (SIMULATED)"), plus this report and the scenario script. Production data, other test projects, calendar events and accounts were not touched.

> **Bottom line.** The workflow engine is sound. That covers the state machine, idempotent actions, concurrency protection, the event history, notification retries and server-side permissions. Navigation inside the studio is mostly direct. But the 144 checks prove that *the workflow they test* works. They do not prove that the business can run on it.
>
> A realistic school order (11 embroidered quarter-zips, $350, 50% deposit) went from intake to completion. It needed workarounds at the intake, the price and the shipping step, and the system never knew that $175 was still owed.
>
> **Recommendation: no-go to publish today; go after the five blockers in §1 are closed and re-verified.** None of them is large.

---

## 1. Critical launch blockers

| # | Blocker | Evidence | Why it blocks | Smallest fix |
|---|---|---|---|---|
| **B1** | **Studio whiteboard notes can appear in a customer's portal by default.** | `BoardComposer.jsx:12`: "Share with clients" starts **on** (`useState(true)`). The composer has a free-text project-code field. `projectNotes` (`workflow.server.js` ≈1430) includes notes whose code matches, and `clientProjectView` (≈1530) shows `shared` notes to the client. | An internal idea note tagged with a project code is shown to that customer. A mistyped code shows it to a **different** customer. This is the only path found where internal studio content reaches a customer. | Default sharing to off. Choose the project from a list, not free text. Ask for confirmation when sharing to a client. |
| **B2** | **Anyone can attach a project, and an email from the studio, to any email address.** | `submitInquiry` and `submitOrder` (`server-fns.js` 122 and 766) accept an unverified email from a signed-out visitor. Ownership is just an email match (`isOwner`, `workflow.server.js:81`). Free-text garments, quantity and timeline are put into the confirmation email unsanitised (`server-fns.js` 261–263, 631–633). Rate limiting exists but is per contact or IP. | A stranger can make projects appear in a real customer's portal. They can also have the studio's address send attacker-written text to anyone. Both are reputation and phishing risks once the sender domain is authenticated (§F). | Treat signed-out submissions as *unclaimed* until the email owner signs in or clicks a link. Strip or escape free text in emails. |
| **B3** | **The system does not track money.** | `record_payment` (`workflow-fns.js:40`) is a single event with a free-text note and an *optional* amount. There is no ledger, balance, invoice or receipt. In the LHA run, after the $175 deposit the project read "QUOTE ACCEPTED · Next: Record payment / deposit". The production gate then showed "✓ Payment recorded" and allowed production, delivery and **completion with $175 still owed**. The customer never saw a balance. | This is the core financial risk for an owner. Nothing stops shipping an unpaid order, and no screen shows who owes what. | At minimum: record each payment with an amount, show *paid / balance due* to both sides, and require the balance to be paid (or explicitly waived) before delivery. |
| **B4** | **The public intake cannot describe a typical order.** | LHA run: the quantity choices are 20–49 … 500+ and "Not sure yet", so **11 pieces cannot be chosen**. There is no quarter-zip, no decoration method (embroidery or print), no in-hands date, and no organization field (the studio sees "ORGANIZATION —"). A phone-only contact gets no confirmation email and no portal. Three intakes (`/`, `/begin`, `/order`) use different vocabularies. | The first real school customer starts with the wrong quantity and garment, and the studio has to re-ask by email. That is the manual work the platform is meant to remove. | Add an "under 20" quantity, quarter-zip (or a "describe it" field), decoration method, deadline and organization. Pick **one** intake to point the site at. |
| **B5** | **Two approvals are outstanding before any merge.** | See §5, items 1–2. | The tested branch contains commit `7ef4e4e`, which you asked not to merge without approval. Two production changes made today, before testing, are unexplained. | Your decision. No code is needed. |

Sender authentication (§F) is not on this list because the platform works without it. It is still strongly recommended before customers start replying to workflow emails (§2, R1).

---

## 2. Required operational improvements

Do these before relying on the platform day to day. They can follow a launch if the blockers are closed.

**Communication and fulfilment**
- **R1 Sender domain.** Emails currently come from `no-reply@base44-apps.com`, so customer replies are lost. Publish the three CNAME records (§F).
- **R2 Shipping.** Add fields for ship-to address, carrier and tracking number, with a link on the customer page.
  - In the LHA run, tracking could only be typed into the delivery email.
  - The tracking number is **not visible on the customer's project page** afterwards.
  - The customer cannot confirm receipt.
- **R3 Delays.**
  - The promised delivery date (`confirmed_delivery`) can't be set from the UI: `studioUpdateProject` has no caller.
  - Resuming from a hold does not notify the client.
  - `delivery_buffer_days` is stored but unused.
- **R4 Changes after acceptance.** Once a quote is accepted, quantity or price cannot be changed (no change order).
  - The paid extra revision round has no price attached.
  - An **expired quote can still be accepted**.
- **R5 Cancellations and refunds.**
  - Cancelling a project does not cancel its calendar consultation.
  - There is no refund record.
- **R6 Tax.** Tax is a dollar amount only. Schools are usually tax-exempt, and there is nowhere to record an exemption.

**Production**
- **R7 Suppliers and purchasing.** There are no supplier or purchase-order records, and production items are not linked to project status.
- **R8 Quality control.** QC is a single step with no checklist, and a failed inspection cannot send the job back to production (no rework path).

**Studio navigation** (full list in appendix B)
- **R9 Menu.**
  - The legacy "Dashboard" is first, and the Command Centre is labelled "Overview".
  - The legacy Whiteboard is still listed.
  - Back from the production tracker goes to the legacy dashboard.
- **R10 Alert emails.** Studio alert emails open the right tab but not the item. The login page strips the `#anchor`, so a query parameter is needed.
- **R11 Automations page.**
  - "Retry" always resends the *inquiry confirmation*, whatever failed.
  - The page reads the old AutomationLog, which disagrees with the Failed-notifications queue.
- **R12 Dead cross-references.** These look clickable but go nowhere:
  - gate checklist items, approval subject and files;
  - "Overview → Actions";
  - event rows and Recent activity;
  - register project code and next action.
  - The "Open tasks" count is capped at 8.

**Controls and reporting**
- **R13 Reporting.** The quote stores internal cost (LHA: $214 cost on $350), but nothing reports margin, revenue by month or outstanding balances. CSV export is open to spreadsheet formula injection (`format.js:41`).
- **R14 Roles and audit.**
  - There is one admin role, so staff can't be limited.
  - Some edits are not recorded in the event history.
  - ProjectEvent rows can be edited by admins in the Base44 dashboard.
- **R15 Lower-risk security items** (none exposes data to another customer):
  - File-reuse checks are inconsistent across 5 paths.
  - Order defaults and "reorder last" trust ClientProfile. A matching phone number lets a submitter overwrite a profile.
  - `sendStudioMessage` accepts any project code.
  - When a client deletes their note, studio replies to it are deleted too.
  - Signed-in email-sending actions have no rate limit.
  - `resolveOrigin` allows `localhost`.
  - Assigning the same person twice probably creates a duplicate (`studio-fns.js:276` checks `.items` on a value that may be an array).
- **R16 Scale.** Lists stop at 300 to 500 rows. That's fine for year one; revisit later.

---

## 3. Customer experience improvements

Seen from a premium apparel customer's side:

1. **Links land on the list, not the project.**
   - The confirmation screen, the register page and the emails' `portal_url` go to `/projects` rather than `/projects/ORA-…`.
   - "Sign in" from the site has no return link.
2. **"Waiting on you" misses one request.** When the studio asks for a replacement file, it doesn't appear there.
3. **Pricing looks odd.** $350 ÷ 11 is not a whole cent, so the LHA quote shows *11 × $31.82 = $350.02, Discount −$0.02*. A premium customer should see "11 embroidered quarter-zips: $350.00". A package-price line would fix this.
4. **No balance after the deposit.** The customer sees "Payment arrangements are confirmed" but never "Balance due $175.00 before shipping" (B3).
5. **After delivery:**
   - The tracking number isn't on the page.
   - There's no "I received it" step, no review request and no reorder button.
   - "Reorder" exists only on `/order`, and it copies only the latest brief.
6. **Getting into the portal.** A customer has to register with the exact email they used at intake. There is no invite or claim link from the studio, and phone-only customers can't get in.
7. **Naming and mobile.**
   - "My orders" and "My projects" both refer to the same things.
   - The portal header lacks a "My projects" link, and the phone layout hides its links.
   - Overview updates aren't linked to their detail.
8. **Confirmation copy** promises a reply "Monday to Friday, 9am–5pm". Production studio hours were changed to 8–6 today (§5, item 2). Check that the copy reads from the setting.

What worked well for the customer:
- Quote and deposit are clearly presented, and internal cost is never visible.
- Accept / Request changes / Decline are obvious on a phone.
- Proof approval is one tap.
- The progress tracker is clear and the completion page is clean.
- No server errors occurred in the whole run.

---

## 4. Optional future enhancements

- Online card or ACH payment for deposits and balances, with PDF invoices and receipts.
- Size-run grid per garment (S–XL counts) in the quote and the production sheet.
- A supplier portal or blank-garment ordering, plus inventory of blanks.
- Archive for finished projects, with seasonal "time to reorder" reminders for schools (back-to-school, spirit week).
- Post-delivery review and referral request; a photo gallery of the finished work.
- Owner dashboard: revenue, margin per project, deposits outstanding, on-time delivery rate.
- Staff roles (designer, production, finance) with limited permissions.

---

## 5. Items requiring your decision

1. **Commit `7ef4e4e` (email-link fallback).** It **is** in the tested branch, so merging `76fec5c` merges it (appendix E). Approve it, or ask for it to be reverted on the branch and the suite re-run.
2. **Two production changes made today, before testing began.** These were not made by the acceptance suite. Please confirm they were yours:
   - At 14:55 UTC the studio settings were edited: the seasonal greeting was turned on (Luke 2:10) and business hours changed from 9–5 to 8–6.
   - A shared "concept" board note created on the live site at 13:41 UTC was deleted.
3. **Publish the sender DNS records** (appendix F). They need your approval because they are Squarespace DNS changes.
4. **Launch scope.** Either:
   - (a) close B1–B5 and launch everything (recommended), or
   - (b) publish the studio side only and keep sending customers to the existing intake without portal links until B2–B4 are done.
5. **Payment policy.** For example: 50% deposit, balance before shipping, with a waiver for schools invoiced on net-30. B3's fix depends on this.
6. **Phone-only customers.** Should they be supported (SMS or a claim link), or should email be required?
7. **Whiteboard default.** Confirm notes should be internal unless deliberately shared (B1).
8. **Cleanup.** Nothing has been deleted. Waiting for your go-ahead on:
   - Test Data projects `ORA-2026-0032` … `0042`;
   - three test consultation events on Fri Dec 11, 11:00 EST in the info@ calendar;
   - test emails in the info@ inbox;
   - the test customer accounts `info+client-a@` and `info+client-b@`.
9. **Customer sign-in for your walkthrough.** Choose one (appendix A):
   - use "Forgot password" on the test account `info+client-a@`, which sets a new password on a test account, or
   - have me generate a one-time sign-in link, which expires in about a minute.

---

## 6. Final go/no-go recommendation

**No-go for publishing `76fec5c` to the live site today.**

The engineering foundation is ready. It is permission-safe, idempotent and well tested. But B1 can expose internal notes to customers, B2 lets outsiders use the studio's name and portal, and B3 means the system can complete an order that hasn't been paid. B4 means the first real school order can't be entered as it is.

**Path to go**
1. Close B1–B4 with the small fixes above.
2. Make the decisions in §5.
3. Re-run the 144-check suite plus the LHA scenario. The scenario should then show an 11-piece quantity, a $350 package line, a balance due, and a tracking number on the customer page.
4. Publish the DNS records.
5. Release using the plan in appendix G.

R1–R16 can follow in the first weeks of operation, provided payments are double-checked by hand in the meantime.

---

## Appendix A: preview access and a 15-minute walkthrough

**Opening the preview (no merge, no publish):**
1. In Base44, open **ORA Client Studio** (not the "(Copy)" app).
2. Switch the branch to **`claude/ops-foundation`**.
3. Click **Preview**, then turn on **Test data**.
   - Preview host: `preview-sandbox--6b10371899fcac0713172fd2--b-f69e351.base44.app`. It only opens from the editor, which adds the preview token.
   - The first load takes 10–15 s.
4. **Do not press "Merge to main".** On a branch it sits where "Publish" normally is.

**Admin walkthrough (desktop, your own admin sign-in), route `/studio`:**
1. **Command Centre.** Click each KPI number. Each should open its queue already filtered, with a count that matches.
2. Open **ORA-2026-0042** (Little Harvard, complete).
   - Read the timeline: quote v1 $350, deposit note, proof approved, production gate, stages.
   - Note what is *missing*: balance due and tracking.
3. Open **ORA-2026-0040** and **ORA-2026-0041** (the final acceptance run: client A and client B). Try Back from a project. It should return to the filtered queue.
4. Open the **Whiteboard** composer and notice "Share with clients" is already ticked (B1).
5. From the menu, notice "Dashboard" (legacy) above the Command Centre (labelled "Overview") (R9).

**Customer walkthrough (phone or narrow window, test account client A), route `/projects`:**
1. Sign in (see §5, item 9). You land on **My projects**.
2. Open **ORA-2026-0042**: the quote, your acceptance, proof approval, "This project is complete".
   - Ask yourself as the customer: *how much do I still owe, and where is my package?*
3. Open **ORA-2026-0040**: the messages, consultation request and creative board from the acceptance run.
4. Visit `/` and start "Begin your project" without sending it. Try to enter 11 quarter-zips with embroidery (B4).

---

## Appendix B: navigation audit (every actionable element)

| Area | Direct? | Notes |
|---|---|---|
| Command Centre KPIs → queues | ✅ | URL-filtered and shareable; counts match (p1). |
| Queue row → project → Back | ✅ | Return context kept. |
| Project tabs, action buttons, gate | ✅ / ⚠️ | Tabs deep-linkable. Gate checklist items, approval subject and files, and "Overview → Actions" are not links (R12). |
| Event rows / Recent activity | ⚠️ | Plain text; should open the related quote, file or message. |
| Register (project list) | ⚠️ | Row hover implies a link, but the code and next action aren't links. |
| Open tasks | ⚠️ | Count capped at 8; task links have no anchor to the task. |
| New-inquiry notifications | ⚠️ | Open the project, not the review action (`?action=review_inquiry`). |
| Studio alert emails | ⚠️ | Open the tab, not the item; the login strips `#…` (R10). |
| Production tracker | ⚠️ | Loses queue context; Back goes to the legacy dashboard. |
| Automations → Retry | ❌ | Resends the wrong template; reads a different log than the Failed queue (R11). |
| Legacy dashboard | ⚠️ | KPI cards aren't links; its "Reviewed" bypasses the `review_file` command (no event recorded). |
| Studio menu | ⚠️ | Legacy Dashboard and Whiteboard listed first; Command Centre called "Overview"; staff entry route broken. |
| Customer: emails, confirmation, register | ⚠️ | Go to `/projects` (list), not the project. |
| Customer: "Waiting on you" | ⚠️ | Missing "replace a file" requests. |
| Customer: header and mobile | ⚠️ | No "My projects" link; links hidden on phones; "Sign in" has no return. |

---

## Appendix C: business lifecycle coverage

| Stage | Status | What exists / what's missing |
|---|---|---|
| Intake and onboarding | ⚠️ Partial | Three intakes. No small quantities, quarter-zip, decoration method, deadline or organization. No invite or claim flow (B2, B4). |
| Design and artwork revisions | ✅ | Proofs, revision rounds with counts, approve or request changes, creative board. The extra paid round has no price (R4). |
| Quotes and pricing adjustments | ⚠️ | Versioned quotes, discount, deposit %, internal cost, validity date. No package line. Expired quotes can be accepted. No change after acceptance (R4). |
| Deposits and partial payments | ❌ | One payment event, amount optional, no balance (B3). |
| Cancellations and refunds | ⚠️ | Cancel exists and is recorded. No refund record, and calendar events aren't cancelled (R5). |
| Suppliers and production management | ⚠️ | Stages and a production tracker. No suppliers or POs; items not linked (R7). |
| Production delays | ⚠️ | Hold with reason and resolution. No editable promised date; resume doesn't notify the client (R3). |
| Quality control | ⚠️ | Single stage; no checklist or rework (R8). |
| Shipping and tracking | ❌ | Free text in the delivery email only (R2). |
| Delivery confirmation | ❌ | The customer can't confirm receipt. |
| Reorders | ⚠️ | `/order` "reorder last" copies the latest brief only; not offered in the portal. |
| Post-delivery communication | ⚠️ | Messages still work; no review or referral request. |
| Archiving | ❌ | Completed projects stay in the lists. |
| Financial reporting and profitability | ❌ | Cost is captured on the quote but never reported (R13). |

---

## Appendix D: security audit

**Verified safe**
- All 21 business entities are admin-only at the data layer. This was probed live today: a signed-in *customer* token got 0 rows on every entity and 403 on User. Anonymous reads return `[]`.
- All 41 server functions check the caller. The customer project view is scoped to the caller's email and to the project, and internal cost, notes and files are stripped.
- Customer B cannot open customer A's project or the Command Centre (p4, p12).
- `/studio` pages are hidden from customers in the browser. More importantly, every function behind them refuses non-admins on the server.
- Uploads are private. Downloads use signed URLs that expire after 900 s, issued only after an ownership check.
- No open redirect (`sanitizeReturnTo`). Email templates escape values. No secrets in the repository.

**Findings:** B1 and B2 (medium; listed as blockers because they face customers), R15 (low).

---

## Appendix E: what commit `7ef4e4e` changes

- **Code (one line):** in `src/lib/studio-core.server.js`, `PUBLISHED_ORIGIN` changes from `https://uppish-ora-studio-flow.base44.app` to `https://oracollectivestudios.com`.
  - This is the address used in email links only when a request arrives from a host that isn't trusted, such as a background job.
  - Requests from either trusted host keep using their own host, and both domains were already trusted.
- **Docs:** 42 lines added to `docs/intake-review/DOMAIN-SETUP.md`.
- **Is it in the tested branch?** Yes. It is an ancestor of `76fec5c`, so all 144 checks ran with it. It is **not** in `main`.
- **Effect if merged:** fallback email links point to the custom domain. That domain is already connected and serving the app, so links keep working.
- **Risk if the custom domain lapses:** those fallback links would break, while the `base44.app` address keeps working.

---

## Appendix F: sender authentication (DNS)

**Base44 status:** the sender domain `oracollectivestudios.com` is set to "ORA Collective Studios <info@oracollectivestudios.com>" and is waiting for DNS (`pending_user_dns_configuration`). None of these records is published yet.

In **Squarespace Domains → oracollectivestudios.com → DNS → Custom records**, add these. Enter the host name only; Squarespace appends the domain. Use the default TTL.

| Type | Host | Value | Required |
|---|---|---|---|
| CNAME | `em` | `u120439145.wl146.sendgrid.net` | Yes |
| CNAME | `s1._domainkey` | `s1.domainkey.u120439145.wl146.sendgrid.net` | Yes |
| CNAME | `s2._domainkey` | `s2.domainkey.u120439145.wl146.sendgrid.net` | Yes |
| TXT | `_dmarc` | `v=DMARC1; p=none; adkim=r; aspf=r; pct=100` | Recommended (monitor only) |

**Do not change:**
- the existing Google Workspace **MX** (`1 smtp.google.com`);
- **SPF** (`v=spf1 include:_spf.google.com ~all`);
- **`google._domainkey`**;
- the nameservers.

The new records use different host names, so they don't overlap any of these.

**Then:**
1. Wait 15 min to a few hours.
2. In Base44, verify the email domain.
3. Send one workflow email to a test address and check the headers show `dkim=pass` for `oracollectivestudios.com`.

**Effect:** customer replies reach info@ and deliverability improves. Base44 charges about 2 credits per email from a custom domain.

**Rollback:** delete the added records. Base44 falls back to `no-reply@base44-apps.com`.

---

## Appendix G: production deployment and rollback plan

**Preconditions**
- B1–B5 closed and the suite plus the LHA scenario passing on the final commit.
- Your written go.
- A quiet hour: no customer is mid-quote.

**Facts already established**
- All 22 live entity schemas equal the branch exactly, so there is **no schema step**.
- A trial merge into `main` is clean; the only file that differs is the bot-managed `base44/connectors/googlecalendar.jsonc`, kept as in `main`.
- The two real production projects (both `inquiry_received`) have no version field and are handled as version 0.

**Deploy**
1. Take a fresh backup of production entities with the management API, stored outside the repository. Record the live version and the current `main` commit.
2. Merge `claude/ops-foundation` into `main` on GitHub with a merge commit.
3. In the Base44 editor, confirm `main` shows the merge commit after the GitHub sync.
4. **Publish from the editor.** Never `base44 deploy`.
5. **Live checks (about 10 min):**
   - signed-out and customer data reads return nothing;
   - `/studio` Command Centre loads, and the two real projects open;
   - `/` intake renders;
   - studio settings are not publicly readable;
   - with your approval, one controlled intake from a test address, then set it aside;
   - a confirmation email arrives;
   - the calendar connector shows as connected.
6. Watch the Failed-notifications queue and server errors for 48 h.

**Rollback** (tested earlier: `docs/intake-review/DEPLOYMENT-PLAN.md` §5 and §16)
- **When:** customer data is exposed, the intake or studio is unusable, or emails fail in bulk.
- **How:**
  1. Revert the merge commit on `main` in GitHub, keeping `base44/entities` as is (schemas are unchanged).
  2. Sync, then **Publish** from the editor.
  3. About 10–15 minutes in total.
- **Do not:**
  - restore a Base44 checkpoint (it can re-open StudioSetting);
  - re-apply `StudioSetting read:{}`.
- Data written by the new version (events, deliveries, version numbers, new statuses) stays. The previous version ignores the extra fields. Before rolling back, list any project in a status the old version doesn't show, and handle it by hand.

---

## Appendix H: simulated scenario "Little Harvard Academy" (Test Data)

**Scenario.** A school administrator orders, from a phone, **11 navy quarter-zips with the crest embroidered left-chest, $350 total, 50% deposit**.

- Run on Test Data with the controlled test account `info+client-a@…`, named "Little Harvard Academy (SIMULATED)".
- The real school was not contacted. No consultation was booked, so no calendar event was created. No payment was processed.
- Script: `tests/acceptance/scenario-little-harvard.cjs`. Project: **ORA-2026-0042**.

**Inputs used**
- Intake:
  - "Uniforms & team apparel";
  - "Hoodies & sweats" (closest to a quarter-zip);
  - quantity "Not sure yet" (11 isn't offered);
  - "Artwork ready";
  - the real request typed into "Anything else".
- Quote: 11 × $31.82, discount $0.02, total **$350.00**, deposit 50% = **$175.00**, internal cost $214, lead time "2–3 weeks after artwork approval".
- Delivery message: carrier and tracking `1Z999AA10000000000` (a dummy number).

**Result: 14 checks passed and 0 failed, with no server errors; 10 observations were recorded (24 rows in total):**

| Step | Result | Observation |
|---|---|---|
| Intake on a phone | ✅ `ORA-2026-0042` | Quantity choices 20–49 … 500+ / Not sure yet: none fits 11. No quarter-zip and no embroidery question. Contact asks only for name and "email or phone". |
| Studio review | ✅ | The studio sees "ORGANIZATION —", "QUANTITY Not sure yet", "BUDGET —". The real order details are only in the free-text note. |
| Quote | ✅ $350.00 exact | Needed an 11 × $31.82 line plus a −$0.02 discount; there is no package price. |
| Customer view | ✅ | $350.00 and deposit $175.00 shown; internal cost hidden; Accept / Request changes / Decline. |
| Accept → deposit | ✅ | Afterwards: "QUOTE ACCEPTED · Next: Record payment / deposit". No balance due anywhere. |
| Proof → approval | ✅ | One tap for the customer. |
| Production gate | ✅ (risk) | "✓ Payment recorded" after the deposit only; production authorized with $175 outstanding. |
| Production → QC → delivery → completion | ✅ | Tracking only in the email message text. |
| Customer after completion | ✅ | "This project is complete". **No tracking number on the page, no receipt confirmation, no reorder.** |

*Note: the script first reported delivery confirmation as "offered". That was a false match on the words "Inquiry received", and a manual check confirmed it is not offered. The check has been corrected in the script.*
