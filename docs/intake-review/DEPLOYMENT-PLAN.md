# Deployment plan: PR #1 → ORA Client Studio (Base44)

**Status (2026-12-09): released.** PR #1 was merged (`2e49e3e`) and published to production at 05:55 UTC. Live verification passed (§17). The custom domain is the next step and waits for your approval (DOMAIN-SETUP.md).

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
| **Entity schemas and access rules** (`base44/entities`) | **No.** One set is shared by main, every branch and the published app. Importing a GitHub branch applies **none** of its entity files: a branch can only add, and `required` and `rls` always come from main (confirmed in §7). A pull into main, or a direct schema update, applies to the live app at once. |
| **App users** | **No.** Test and production share them. |
| **Emails and outside services** sent from test mode | **No.** They are real. Use inboxes you control. |
| **Published app** | Always uses production data. |

**Test data separates records, not code or schema.** Importing this PR's branch changed nothing in production, but it also did **not** close the exposure. The three schema changes reach production only through `main` or a direct schema update.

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
| 3 | Import `claude/new-chat-129r5a` from GitHub | done | None. Schemas unchanged, so the exposure stays open (§7). |
| 4a | **Close the exposure:** set `StudioSetting` read to admins only, the one rule change | done (§8) | Exposure closed; no records changed |
| 4b | Apply the three remaining schema changes, then test on test data | done (§10) | Fields and entity added; one required field relaxed. No records changed. Production schemas now equal PR #1. |
| 5 | Branch preview on test data (`?base44_data_env=dev`): email lead with JPG and PDF, phone lead | done | None. Both leads were stored under Test only (§7). After step 4, re-run them to exercise the rate limiter and the greeting fields. Studio pages need your sign-in. |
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

- **Never re-apply the old `StudioSetting` read rule (`{}`).** Since §8 it is admin-only in production, and every rollback must keep it that way.
- **Site: use the GitHub revert below, not a checkpoint restore.**
  - Base44's checkpoint restore brings back code, functions **and schemas**. Checkpoint `6b10ac42df48c2e211c6e777`, the version live today, predates the §8 lockdown, so restoring it would re-open `StudioSetting`.
  - Use a checkpoint restore only if GitHub is unavailable. Then immediately confirm `StudioSetting` read is admin-only (§16).
  - The tested procedure (§16) reverts the merge but keeps `base44/entities` from the PR, then publishes from the editor.
- **Schema:** nothing to undo. The changes delete no data. Removing `SubmissionThrottle` is harmless.
- **Data:** none of these steps changes existing records. If records are ever damaged, restore from the CSV exports or the private snapshot.
- **Branch:** deleting the imported branch discards its page code but **not** its schema changes, which are already live (intended).

## 6. After launch

- Revoke the full-access token "ORA intake", or replace it with a narrower one.
- Remove the old, unused API-key credential from the cloud environment settings.
- Before paid ads, confirm `SubmissionThrottle` shows different hashes from two different networks (see REVIEW.md §8).

## 7. Results so far (2026-12-08)

### Prerequisites
| Prerequisite | Result |
| --- | --- |
| Private backup outside the session | ✅ Uploaded to the studio's Google Drive, owner-only. Holds 11 records, 15 schemas, email templates and app config. No credentials. |
| Test Data | ✅ Turned on (`dev_environment_enabled`). The test database started empty while production kept its 1, 1, 1 and 2 records. The published site still reads production. |
| Published `fe1aa34` with an admin-only `StudioSetting` | ✅ Compatible (details below). |
| Import cannot delete entities, change records or publish | ✅ No live entity is missing from the PR. The changes are additive or tighten access. The import changes neither the publish target nor any records. |

Why `fe1aa34` is compatible with the admin-only rule:
- The only anonymous reader is `useStudioSettings` on `/begin`. If the read is refused (an error) or returns nothing (an empty list), it keeps its defaults, and those defaults match the live record: intake open, 24 h, the same hours.
- Every order, inquiry and studio function reads settings through the service role, so the rule doesn't affect it.
- The admin settings page reads as an admin, which the rule allows.

### Import
Base44 branch `6b18207b1dffac57d02ff9f0`, from GitHub `claude/new-chat-129r5a` at `11b2eec`. Base44 added one commit to that branch, `d0fe693`, which bumps `@base44/sdk` from 0.8.64 to 0.8.65.

