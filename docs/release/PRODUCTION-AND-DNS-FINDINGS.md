# Production activity investigation and sender DNS verification

**Date:** 2026-12-09. **Method:** read-only (Base44 management API GETs, analytics queries, public DNS).
Nothing in production was modified.

## 1. The two unconfirmed production changes

### What audit history exists
- Base44 data version history is **not enabled** for this workspace (`entities/versions/info` →
  `state: needs_upgrade`). There is no per-record change log and no "updated by" field; records
  carry only `created_by_id`, `created_date` and `updated_date`.
- App analytics (kept 60 days) record page loads, sign-ins and in-app heartbeats with user id,
  session id, device and country. They do not record which record a user saved.
- The engineering session's own command log (every API call made during setup and testing).
- The operations baseline backup taken at **14:35:54 UTC**.

### StudioSetting edited at 14:55:03 UTC
| Evidence | Finding |
|---|---|
| Record `updated_date` | `2026-12-09T14:55:03.717Z`. Fields changed vs. the 14:35 baseline: seasonal note enabled (greeting, verse, Luke 2:10), business hours "Monday to Friday, 9am – 5pm" → 8–6, intake-closed message. |
| Who can write it | StudioSetting is admin-only (read and write); the live site saves it only through the admin settings page. |
| Analytics at the time | The **studio admin account `info@oracollectivestudios.com`** (role admin, registered 13:02:24 UTC today) was active on `/studio` from an **iPhone (iOS, US)** in session `l1w2…`: page load 14:52:59, in-app heartbeats 14:53:02 → 14:54:19, and again 15:17–15:18. No other signed-in user was active between 14:13 and 15:17. |
| Engineering session | At 14:55 the engineering session was only editing local source files; its last API call before that was a *schema* update at 14:35 (no record writes). Test accounts were created later (15:46 and 15:57) and all testing used Test Data. |

**Conclusion (high confidence, not provable):** the change was saved from the live studio settings
page by the `info@` admin account on an iPhone. Base44 keeps no field-level author, so this
cannot be proven beyond the timing.

### StudioBoardNote `6b195a88…` created 13:41:28, later deleted
| Evidence | Finding |
|---|---|
| Baseline copy | kind "concept", 3-character title and body, `shared: true`, author name "ORA COLLECTIVE", **project code field "Locked in"** (free text typed in the code box), created through the app server (`service_fullstack_serving`). |
| Analytics at creation | Same `info@` admin iPhone session: in-app heartbeats 13:40:48, 13:41:57 (note saved 13:41:28). |
| Deletion window | Present in the 14:35:54 baseline; missing at the 17:00 check. The admin iPhone session was active inside that window (14:52–14:54, 15:17–15:18); the engineering session made no record deletions in production. |

**Conclusion:** a short test note created and then deleted by the studio admin from the live
whiteboard. It also illustrates audit finding B1: a free-text "project code" and sharing on by default.

### Also observed (not previously reported)
- A **customer-role account with a personal Gmail address** registered at 13:02:22 UTC, two seconds
  before the `info@` admin account, from an iPhone (analytics country DE, possibly iCloud Private
  Relay), and opened `/projects`. It looks like the owner testing sign-up, but please confirm.
- The app owner account signed in at 13:08:16.

**To close this gap at release:** enable Base44 data version history (a workspace plan
upgrade), or rely on the new studio audit events added in this branch for settings changes.

## 2. Sender DNS verification

**Base44 (live, `custom-email-domains`):** domain `oracollectivestudios.com`, sender "ORA Collective
Studios" <info@oracollectivestudios.com>, status `pending_user_dns_configuration`, three records pending.

**Current public DNS (Google Public DNS, just now):**
| Name | Current | Conflict? |
|---|---|---|
| `em` | does not exist (NXDOMAIN) | none |
| `s1._domainkey` | does not exist | none |
| `s2._domainkey` | does not exist | none |
| `_dmarc` | does not exist | none |
| apex MX | `1 smtp.google.com.` | keep |
| apex TXT (SPF) | `v=spf1 include:_spf.google.com ~all` | keep |
| `google._domainkey` | Google Workspace DKIM key | keep |
| apex A / `www` | Base44 hosting (216.24.57.16/18, onrender) | keep |
| Nameservers | `ns-cloud-a1…a4.googledomains.com` (managed in Squarespace Domains) | keep |

The SendGrid targets resolve (SPF include and both DKIM keys), so the records will verify once added.

### Exact Squarespace changes (HOLD until approved)
Squarespace → Domains → oracollectivestudios.com → DNS → DNS Settings → **Custom records → Add record**.
Enter the host only (Squarespace appends the domain). TTL: 5 minutes if offered (Base44 lists 300 s);
otherwise leave the default.

| # | Type | Host | Data |
|---|---|---|---|
| 1 | CNAME | `em` | `u120439145.wl146.sendgrid.net` |
| 2 | CNAME | `s1._domainkey` | `s1.domainkey.u120439145.wl146.sendgrid.net` |
| 3 | CNAME | `s2._domainkey` | `s2.domainkey.u120439145.wl146.sendgrid.net` |
| 4 (recommended) | TXT | `_dmarc` | `v=DMARC1; p=none; adkim=r; aspf=r; pct=100` |

Only **add**; edit or delete nothing. The SPF record does **not** need SendGrid added: SendGrid
authenticates through the `em` CNAME (its own SPF), and DKIM aligns via `s1`/`s2`.

After adding: wait 15 min – a few hours, press Verify on the Base44 email domain, send one workflow
email to a test address and confirm `dkim=pass header.d=oracollectivestudios.com`.
Rollback: delete records 1–4.
