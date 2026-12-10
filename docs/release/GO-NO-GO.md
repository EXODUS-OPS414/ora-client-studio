# GO / NO-GO: operational launch (December 10, 2026)

Release candidate: `claude/ops-corrective` (app code at 98f284e; later commits change `tests/` only).
It already contains `main` (bdb8d2e, the Google Calendar connector), so the merge has no conflicts.
Nothing has been merged or published. The design, imagery, branding and customer experience are unchanged.

## Decision

**GO.** The full regression passed 190 / 190 in one uninterrupted run. Pending two actions from you:

1. Add the four email DNS records in Squarespace (table below). This is not a launch blocker; see the DNS section.
2. Your authorization to merge `claude/ops-corrective` into `main` and publish.

## Checks

| Area | Result |
|---|---|
| Profitability | Fixed (a188141). With no recorded costs, profit and margin read **Incomplete**, not 100%. Finance totals skip projects without costs. |
| Unit tests, lint, build | 112 / 112, lint clean, build OK (on 98f284e) |
| Full regression (190 checks, 17 phases, desktop and phone, admin and two customers) | **190 / 190 in one uninterrupted run** on the final RC (10:41–11:26 UTC, Base44 branch at 98f284e, Test Data), no rate-limit retries. Earlier runs the same day: 188, 186 and 160 of 164 (stopped by a container restart); every failure there was checked against the server and the action had saved correctly (see below). |
| Customer access | Portal only for the confirmed owner; other clients get 404; signed-out deep links go to sign-in and return to the project, tab and anchor (p14, scenario 11) |
| File security | Clients see only their own files and client-safe fields; internal notes, costs and margin never reach the client view (p4, p14) |
| Payment safeguards | Deposit gate before production, balance gate before release, a quote below the 35% target needs a reason, ledger with references (p3, p9, p16) |
| Email delivery | Confirmation, alerts, quote, receipt and status emails reached the controlled test inboxes. Failed sends show in the Command Centre and can be resent (p11). |
| Calendar | Consultation booking creates a real invite on the info@ calendar ("Invitation: ORA consultation — ORA-2026-…") (p8) |
| Production domain | `oracollectivestudios.com` returns 200; `www` and `http` redirect to it; desktop and phone render with no errors; signed-out `/projects` goes to sign-in |
| Mobile | iPhone 13 and Android sizes for intake, client portal and studio (p0, p15, p16) |
| Administrator access | Command Centre, project pages and finance on desktop and phone; also checked read-only against production data |
| Backup | Fresh pre-launch production snapshot on the studio's Google Drive, owner-only (file id `1lVILnpam0wNiEsDdTQlkYQd-QRJfArE3`); no credentials in it. Not in the public repo. |

## About the regression failures

Every failure was the page not showing a saved change within the test's wait. The server state was
correct each time: quote sent, deposit recorded (one ledger row, no duplicate), receipt confirmed,
quote accepted. The causes were the Base44 *preview*, which runs in development mode: pages take
15–20 s to load, it returned an occasional 503, and the shared read limit sometimes applied. One
assertion was also too narrow (fixed). Separately, I timed the save-then-refresh path directly: it
refreshed correctly 3 of 3 times. No check of data, security, ownership or payment rules failed.

**What staff may notice:** if a refresh fails after an action, the page keeps the previous status
even though the "Saved" message appeared. Press **Refresh** on the project. The server stops the
same payment being recorded twice.

## Email DNS (approved; needs you to add them)

Squarespace has no API, so I can't add these myself. Go to Squarespace → Domains →
oracollectivestudios.com → DNS → Custom records. **Add** these, with TTL 300 if offered. Do not edit
or remove anything else; the existing SPF, MX, Google DKIM and website records stay as they are.

| Type | Host | Value |
|---|---|---|
| CNAME | `em` | `u120439145.wl146.sendgrid.net` |
| CNAME | `s1._domainkey` | `s1.domainkey.u120439145.wl146.sendgrid.net` |
| CNAME | `s2._domainkey` | `s2.domainkey.u120439145.wl146.sendgrid.net` |
| TXT | `_dmarc` | `v=DMARC1; p=none; adkim=r; aspf=r; pct=100` |