Production after the import:
- deployment `…-git-fe1aa3487b25`, checkpoint `6b10ac42…` and publish time unchanged;
- every production table byte-identical;
- the same 15 entities.

**Not as planned:** the live schemas are unchanged too. Anonymous `StudioSetting` reads still return the two addresses.

### Branch preview on test data
| Lead | Result | Stored in |
| --- | --- | --- |
| `ORA-2026-0001`: email lead, JPG and PDF uploaded anonymously | Accepted; both files in private storage | **Test** only |
| `ORA-2026-0002`: phone-only lead | Accepted | **Test** only |

Every request to the app and its server functions carried the test-data pin.

Contacts were reserved test values (`example.com`, a 555 number).
- **All 3 email attempts were refused** by Base44: emails to people who aren't registered app users need a verified custom domain. That covers both studio alerts to the default studio inbox and the client confirmation.
- **The rate limiter failed open as designed,** because `SubmissionThrottle` doesn't exist in the live schema yet.

### Published site after the import
- `/` and `/begin` render, with intake open and no page errors.
- `/studio` redirects to sign-in.
- Admin data reads work.
- `/order` is a 404, as it already was: it is not a public route at `fe1aa34`.

## 8. Targeted security fix (applied 2026-12-08 16:40 UTC)

**Authorized scope:** the `StudioSetting` read rule only, in app `6b10371899fcac0713172fd2`. The "(Copy)" app was not touched.

### Before
- Production `StudioSetting`: 1 record, `intake_open` = `true`.
- Backup intact:
  - the Drive copy is private and unchanged since upload, 16,285 bytes, SHA-256 `4251a860…25f2`;
  - no production record has changed since it was taken.

### Change
- **Call:** `PUT /api/apps/{id}/entity-schemas/StudioSetting`.
- **Body:** the live definition with one value changed: `rls.read` from `{}` to `{"user_condition":{"role":"admin"}}`.
- **Unchanged:** fields, defaults and the create, update and delete rules.

### Production permission configuration now
| Operation | Rule |
| --- | --- |
| read | `{"user_condition":{"role":"admin"}}` (was `{}`, anyone) |
| create | `{"user_condition":{"role":"admin"}}` (unchanged) |
| update | `{"user_condition":{"role":"admin"}}` (unchanged) |
| delete | `{"user_condition":{"role":"admin"}}` (unchanged) |

### Verification
| Check | Result |
| --- | --- |
| Anonymous read, through the site and the Base44 API origin | Empty list; direct record lookup 404. Neither address appears. Same behaviour as the already-locked `Project`. |
| Admin read | Returns the record, with both addresses. |
| Admin edit | Update rule unchanged. The settings page saves through the server's service role (`studioUpdateSettings`). No test write was made, to keep production records unchanged. **Saving once from `/studio/settings` while signed in is the remaining manual check.** |
| Published homepage and guided intake (`fe1aa34`), desktop and iPhone | `/` and `/begin` return 200 with no page errors. The page's settings read now returns `[]`, so intake stays open (defaults). Choosing a purpose and pressing Continue reaches step 02 of 04. Nothing was submitted. |
| Production records | All 15 tables identical: before and after the change, and since before the branch import. |
| After GitHub/Base44 sync | Still admin-only, and anonymous reads still denied, through 16:49 UTC. That includes after two commits were pushed to the imported branch. **Base44 has not pulled those commits yet:** it pulls automatically only while the editor is open. So a real pull has not yet been observed. See *Durability* below. |

### Durability
- **Main.** `main` still holds the old `StudioSetting.jsonc` (`read: {}`), and the app's code comes from it.
  - Base44's docs say a pull "applies only what is new since the last pull, and does nothing when the app is already up to date". So only a new commit to `main` that touches the entity files rebuilds the model. An entity edit made in the editor on main would too.
  - Merging PR #1 brings the same admin-only rule, so the merge keeps the fix.
- **Branches.** A branch pull cannot change `rls` (branches can only add).
- **Checks to repeat:**
  1. Read `rls.read` and make an anonymous request once someone has opened the editor (which triggers a pull).
  2. Do the same right after the merge.
  3. If the rule ever reads `{}`, re-apply this section's `PUT` at once.

