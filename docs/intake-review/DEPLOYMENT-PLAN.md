# Deployment plan: PR #1 → ORA Client Studio (Base44)

**Status: not executed.** Nothing has been merged, imported or published. Each step marked **you** or **approve** waits for you.

**Evidence (read-only, 2026-12-08):**
- the Base44 Apps API, read with your access token (GET requests only);
- docs.base44.com;
- the Base44 CLI source (`base44@0.3.11`);
- this repository.

## 1. The target

| Item | Finding |
| --- | --- |
| App | **ORA Client Studio**, ID `6b10371899fcac0713172fd2`. Published at `uppish-ora-studio-flow.base44.app`, open to visitors without sign-in. The "(Copy)" app is not used. |
| Code source | Connected to `EXODUS-OPS414/ora-client-studio` with 2-way sync. The webhook is active, so **a merge into `main` reaches the app's `main` within moments.** Main protection: off. |
| Live version | Commit `fe1aa34` (= `main`), deployment `6b10371899fcac0713172fd2-git-fe1aa3487b25`, code checkpoint `6b10ac42df48c2e211c6e777`, published 2026-12-03. |
| Plan | Workspace on **Pro**. |
| Custom domain | **None connected.** No custom email domain. |
| Test data | **Not turned on.** The app has no test database yet. |
| Data backups (Backup & Restore) | **Not available.** It needs Elite or higher; the API answers `needs_upgrade`. |
| Branches | None. |
| Live data | 1 project, 1 client profile, 1 settings record and 1 user. No uploaded files. |

### Live entities compared with PR #1

All 15 live entities exist in the PR, so nothing would be deleted.

| Entity | Change | Effect on existing data |
| --- | --- | --- |
| `StudioSetting` | `rls.read` changes from public to **admins only**; 4 optional `seasonal_note_*` fields are added | None. **This is the fix for the confirmed exposure:** today an anonymous request returns `studio_email` and `default_owner_email`. |
| `Project` | `client_email` is no longer required | None. Phone-only leads can now be saved. |
| `SubmissionThrottle` | New, admin-only | Starts empty |
| The other 13 | Identical | None |

## 2. What is isolated and what is not

| | Isolated from production? |
| --- | --- |
| **Records** in preview or a testing link with **Test data** on | **Yes.** A separate, initially empty database. |
| **Page and site code** on a Base44 branch, in its preview | **Yes,** until it is merged *and* published. |
| **Entity schemas and access rules** (`base44/entities`) | **No.** One set is shared by main, every branch and the published app. A schema change from a branch, an imported GitHub branch or a GitHub pull applies to the live app at once. |
| **App users** | **No.** Test and production share them. |
| **Emails and outside services** sent from test mode | **No.** They are real. Use inboxes you control. |
| **Published app** | Always uses production data. |

**Test data separates records, not code or schema.** Testing this PR through a branch therefore applies its three schema changes to production as soon as the branch is imported. All three are additive or tighten access, and the first closes the exposure. The page code stays unpublished.

## 3. Backup (taken; repeat right before go-live)

A read-only snapshot of the live app was taken on 2026-12-08:
- app configuration;
- all 15 entity schemas;
- every record in all 15 entities, including users;
- both email templates (`StudioInquiryAlert`, `InquiryConfirmation`) with their HTML;
- code checkpoints, GitHub link and domains.

It was stored outside the repository because it holds personal data and this repository is public.

**Also, you:** in Dashboard → Data, export each table as CSV and keep the files privately. Base44 keeps no data history on Pro.

Code rollback points:
- commit `fe1aa34`;
- code checkpoint `6b10ac42df48c2e211c6e777`.

## 4. Simplest safe launch path

| # | Step | Who | Production effect |
| --- | --- | --- | --- |
| 1 | Dashboard → Settings → Advanced Capabilities → turn on **Test Data** | you | None (creates an empty test database) |
| 2 | Export CSVs (§3) | you | None |
| 3 | In the editor: Switch branch → **Import from GitHub** → `claude/new-chat-129r5a` | **approve** | Schema changes in §1 go live. **The exposure closes.** The live site keeps working: its browser read of settings is refused and it falls back to "intake open". Page code stays unpublished. |
| 4 | Confirm the exposure is closed: `node tests/live/live-verify.cjs https://uppish-ora-studio-flow.base44.app 6b10371899fcac0713172fd2` (read-only part) | me | None |
| 5 | In the branch **preview with test data on**, or its **testing link**: email-only lead with a JPG and a PDF, phone-only lead, greeting on and off, studio pages | you and me | None, **if** the leads appear under Data → **Test** and **not** under Production. Check this on the first lead; if one reaches Production, delete it (they are labelled "ORA LIVE TEST"). |
| 6 | Merge PR #1 into `main` on GitHub | **approve** | The app's `main` updates. Published site still unchanged. |
| 7 | **Publish** from the editor, on main | **approve** | The new site goes live. |
| 8 | Live verification on production, with `--submit-test-leads` and your own inboxes, then the printed checklist. Delete the test leads. | you and me | Two labelled test leads |

Do not run `base44 deploy` from the CLI at any point. Since the GitHub link, the editor's Publish is the supported route, and mixing the two can revert one another.

### Notifications to people who aren't app users

Base44 sends email to unregistered recipients only when the app has a **verified custom domain**: the domain the app is served on, not a custom email domain.
- Today this affects the studio alert, if the studio inbox isn't a registered user, and every client confirmation.
- In that case the lead is still saved; the email failure is recorded on the project and in `AutomationLog`.

What's needed:
1. Connect a custom domain (Dashboard → Domains). Pro supports it, and the yearly plan includes a free domain for a year. DNS can take up to 48 hours.
2. Optional: under **Sending address**, send from your own address on that domain (3 CNAME records; about 2 credits per email instead of 1).
3. Interim for studio alerts only: make the studio inbox a registered app user.

Pro limits for unregistered recipients: 2,000 emails per hour and 2,000 different people per day; 30 per person per day. Emails must be transactional; marketing to non-users is blocked.

## 5. Rollback

- **Site:** in Version history, restore code checkpoint `6b10ac42df48c2e211c6e777` and publish. Or revert the merge commit on GitHub and publish.
  - **Either way, keep `base44/entities/StudioSetting.jsonc` at the PR version.** Restoring the old file re-opens the exposure, because schema files apply live.
  - Restore the site code but keep `base44/entities` from the PR.
- **Schema:** nothing to undo. The changes delete no data. Removing `SubmissionThrottle` is harmless.
- **Data:** none of these steps changes existing records. If records are ever damaged, restore from the CSV exports or the private snapshot.
- **Branch:** deleting the imported branch discards its page code but **not** its schema changes, which are already live (intended).

## 6. After launch

- Revoke the full-access token "ORA intake", or replace it with a narrower one.
- Remove the old, unused API-key credential from the cloud environment settings.
- Before paid ads, confirm `SubmissionThrottle` shows different hashes from two different networks (see REVIEW.md §8).
