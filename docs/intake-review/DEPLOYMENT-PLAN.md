# Deployment plan: PR #1 → Base44

**Status: not executed.** Nothing has been deployed. Every step below waits for your explicit approval of the target app and the change scope.

**Evidence base:**
- The Base44 CLI (`base44@0.3.11`), read from its published source. No command that contacts Base44 was run.
- This repository at the PR head.

**What I could not see:** this environment has no Base44 login, no app link, and no network route to `app.base44.com`. So nothing about the live app (its ID, current version or remote entities) could be observed from here. Those items are marked **confirm**.

## 1. Target

| Item | Finding |
| --- | --- |
| Application ID | **Confirm.** Not in the repository. `base44/.app.jsonc` (written by `base44 link`) is git-ignored and absent, and no `BASE44_APP_ID` or `VITE_BASE44_APP_ID` is set. The CLI takes the ID from, in order: `--app-id`, then `BASE44_APP_ID` (also read from `.env` / `.env.local`), then `base44/.app.jsonc`. |
| Deployment destination | The app's **production** site and its **shared** database. `base44 deploy` publishes live. The CLI has no staging environment, no dry run, and no per-resource selection on `deploy`. |
| Currently deployed version | **Confirm** in the Base44 dashboard. The CLI can't list site deployments. Record the live commit or version before deploying; it's your rollback point. `main` is at `fe1aa34`. |
| How production is published today | **Confirm.** If the app is published from the Base44 builder, a CLI `deploy` with `--git-hash` *uploads* the build but doesn't change production (`git_commit_hash_not_supported`). Also check whether Base44's GitHub integration publishes on pushes to `main`; if it does, **merging PR #1 would itself be a deploy.** |

## 2. Exactly what `base44 deploy` would change, for this repository

`deployAll` runs these stages in this order. Stages whose folder is absent from the repository are skipped.

| Stage | This repo | Effect |
| --- | --- | --- |
| App visibility | Not set in `base44/config.jsonc` | Skipped |
| **Entities** | 16 schemas in `base44/entities/` | **Full replacement** of the app's entity schemas, including access rules (`rls`). **Any entity that exists in the live app but not in this folder is deleted.** |
| Backend functions, actors, agent skills, agents, auth config, connectors | None in the repo | Skipped (empty lists are no-ops in the CLI code) |
| **Site** | TanStack build (`dist/client` + Worker) | Uploaded and **published to production**. Requires `--git-hash`, because `.wrangler/deploy/config.json` exists after a build. |
| Email templates (`base44/emails/*.html`) | 2 templates | **Not deployed** by `base44 deploy`. The live app must already have `StudioInquiryAlert` and `InquiryConfirmation`, or notification emails fail. The live test checks this. |
| Secrets, Worker bindings | None | Not deployed. Hosted Workers get no KV or rate-limit bindings. |

**Entity changes compared with `main`** (only if the live schemas match `main`, so **confirm**):

| Entity | Change | Effect on existing data |
| --- | --- | --- |
| `Project` | `client_email` no longer required | Loosens a rule only. Existing rows are unaffected. Phone-only leads can now be saved. |
| `StudioSetting` | `rls.read` changes from public to **admins only**; 4 optional `seasonal_note_*` fields added | No data change. The current live code reads `StudioSetting` from the browser on public pages; between the schema push and the new site going live, those reads are refused and fall back to defaults (intake shown as open). The admin settings page is unaffected. |
| `SubmissionThrottle` | **New**, admin-only | Starts empty. Holds one row per public submission: a hashed IP, the form name and a timestamp. |
| The other 13 entities | Unchanged | None |

## 3. Risks to rule out before any deploy

1. **Entity deletion.** In the Base44 dashboard, list the live app's entities and compare them with the 16 here:
   - `AutomationLog`, `ClientProfile`, `Organization`, `OrganizationMember`, `ProductionItem`, `Project`, `ProjectActivity`, `ProjectAssignment`, `ProjectFile`, `ProjectLineItem`, `StudioBoardNote`, `StudioMessage`, `StudioSetting`, `StudioTask`, `SubmissionThrottle`, `User`.

   If the live app has **any entity not on this list**, stop: deploying would delete it. Whether its rows can be recovered is unknown.
2. **No isolated preview.** Entities and data are shared by every version of the site, and `deploy` publishes live. A "preview" on the same app is not isolated from production.
3. **Back up data first.** Export `Project`, `ProjectFile`, `ClientProfile`, `StudioSetting` and `User` from the data dashboard.
4. **A stale `dist/` falls back to a static upload.** If `.wrangler/` is missing but `dist/` exists, the CLI uploads all of `dist/`, including `dist/server`, as static files, after entities have already been pushed. Always build fresh in the same step.

## 4. Recommended procedure

### Option A (recommended): a separate staging app first

This is the only way to verify against a real backend without touching production.

1. In Base44, create a second app (for example "ORA staging").
2. Deploy this PR's commit to it with `--app-id <staging-id>`.
3. Set its studio notification email.
4. Upload or create the two email templates there.
5. Run the live verification in §5.
6. Production follows only after staging passes and you approve.

### Option B: directly to production, in a quiet window

1. Pre-flight (read-only), as in §3.
2. Then deploy:

```bash
git checkout claude/new-chat-129r5a && git pull           # the PR head you approved
npm ci && rm -rf dist .wrangler && npm run build
base44 login                                            # your account, on your machine
base44 deploy --app-id <APP_ID> --git-hash "$(git rev-parse HEAD)"
#   no --yes: read the summary the CLI prints and confirm interactively
```

The entity push and the site publish happen a few seconds apart, in that order.

**Rollback, Option B:**
- **Site:** check out the recorded previous commit, build it, then run `base44 deploy --app-id <APP_ID> --git-hash <prev> --overwrite`. If production is builder-managed, republish the previous version from the builder instead.
- **Entities:** run `git checkout <prev> -- base44/entities && base44 entities push --app-id <APP_ID>`.
  - **Exception: do not revert `StudioSetting.rls.read`.** That would re-expose the email addresses.
  - Reverting removes `SubmissionThrottle` and its rows, which is harmless.
- **Data:** schema changes in this PR don't delete data. Restore from the §3 exports if needed.

## 5. Live verification (after an approved deploy)

```bash
# Read-only: anonymous access is refused, and the greeting never flashes
node tests/live/live-verify.cjs https://<site> <APP_ID>

# Creates two labelled test leads and sends real email
LIVE_EMAIL=<an inbox you control> LIVE_PHONE="<a phone you control>" \
node tests/live/live-verify.cjs https://<site> <APP_ID> live-results --submit-test-leads
```

It prints a checklist for what needs a signed-in admin or the inboxes:
- both leads in `/studio`;
- both uploaded files open through private links;
- the studio alert for both leads, and the client confirmation for the email lead;
- no client email attempted for the phone lead;
- `SubmissionThrottle` rows that hold hashes, not IPs;
- normal studio operations: open a project, change its stage, add a note, save settings;
- the greeting switched off and back on in the data dashboard, with no flash.

Finally, delete the two test projects.
