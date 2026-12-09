# ORA Client Studio — release acceptance tests

Everything here runs in the **branch preview on Test Data**. Nothing touches production records, and nothing is published.

**Preview with Test Data pinned:**
`https://preview-sandbox--6b10371899fcac0713172fd2--b-993e8e8.base44.app/?base44_data_env=dev`

Open that exact link once per browser before testing. The `base44_data_env=dev` part keeps every page, and every form, on Test Data, even after you navigate away. If Base44 asks you to sign in first, that is your Base44 editor login.

---

## A. Per-visitor limit from one fixed connection

**Goal:** prove the sixth inquiry from one connection within 15 minutes is refused. Each inquiry uses a **different** email, so the per-contact limit (3 in 15 minutes) cannot trigger first.

**Before you start**
- Use **home or office Wi-Fi**: not mobile data (carriers can change your address between requests), not a VPN, and not iCloud Private Relay.
- Make sure no inquiry was sent from that connection in the last 15 minutes.
- Use only these test addresses. `example.com` is reserved and never receives mail:
  - `ora-ip-1@example.com`
  - `ora-ip-2@example.com`
  - `ora-ip-3@example.com`
  - `ora-ip-4@example.com`
  - `ora-ip-5@example.com`
  - `ora-ip-6@example.com`

**Steps.** Repeat for n = 1 to 6:
1. Open the preview link above, then click **Begin your project**.
2. On **Your Vision**, choose any project type, garment, quantity and stage. Click **Continue to Your Preferences**.
3. Choose any involvement. In **Anything else we should know**, type `ORA IP TEST n, safe to delete`. Click **Continue to Let's Connect**.
4. Fill in the contact step:
   - **Your name:** `ORA IP Test n`
   - **Email or phone:** `ora-ip-n@example.com`
5. Wait at least 6 seconds on the form, then click **Send to the studio**.
6. Note the result.

**Expected**

| # | Result |
| --- | --- |
| 1–5 | "Your vision is with the studio." with a reference `ORA-2026-00xx` |
| 6 | The form stays filled in and shows: "We've received several requests in a short time. Please try again in about *N* minutes. Your answers are still here." |

**Then tell Claude.** Claude checks the stored records:
- exactly **5** attempts under one address key;
- the key is a 64-character hash with no raw address;
- the refused 6th attempt left no record.

**Optional:** after the wait shown, send #6 again. It should now be accepted.

**Don't run this more than 3 times a day from one connection.** The daily limit is 20, and spare attempts help if something has to be retried.

---

## B. Studio acceptance test (signed in as a studio admin)

> **Run 2026-12-09: 14 of 14 pass** on the branch preview with test data. Claude signed in as the app owner through Base44's one-time sign-in link. Results are in DEPLOYMENT-PLAN.md §16.
>
> - When intake is closed, the public page shows "The studio is at capacity" instead of the form.
> - A visitor whose form was already open gets the closed message when they send, and their answers are kept.

1. Open the preview link above first, so Test Data is pinned.
2. Click **Sign in** (top right) and use your **app** admin account.
3. Everything below then reads and writes Test Data only.

Test inquiries already exist:
- `ORA-2026-0017` has a real JPG and PDF attached.
- `ORA-2026-0030` is the newest.