## 9. Remaining schema changes (applied 2026-12-08; see §10)

All three are already in PR #1's `base44/entities`. Production matches PR #1 everywhere else.

| Entity | Change | Existing data |
| --- | --- | --- |
| `StudioSetting` | Add optional `seasonal_note_enabled` (default `true`), `seasonal_note_greeting`, `seasonal_note_reference` and `seasonal_note_verse` | None. The current record keeps its values; the page uses the approved default greeting. |
| `Project` | `client_email` no longer required; its description notes phone-only clients | None. Phone-only leads can be saved. |
| `SubmissionThrottle` | New admin-only entity: `key`, `form` and `attempt_at` | Starts empty |

**How to apply.** Same route as §8: one `PUT` per entity, using the PR's files, plus one `POST` for the new entity. Never sync all entities at once (`PUT /entity-schemas`), because it deletes any entity left out. The published `fe1aa34` site ignores all three changes.

**Test plan once applied,** in the branch preview on test data:
1. Re-run the email lead (JPG and PDF) and the phone-only lead.
2. Submit 6 times quickly; the 6th must be refused with 429 and `Retry-After`. Check that `SubmissionThrottle` rows hold hashes, not addresses.
3. Add a test `StudioSetting` with `seasonal_note_enabled` = `false`: the greeting must be gone from the first HTML. Switch it back on with edited text: it must change with no flash.

### PR #1 status
- Mergeable (`clean`), 0 commits behind `main`, no conflicts.
- No CI checks are configured on the repository.
- It includes one Base44 commit, `d0fe693`, which bumps `@base44/sdk` from 0.8.64 to 0.8.65. With it:
  - 44 of 44 unit tests pass;
  - 65 of 65 browser checks pass, including the four axe WCAG 2.1 AA checks;
  - lint is clean and the build succeeds.

**Merging changes the app's `main` at once:** code and all PR schema files. The published site changes only on Publish.

## 10. Schema changes applied and test-data results (2026-12-08)

### Applied in production, one call each
| # | Call | Change |
| --- | --- | --- |
| 1 | `PUT entity-schemas/StudioSetting` | Live definition plus the 4 optional `seasonal_note_*` fields. Access rules unchanged (read stays admin-only). |
| 2 | `PUT entity-schemas/Project` | `client_email` removed from `required`; description updated |
| 3 | `POST entity-schemas` | New admin-only `SubmissionThrottle` |

**Before:** the backup was confirmed intact, and production differed from PR #1 by exactly these three changes.

**After each change:**
- all production records were identical;
- anonymous `StudioSetting` reads returned `[]`;
- the read rule stayed admin-only.

**Result:** every live entity now equals PR #1's `base44/entities`. No full entity sync was used.

### Tests in the branch preview, on test data (`?base44_data_env=dev`)
| Test | Result |
| --- | --- |
| Email-only inquiry with real JPG and PDF | **Pass.** `ORA-2026-0001`, `-0003` and `-0009` |
| Phone-only inquiry | **Pass.** `-0002`, `-0004` and `-0010` saved with no email address |
| Projects and private files persist | **Pass.** 15 test projects and 6 files, all in Test and none in Production. Files are stored under `private/`, and downloads through signed links match the originals byte for byte. See the note below. |
| Greeting off, then on with edited text, then back to the approved text | **Pass.** Each state is decided in the first HTML, desktop and iPhone, with 0 changes after first paint. Production settings untouched. |
| Six submissions from one network; the 6th refused | **Fail in the preview.** All six were accepted and no attempt was recorded, in two runs. See below. |
| Attempt records hold hashes, not IPs | **Not shown live:** no records were written. Covered by unit tests. |
| Two separate networks | **Not run.** This environment has one network. |
| Admin settings and studio operations | **Not run.** The preview isn't signed in; it needs you. |
| Emails | All attempts refused by Base44: no verified custom domain |

**Why the limiter recorded nothing.** The preview sandbox still runs the code from import time, `11b2eec`; GitHub pulls update the branch record, not the running sandbox. That code records an attempt whenever it gets the visitor's IP and Base44 answers. Two runs with the table in place recorded nothing. The likely cause is that the preview passes no `cf-connecting-ip`. It fails open, so no lead was lost, but **the limit is unproven until it is seen working.**

