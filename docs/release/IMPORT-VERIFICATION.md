# Corrective branch import: baseline, recovery and verification

Scope approved on 9 December 2026: import `claude/ops-corrective` at 2d1564f into Base44 as a
new isolated branch and run the browser acceptance suite on Test Data only. Nothing is merged or
published.

Base44 applies a branch's entity schema changes to the live app as soon as the branch is
imported. The published code does not change. Only the stored data shape does.

## 1. Baseline before import (2026-12-09 22:23 UTC)

Published deployment: checkpoint `6b18ed063e1638d6d370887e`, commit `2e49e3e`, deployed
2026-12-09 05:55 UTC, public without login. Only one other Base44 branch exists:
`claude/ops-foundation` (`6b1970bafdf14c475be07874`, 76fec5c, frozen).

Production records (data env `prod`). The fingerprint is the first 16 hex characters of a SHA-256
over every record of the entity, sorted by id:

| Entity | Records | Fingerprint |
|---|---:|---|
| Approval | 0 | 4f53cda18c2baa0c |
| AutomationLog | 4 | b6bef601756d8f37 |
| ClientProfile | 1 | 9808c726b09e5cba |
| Consultation | 0 | 4f53cda18c2baa0c |
| NotificationDelivery | 0 | 4f53cda18c2baa0c |
| Organization | 1 | d3a4b3484a0b89db |
| OrganizationMember | 1 | 40683f7e19791dab |
| ProductionItem | 0 | 4f53cda18c2baa0c |
| Project | 2 | ac49730c95691918 |
| ProjectActivity | 2 | a12c7546d8c4fb42 |
| ProjectAssignment | 0 | 4f53cda18c2baa0c |
| ProjectEvent | 0 | 4f53cda18c2baa0c |
| ProjectFile | 2 | 2b5eca87e50fb137 |
| ProjectLineItem | 2 | 815d664d3b585862 |
| Quote | 0 | 4f53cda18c2baa0c |
| RevisionRound | 0 | 4f53cda18c2baa0c |
| StudioBoardNote | 0 | 4f53cda18c2baa0c |
| StudioMessage | 0 | 4f53cda18c2baa0c |
| StudioSetting | 1 | 624762d51e4f81bf |
| StudioTask | 2 | 11899dfa036bb9ac |
| SubmissionThrottle | 3 | def420826f26c648 |
| User | 5 | 02afae2f2fb9b558 |

The live site was checked read-only on desktop and phone. It loaded with status 200, the intake
was shown, there were no page errors, and a signed-out visit to `/studio` was sent to sign-in.

## 2. Pre-import schema check

The 29 schemas in the branch were compared field by field with the 22 live schemas:

- **Unchanged:** 18 existing entities are identical.
- **Changed, additive only.** In every one, no field is removed or changed, and the access rules
  (RLS) and required fields are identical to live.
  - Project: 34 new optional fields.
  - Quote: 6 new optional fields, plus two optional properties (`pricing`, `line_total`) inside
    each line item.
  - StudioBoardNote: 4 new optional fields.
  - StudioSetting: 3 new optional fields. Its admin-only read rule is unchanged.
- **New, 7 entities, all admin-only** for read, create, update and delete: ProjectClaim,
  ProjectCost, ProjectFulfillment, ProjectIssue, ProjectPayment, QualityCheck and SupplierOrder.
  Customers reach their own data only through server functions that check ownership.
- No entity exists only on live, and nothing is removed.

Existing production records therefore keep their values and the same access rules, and no
existing record can fail validation, because no required field was added to an existing entity.

## 3. Recovery procedure if the import causes unexpected behaviour

Do not restore a Base44 checkpoint (standing rule), and do not run `base44 deploy`.

1. **Stop.** Halt the test run and take no further write actions on the app.
2. **Re-fingerprint production** with the same method, and compare it with the table above. Any
   change in a count or fingerprint is reported at once with the entity name.
3. **Check the published site** (desktop and phone, read-only), the same way as the baseline.
4. **Isolate the branch.** Archive or delete the imported Base44 branch (not
   `claude/ops-foundation`). This stops the branch preview but does not undo schema additions.
5. **Schema additions.** The published code neither reads nor writes the new fields or entities,
   so they are inert in production. If they must still be removed, that needs the owner's
   approval and goes one entity at a time:
   - First confirm that the entity holds 0 production records.
   - Then post the previous schema text, captured before the import, back to that entity.
   - Never post a full entity sync.
   - Never touch StudioSetting's read rule.
6. **Production records.** None are written by this work. If one appears in production from a
   test, it is recorded with its id and left untouched until the owner decides. Test data is
   never deleted without approval.

## 4. After import (2026-12-09, about 22:30 UTC)

- **Branch import:**
  - The branch was imported as Base44 branch `6b19d512c580b4d6aeaf7f97`, at 2d1564f.
  - The import didn't apply the entity schemas by itself, so they were applied one entity per call:
    `POST` for each of the 7 new entities and `PUT` for Project, Quote, StudioBoardNote and
    StudioSetting.
  - Each call was checked against live first (additive only) and verified afterwards. All 11 calls
    returned 200 and were verified.
- **Records:** all 22 existing entities kept identical record counts and fingerprints. The 7 new
  entities exist and are empty.
- **Schemas:**
  - The live schemas now match the branch exactly.
  - RLS and required fields are unchanged on every existing entity.
  - StudioSetting read is still admin-only.
- **Published deployment:** unchanged, at checkpoint `6b18ed063e1638d6d370887e`.
- **Live site:** unchanged on desktop and phone.
- **Anonymous reads:** reads of ProjectPayment, ProjectCost, SupplierOrder, StudioSetting and
  Project return an empty list.

## 5. What happened next

This session's worker restarted before the browser suite ran. Its one attempt failed before the
page loaded and created no records.

A separate Claude session then continued the work on this Base44 branch: final regression 190/190,
the GO decision, and an owner-authorized merge to `main` (3556ee5), published on 2026-12-10. That
is recorded in `docs/release/GO-NO-GO.md` on `main`.

On 2026-12-15 the production records were re-checked read-only, by code, time and status. The new
projects ORA-2026-0003 to 0005 and their related records match that report. None was created by
this session.

The owner confirmed on 2026-12-15 that they approved the 2026-12-10 merge and publish. Every
production change since the baseline is therefore accounted for.