| # | Where | Do | Pass when |
| --- | --- | --- | --- |
| 1 | `/studio`, **Command centre** | Look at **New inquiries** | The count includes the test inquiries |
| 2 | `/studio/inquiries` | Search `ORA-2026-0030`. Then set **Filter by status** to *Inquiry received*. | The row shows; the filter narrows the list |
| 3 | `/studio/projects/ORA-2026-0017` | Read **Client and brief**, **Structured brief**, **Line items** | Matches what was submitted (T-shirts, 50–99, Artwork ready) |
| 4 | Same page, **Files** | Open `live-test-artwork.jpg` and `live-test-brief.pdf` | Both open (the image shows; the PDF opens) |
| 5 | Same page, **Project control** | Set **Status** to *Scope review*. Fill **Next action**. Click **Save project**, then reload. | The new status and next action are kept; the Command centre count moves from New to Scope review |
| 6 | Same page | Type in **Internal notes**, click **Save internal note**, then reload | The note is kept and is not visible to the client |
| 7 | Same page, **Timeline and communication** | Type an **Update message**, click **Post update** | The update appears in the timeline as "Update from the studio" |
| 8 | Same page, **Tasks** | Fill **New task title**, click **Add a task**, then mark it done | The task appears, then shows as done |
| 9 | `/studio/production/ORA-2026-0017` | Mark a file as reviewed, then unmark it | The review state toggles and persists |
| 10 | `/studio/automations` | Choose **Failed** | The test emails are listed: "need a verified custom domain" or "emails were held". **Don't press Retry yet.** |
| 11 | `/studio/settings` | Check **Studio notification email** and **Default project owner** | Both read `info@oracollectivestudios.com` |
| 12 | Same page | Change **Response target** from 24 to 25 and **Save settings**. Reload. Set it back to 24 and **Save settings**. | Each change is kept after a reload |
| 13 | Same page | Untick **Intake open** and **Save settings**. In a private window, open the preview link and the intake. Then tick it again and **Save settings**. | While closed, sending the public form shows the closed message and keeps the answers; after reopening it is accepted |
| 14 | Sign out, then open `/studio` | | You are sent to sign in; the studio is not shown |

**Then tell Claude.** Claude confirms three things:
- production records are unchanged;
- anonymous reads of `StudioSetting` still return nothing;
- the Test Data settings are back to 24 hours with intake open.

The seasonal greeting has no screen in the studio. It is edited in the Base44 dashboard under Data → StudioSetting, as before.

---

## C. Turning on email delivery

### C1. Studio alerts to info@oracollectivestudios.com
Base44 only emails registered users of the app until a custom domain is verified.

1. **You:** Base44 Dashboard → **Users** → **Invite user**:
   - Email: `info@oracollectivestudios.com`
   - Role: **User**. Choose Admin only if the studio will sign in to `/studio` with that address.
2. **You:** open the invitation in the info@ inbox and finish registering.
3. **Claude:** send one phone-only test inquiry in the preview on Test Data. A phone-only inquiry sends only the studio alert. Then check two things:
   - the automation log shows *Handed to email provider*;
   - the alert actually arrives in the info@ inbox, including spam.

Whether a user registered on the live app counts for Test Data emails isn't documented. If the test-data alert is still refused, the same check is done right after publishing, with one inquiry from a test address.

### C2. Confirmations to customers
These need the app's own domain, verified for sending.

1. **Decide which address the app lives at:**
   - If `oracollectivestudios.com` already shows another website you want to keep, use a subdomain such as `studio.oracollectivestudios.com`.
   - Otherwise use `oracollectivestudios.com` with `www`.
   - Email links already accept the domain and any subdomain of it.
2. **Connect the domain.** Dashboard → **Domains** → add the domain. Add the records Base44 shows at your DNS provider, then click **Verify**. This can take up to 48 hours.
   - **Do not change the MX records.** They keep the info@ inbox working.
   - This changes where that address points. Pick the moment, because it is part of going live.
3. **Set the sending address.** Dashboard → Domains → **Sending address** → **Use your domain**:
   - Sender name: `ORA Collective Studios`
   - Address: `info`, so customer replies land in the studio inbox
   - Add the CNAME records shown, plus a DMARC record: `TXT _dmarc  v=DMARC1; p=none; rua=mailto:info@oracollectivestudios.com`
   - Click **Verify** and wait until the status is **Active**.
4. **Claude:** send two test inquiries in the preview on Test Data:
   - one using `info@oracollectivestudios.com` as the customer email;
   - one using a second inbox you control and name.

   Then confirm:
   - both confirmations arrive, including the inbox they land in rather than spam;
   - the links point to the studio's address;
   - the studio alert arrives at info@.
5. **Know the costs and limits:**
   - Each custom-domain email uses about 2 integration credits.
   - Pro allows 2,000 emails an hour.
   - Past 50 public submissions in an hour, emails are held. They show under **Automations → Failed** with *Retry*.