### Rate limiter hardening (commit `fa22824`, PR #1)
| Concern | Before | Now |
| --- | --- | --- |
| Hash secret | SHA-256 with a constant from this public repository. Anyone with a stored key could recover the IPv4 address by trying all 2³² addresses. | **HMAC-SHA-256 keyed with the app secret `SUBMISSION_HASH_SECRET`**, read with `secrets.get` from `base44:runtime`. The constant is only a fallback until the secret is set. |
| Concurrent submissions | Read the count, then write: a burst all passed on the same count | Write first, then rank by arrival. 12 simultaneous submissions → exactly 5 allowed, and refused ones remove their record. |
| Base44 unavailable | An error let the submission through; a hanging call held the lead indefinitely | Error **or** more than 2.5 s → the submission goes through and a warning is logged. Seen live: before `SubmissionThrottle` existed, submissions went through. |
| Seeing it work | Logs not readable | `X-ORA-Throttle: counted\|limited\|not-counted:<no_ip\|error\|timeout>; hmac\|fallback-hash`. It never contains the address or the key. `live-verify.cjs` now requires `counted; hmac`. |

**Checks:** 49 of 49 unit tests pass; the new HMAC, concurrency and timeout tests fail against the old code. 65 of 65 browser checks pass, including axe. Lint is clean. The build keeps the limiter out of the browser bundle.

### Note on private files
Base44 issued a working signed link to an **anonymous** caller who supplied a file's storage path. Private files are therefore protected by their unguessable path (a 128-bit random part), which only the uploader and admins ever see: `ProjectFile` is admin-only.

The same means let anonymous callers reach Base44's built-in integrations, possibly `SendEmail` too. That was **not tested**, because a test would send email. **Before connecting the custom domain, confirm with Base44 that anonymous visitors cannot call `SendEmail`;** a verified domain would let it email anyone.

## 11. Remaining before publication
1. **You:** add the app secret `SUBMISSION_HASH_SECRET` under Dashboard → Secrets. Use a long random value, 32 or more characters; never share it in chat.
2. **You:** open the imported branch in the Base44 editor, so its sandbox loads `fa22824`. **Me:** re-run the six submissions on test data and read `X-ORA-Throttle`.
   - If it reads `not-counted:no_ip`, the preview can't prove the limit, and it is checked on production in step 7.
3. **You,** in the branch preview, signed in, on test data:
   - save Studio settings;
   - open a test project, change its stage, add a note;
   - from a phone on mobile data, submit once through the testing link. Its `SubmissionThrottle` key must differ from this network's.
4. **You:** connect and verify the custom domain, after checking the `SendEmail` question above. Then test the studio alert and client confirmation with inboxes you control.
5. **Approve:** merge PR #1. `main` then carries the same entity files as production, which also makes the security rule durable.
6. **Approve:** Publish from the editor (never `base44 deploy`).
7. **Me:** run `live-verify.cjs` on production:
   - anonymous access refused;
   - greeting with no flash;
   - email and phone leads;
   - `X-ORA-Throttle: counted; hmac`;
   - a 6th submission refused.
8. Afterwards:
   - revoke or narrow the "ORA intake" token;
   - remove the old unused credential from this environment;
   - optionally clear test data (Data → Test).

## 12. Studio notification recipient (2026-12-08)

- **Production setting:** `StudioSetting.studio_email` (and `default_owner_email`) is already exactly the confirmed business address, with no stray whitespace. Nothing was changed.
- **Delivery test:**
  - **Setup:** in the branch preview, on test data, the test settings were set to the same address. Then a phone-only test lead (`ORA-2026-0016`) was submitted, so only the studio alert was sent.
  - **Result:** **Not delivered.** Base44 refused the send: "Emails to people who aren't registered users of this app need a verified custom domain."
  - **Inbox check:** nothing arrived in the studio inbox, archive, trash or spam. No Base44 notification has reached it in the last 14 days.