Today none of the four exist, and nothing that is there now conflicts with them. No SPF change is
needed (the CNAMEs carry SendGrid's own SPF), so no duplicate SPF is created. To undo, delete the four.
After you add them I will confirm them in DNS, verify the domain in Base44 and check that a test
email arrives DKIM-signed from the ORA domain.

**Why this is not a blocker:** emails send today from `no-reply@base44-apps.com`, including to
customers who have no account (one went to a real customer on December 9). Until the records are
live, some customer emails may land in spam or junk, and they won't carry the ORA sender name.

## The two production inquiries

| Project | Customer | State | Plan |
|---|---|---|---|
| ORA-2026-0002 | Darrell A Smith (email, 2 inspiration images) | New inquiry; he got his confirmation email; no portal account | Review in *New inquiries* as normal. When you reply, use **Send a portal link** so he can see the project. |
| ORA-2026-0004 | "billy" (phone only, polos and T-shirts, 50–99) | New inquiry; studio alert sent | Call him. Nothing can be emailed. |

Nothing is deleted, duplicated or sent automatically. Both render correctly in the new studio
(checked read-only on desktop and phone). They have no payments, quotes or shared notes, so the
migration steps in RELEASE-READINESS §8 don't apply. ORA-2026-0001 and 0003 are your own tests; you
can archive them after launch if you want.

## Publish and rollback

**Publish** (after your authorization):

1. Merge `claude/ops-corrective` into `main` on GitHub.
2. Sync `main` into Base44 and publish.
3. Live checks: domain, phone, intake (using the controlled test addresses), admin, and the client portal.
4. Tag the published commit `release-2026-12-10` as the stable baseline. From then on all work goes on separate branches, and `main` changes only through a reviewed merge.

**Rollback:** revert the merge on `main` (keeping `base44/entities`), sync and publish. That returns
the live site to today's version (2e49e3e plus the calendar connector). Don't restore a Base44
checkpoint, because that also restores old schemas. The new schema fields are harmless to the old
version. Data created after launch stays.

## Remaining issues

None that stop a customer from inquiring, getting a quote, paying through the studio's invoice,
approving artwork or receiving an order. Known items:

1. **Email DNS** (above). It affects deliverability, not function.
2. **Base44's shared read limit** (210 list requests a minute for the whole app). Under heavy, rapid
   use the studio can briefly see "Rate limit exceeded, try again in N s". Nothing is lost and Try
   again works. This is the first post-launch item, together with a notice when a page refresh
   fails after a save (today the page just keeps the previous status until Refresh).
3. **Base44 record version history** is not available on the current plan. The Drive backup is the
   recovery point.
4. As before: no card payments in the app (studio records Square payments), no size breakdown at
   intake, no separate sample workflow.

## Production release record (December 10, 2026)

**Published.** Authorized by the owner. `claude/ops-corrective` was merged into `main` as **3556ee5**
(content identical to the tested release candidate), synced into Base44 main and published at
18:56 UTC: Base44 checkpoint `6b1af5a90aab4f424eba50d4`, live on oracollectivestudios.com.

**Stable baseline:** `main` at 3556ee5 = checkpoint `6b1af5a90aab4f424eba50d4`. Every later change goes on its
own branch, is tested on a Base44 branch preview with Test Data, and reaches `main` only by an
approved merge. The tag `release-2026-12-10` could not be created from the release session (tag
pushes are blocked there); to add it: GitHub → Releases → Draft a new release → tag
`release-2026-12-10`, target commit 3556ee5.

**Live verification (after publish):**

| Check | Result |
|---|---|
| Domain | `oracollectivestudios.com` 200; `www` and `http` 301 to it |
| Desktop, iPhone 13, Pixel 7 | Home renders with the same design and imagery; no page errors, no server errors |
| Signed-out portal | `/projects` goes to sign-in with the return path |
| Administrator (desktop and phone) | Command Centre opens (New inquiries 4); ORA-2026-0002 and 0004 open at Inquiry received; read-only, no errors |
| Release code live | Profitability on a project with no costs reads *Incomplete* |
| Customer intake (phone, signed out) | Inquiry from the controlled test address created **ORA-2026-0005**; confirmation and studio alert both sent and received in the info@ inbox |
| Email DNS | Still not added (the four records above); emails send from `no-reply@base44-apps.com` until then |

**Housekeeping for the studio:** ORA-2026-0005 is the launch smoke test ("ORA launch check", notes say
it is a test). Archive it with ORA-2026-0001 and 0003 when convenient. The real inquiries are
ORA-2026-0002 (Darrell A Smith) and ORA-2026-0004 (billy, phone only).

**Rollback, if ever needed:** on GitHub, revert merge 3556ee5 on `main` (keep `base44/entities`),
sync Base44 main and publish. Don't restore a Base44 checkpoint.