- **Cause:** the studio address is not a registered app user, and the app has no verified custom domain.
- **Fix, either of these** (both are settings changes that need your approval):
  1. Connect and verify a custom domain, the lasting fix. It also unblocks client confirmations; see the `SendEmail` caution in §10.
  2. Register the studio address as an app user, which unblocks studio alerts only.
- **Then:** repeat this test and confirm the alert arrives in the inbox.

## 13. Final launch blockers: investigation and fixes (2026-12-08)

**Preconditions not met yet.** At the time of this check:
- The app had no secrets: `GET secrets` returned `{}` on main and on the branch.
- The branch sandbox still served the old limiter, read with `sandbox-bridge/read_file`. It still has `HASH_PEPPER`, no `X-ORA-Throttle`, and no `HASH_SECRET_NAME`.

The six-submission run therefore waits for both steps in §11.

### Client IP on Base44
- **Production workers.** Base44's own worker runtime source (`functions-compiler/src/worker-entry.ts`) says: "Real client IP is in the `cf-connecting-ip` header."
- **Proxy chain.** Both the published site and the preview answer through Cloudflare → `uvicorn` → Caddy (`via: 1.1 Caddy`, `x-render-origin-server: uvicorn`).
- **What is unproven.** That `cf-connecting-ip` reaches the server function unchanged and cannot be forged has not been shown live.
- **Why the preview recorded nothing.** The preview is a dev server behind that proxy chain. The likely reason is that no `cf-connecting-ip` arrives there.
- **How it will be proven.** A request sent with `X-ORA-Diagnose: ip` now gets `X-ORA-Seen-Address`. That header lists the forwarding headers the server received for that same request: the caller's own address and the proxies in front of the app, nothing else. It shows directly whether:
  - the header is present;
  - it holds the visitor's address or a proxy's;
  - a forged `CF-Connecting-IP` from the client gets through.

### Limiter: no longer dependent on the IP alone
Each public submission is now counted in three buckets, and all must have room:

| Bucket | Key | Limit | Stops |
| --- | --- | --- | --- |
| ip | HMAC of `cf-connecting-ip` | 5 / 15 min, 20 / day | one visitor repeating |
| contact | HMAC of the reply-to email or phone | 3 / 15 min, 6 / day | flooding one person's inbox from many addresses |
| global | `"global"` | 50 / hour | a distributed flood, or a host that passes no IP |

How it behaves:
- A refused attempt removes its records from every bucket.
- The limiter still fails open on a Base44 error or after 2.5 s.
- The studio contact dialog (`sendStudioMessage`) was unguarded and is now guarded.
- `X-ORA-Throttle` now ends with `buckets=ip,contact,global` or `limited-by=<bucket>`. It still never carries an address, a contact or a key.

### Email safety
- **Direct sending is blocked.** Anonymous calls to `Core/SendEmail`, `InvokeLLM`, `GenerateImage` and `ExtractDataFromUploadedFile` are refused by Base44: "blocked from direct app-runtime calls". This was checked with empty requests; nothing was sent.
- **Uploads.** `UploadFile` and `UploadPrivateFile` are open; the intake form needs that.
- **File links.** `CreateFileSignedUrl` is refused for an unknown path. Every entity is admin-only for read and write. Anonymous `User` reads return 401.
- **Private files.** Other people's private files are reachable only with their unguessable storage path, which is never returned to anyone but its uploader and admins.
- **Fixed: forged link host.** Links in emails were built from `X-Forwarded-Host`, which the visitor controls. Links now use only:
  - the published host;
  - oracollectivestudios.com;
  - this app's branch previews.

  Any other host falls back to the published address.
- **Fixed: links and markup in visitor text.** The visitor-written first name and project title in customer confirmations now have links and markup removed. A name made only of a link becomes "friend": "We have your idea, friend."

### Checks
- 56 of 56 unit tests pass. That includes new tests for the contact and global buckets, the global ceiling, concurrent submissions to one contact, link hosts, and email text.
- 65 of 65 browser checks pass, including axe.
- Lint and build are clean, and none of this code is in the browser bundle.

### PR #1
Open, `mergeable: true`, `mergeable_state: clean`. It is 16 commits ahead of `main` (`fe1aa34`) and 0 behind.

## 14. Live rate-limit test on test data (2026-12-09)

**Setup**
- `SUBMISSION_HASH_SECRET` is set on main and on the branch.
- The branch sandbox's four server files matched `39635bf` exactly.

**Run 1:** six submissions, each with a different contact. All six were accepted, and every response read `X-ORA-Throttle: not-counted:error; hmac; buckets=none`.
- **Bug:** with an options object, `filter()` returns `{ items, has_more, next_cursor }`, not an array. Every attempt was recorded, then the ranking failed, and the limiter failed open.
- **Fixed** in `e21645d`. The unit-test store now returns the SDK's page shape, and 8 tests fail against the old code.
- The fix was pulled into the branch with `github/sync?branch_id=…` and confirmed in the sandbox.
- The 19 orphaned test-data rows were removed.

**Client address, seen live** (`X-ORA-Diagnose: ip`):
- Example: `cf-connecting-ip=160.79.106.228; x-forwarded-for=160.79.106.228, 172.71.147.52, 10.194.217.125; true-client-ip=160.79.106.228`.
- Cloudflare's edge sets it, and it matches the first `x-forwarded-for` hop.
- A request with forged `CF-Connecting-IP`, `True-Client-IP`, `X-Forwarded-For` and `X-Real-IP` was refused with HTTP 403 before reaching the app.
- This test environment's outbound address changes on every request (`160.79.106.x`), so the per-IP limit cannot be triggered from here. It needs one real network.

**Run 2:** six submissions to one contact.

| # | Result | Headers |
| --- | --- | --- |
| 1 | HTTP 403 at the edge (forged IP headers) | none from the app |
| 2–4 | accepted, ORA-2026-0023…0025 | `counted; hmac; buckets=ip,contact,global` |
| 5–6 | **HTTP 429**, rate-limit message | none (see below) |

Records: 9 rows = 3 accepted × 3 buckets:
- one contact key ×3;
- 3 different IP keys;
- `global` ×3.

**Run 3:** global ceiling. With 46 synthetic `global` rows added (test data, removed afterwards) on top of 3 real ones, the 50th submission was accepted (ORA-2026-0026) and the 51st was refused with **HTTP 429**. The bucket held exactly 50 rows, and the refused attempt left none.

**Records**
- Every key is 64-hex or `global`.
- No raw IP and no email appears in any record.
- No key equals an unkeyed SHA-256 or the fallback hash of the addresses or contact used, so the secret is in effect.
- Production `SubmissionThrottle` holds 0 rows, and the production fingerprint is unchanged.

**Refused responses carry no `X-ORA-Throttle` or `Retry-After`.** TanStack Start rebuilds the response when a server function throws: it keeps the status and drops custom headers. The refusal reason above was read from the records.

**Still to prove:** the 6th submission refused by the per-IP limit, from one real network such as a home connection or phone. It cannot be done from this environment.

## 15. Release preparation (2026-12-09, commit `f943777`)

| Item | Outcome |
| --- | --- |
| Retry-After / X-ORA-Throttle on 429 | **Not possible in TanStack Start 1.x without breaking the forms.** An error response is rebuilt from the status alone, so custom headers are dropped. A thrown `Response` keeps its headers, but it reaches the browser as a *raw success*: the form would treat a refused inquiry as sent. Instead, the message now gives the actual wait. Seen live: "…Please try again in about 12 minutes. Your answers are still here." All four forms keep their entries on any error; the saved draft is cleared only after success. Refusals are logged on the server with their reason. |
| IP diagnostic | **Removed.** Live, a request carrying `X-ORA-Diagnose: ip` gets no `X-ORA-Seen-Address`. A unit test guards against its return. |
| Site-wide limit | **It can no longer refuse anyone.** One attacker rotating addresses and contacts could spend 50 an hour and lock out every real inquiry. Past the ceiling, inquiries are now saved and their emails held: logged under Automations → Failed with Retry, with the existing "studio will follow up" confirmation screen. Live, after the ceiling was exceeded, ORA-2026-0030 was accepted with `X-ORA-Throttle: counted; hmac; buckets=ip,contact,global; emails-held`, and both emails were logged as held. IPv6 visitors now count by /64. |
| Remaining flood risk | A distributed flood can still create junk inquiries (each address limited to 5 per 15 minutes, each contact to 3), but it can neither block real ones nor send mail through the studio. If that ever happens, the next step is a bot check such as Cloudflare Turnstile. That is a new feature, so it is not added now. |
| Per-IP procedure, studio acceptance test, email activation | `ACCEPTANCE-TESTS.md`, sections A, B and C |
| Production | Records unchanged: 15 tables and 16 entities match the fingerprint. `StudioSetting` is admin-only for every operation. Anonymous list returns `[]`; by id returns 404. Production `SubmissionThrottle` holds 0 rows. `main` is still `fe1aa34`. |

Checks: 59/59 unit tests (new: email hold, IPv6 /64, refusal message, diagnostic removed), 65/65 browser checks including axe, lint and build clean. The branch sandbox serves `f943777`, confirmed file by file.

## 16. Final launch preparation (2026-12-09, PR head `06f06b4`)

### State checked today

- **PR #1:** open and mergeable ("clean"); 22 commits; no CI configured.
  - `main` has moved to `062cf18`, Base44's bot commit "Update base44 packages". It raises `@base44/sdk` to 0.8.65, which the PR already has.
  - A local trial merge into `062cf18` succeeds, and the merged tree is identical to the PR head.
  - At the PR head: `npm test` passes 59/59, and `npm run build` succeeds.
- **Live today:**
  - checkpoint `6b10ac42df48c2e211c6e777`, git `fe1aa34`;
  - the homepage still says "Order custom apparel".
- **Production permissions:**
  - `StudioSetting` and `SubmissionThrottle` are admin-only for read, create, update and delete. The PR's `.jsonc` files match.
  - Anonymous list returns `[]`; anonymous read by id returns 404.
  - Production `SubmissionThrottle` has 0 rows.
- **Production data:** the fingerprint of all 15 entities and the schema list is unchanged from the baseline, before and after today's tests.
- **IP diagnostic:** there is no `X-ORA-Diagnose` or `X-ORA-Seen-Address` anywhere in `src/` at the PR head. Live responses confirmed this in §15.

### Studio acceptance test: 14 of 14 pass

Run on the branch preview, on test data, signed in as the app owner through Base44's one-time sign-in (`embed-url`). All 9 server calls in the run carried the test-data pin.

| # | Result |
| --- | --- |
| 1 | Command centre: New inquiries 30 |
| 2 | Search `ORA-2026-0030` shows only that row. *Inquiry received* lists 30; *Scope review* lists 0. |
| 3 | 0017 shows T-shirts, 50–99 and Artwork ready in the brief and line items |
| 4 | JPG: HTTP 200, `image/jpeg`, JPEG signature. PDF: HTTP 200, `application/pdf`, `%PDF` signature. |
| 5 | Status *Scope review* and next action kept after a reload. New 30→29, Scope review 0→1. |
| 6 | The internal note is kept, marked "Internal", and stored with `visible_to_client` false |
| 7 | "Update from the studio" appears, marked "Client visible" |
| 8 | Task added, then marked done; still done after a reload |
| 9 | File review: Reviewed → Reopen after a reload → Reviewed after a reload |
| 10 | The Failed filter lists the "verified custom domain" and "held" email failures. Retry was not pressed. |
| 11 | Studio email and default owner both read `info@oracollectivestudios.com` |
| 12 | Response target 25, then 24; each kept after a reload |
| 13 | With intake closed, a fresh visit shows "The studio is at capacity". A visitor who already had the form open and pressed Send got HTTP 423 with "The studio is not accepting new projects right now.", and the answers were kept. After reopening, the next submission was accepted (`ORA-2026-0031`). |
| 14 | After sign-out, `/studio` redirects to `/login?returnTo=/studio`; no token is left |

Test data afterwards: response target 24, intake open.

### Release procedure, after approval only

1. **Back up:** create a production data checkpoint (Base44 data versions). Note the current code checkpoint `6b10ac42df48c2e211c6e777`.
2. **Merge** PR #1 into `main` on GitHub with a merge commit (not squash), so the rollback below stays a single `git revert -m 1`.
3. **Publish** from the Base44 editor on `main`. Never `base44 deploy`.
4. **Verify** on `https://uppish-ora-studio-flow.base44.app`:
   - run `tests/live/live-verify.cjs`;
   - the homepage is the approved intake;
   - the throttle header reads `counted; hmac; buckets=ip,contact,global`;
   - anonymous `StudioSetting` reads still return nothing;
   - production data is unchanged apart from the labelled test leads, which are then deleted.
5. **Domain:** DOMAIN-SETUP.md §2, then the delivery tests in DOMAIN-SETUP.md §5. After that, the one-line `PUBLISHED_ORIGIN` change.

### Rollback procedure (rehearsed locally 2026-12-09)

```sh
git checkout main && git pull
git revert -m 1 --no-edit <merge-commit>
git checkout <merge-commit> -- base44/entities   # keep admin-only entity files
git commit -m "Roll back site code; keep admin-only entity files"
git push origin main
```

Then **Publish** from the editor and confirm anonymous `StudioSetting` reads still return `[]`.

In the rehearsal:
- the result matched `062cf18` exactly outside `base44/entities`, so it is the code live today;
- it matched the PR exactly inside `base44/entities`;
- it built.

Data needs no rollback: the release changes no existing records. If records are ever damaged, use the data checkpoint from step 1.

If the domain is already connected, rollback leaves DNS as it is, and the domain serves the restored site.

## 17. Production release (2026-12-09)

| Step | Result |
| --- | --- |
| 1. Backup | Base44 data checkpoints are **not available** on this plan: the API answers "Version history is not enabled for this workspace" (403). A full export was made instead and stored privately in Google Drive, owner-only: "ORA Client Studio backup 2026-12-09 pre-release (private - production records).tar.gz". It holds all 16 entities (11 records), the schemas, the app configuration, the email templates and the code checkpoints. The Drive copy was downloaded again and matches: SHA-256 `1aeb6d22bc63134a63ca8694d08d55ef7d6f5e3826b4046b3395bbd0db2ac80b`, and all 27 file checksums. |
| 2. Merge | Rechecked first: mergeable and "clean". Both `.jsonc` files are admin-only. Merged with a merge commit: **`2e49e3e`**. Base44 pulled `main` (24 commits) and built saved version **`6b18ed063e1638d6d370887e`**. Afterwards, production rules are still admin-only and anonymous `StudioSetting` reads still return `[]`. |
| 3. Publish | That saved version was published with Base44's publish endpoint, the editor's Publish action, at 05:55:02 UTC. This was not the CLI deploy. Live: `2e49e3e`. `SUBMISSION_HASH_SECRET` is present on main. |
| 4. Live verification | `live-verify.cjs`: **14/14**. Anonymous reads of `StudioSetting`, `SubmissionThrottle`, `Project`, `ProjectFile` and `ClientProfile` are all refused. The page carries no private settings or studio address. No greeting flash. Anonymous JPG and PDF uploads work. Rate-limit header: `counted; hmac; buckets=ip,contact,global`. Email lead and phone lead were both saved. |
| | Signed in, on the live site: **9/9**. The homepage is the intake ("Begin your project"; the old "Order custom apparel" is gone). Anonymous `/studio` → `/login`. The dashboard lists the test leads. Both private files open through signed links with the correct JPG and PDF signatures. Status, next action and internal note are kept after a reload. The phone lead shows its number. The Failed automations show "verified custom domain". Settings read correctly and were not saved. Sign-out works. |
| | Live rate limit: the 4th submission in 15 minutes for one contact was refused with HTTP 429 and "Please try again in about 12 minutes. Your answers are still here."; the answers were kept. Throttle keys are 64-character hashes (plus `global`), with no IP or email. |
| 5. Records | The four labelled test leads (`ORA-2026-0002` to `0005`) and their 35 related rows were deleted, along with 12 throttle rows: 39 deletions, all HTTP 200. **Every production record now equals the backup.** The only difference is the owner's `User.updated_date`, from the admin sign-in. The two uploaded test files remain in private storage, unreferenced. |
| 6. Rollback | Not needed. The procedure in §16 stands. The merge commit to revert is `2e49e3e`. |

Not yet working, as expected: email to anyone who is not a registered user (customers and info@). It starts once `oracollectivestudios.com` is verified (DOMAIN-SETUP.md §5). **Do not advertise until both deliveries are confirmed.**

