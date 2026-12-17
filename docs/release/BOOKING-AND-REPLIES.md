# Consultation booking and logged email replies — release notes

Status: **implemented, not activated.** Booking is switched off; no invitation has been created and no
client-facing email has been sent. Production is unpublished.

## What changed in this round

| Area | State |
| --- | --- |
| Consultation settings (duration, buffer, notice, horizon, weekdays, hours, timezone, link expiry) | Implemented, saved through the guarded settings function |
| Real availability from the studio calendar | Implemented, **blocked by permission** (see below) |
| Public booking page `/book/<token>` | Implemented, takes a **request**, not a confirmation |
| Studio confirmation of a requested time | Implemented (`ConfirmRequest` on the project's Consultation card) |
| Calendar event create/move/cancel | Implemented; deterministic event id, patch on retry |
| Manual email reply logging | Implemented; labelled as studio-entered |
| Automatic Gmail synchronization | **Blocked** — Gmail connector not authorized |
| Two dashboard queues (consultations ahead, unread replies) | Implemented |

## Availability permission (verified, read-only)

A read-only `freeBusy` call against the studio's connected Google Calendar returned:

```
HTTP 403 PERMISSION_DENIED
"Request had insufficient authentication scopes."
```

The connector is authorized for `https://www.googleapis.com/auth/calendar.events` only, which does not
cover free/busy. **Required scope:** `https://www.googleapis.com/auth/calendar.freebusy`
(read-only; it exposes busy intervals, not event details). Adding it means re-authorizing the
connector — a workspace-owner action, not something this code can do.

Until then `availableSlots` returns `available: false`, the public page shows no times at all and
offers a request for studio assistance instead, and both `bookConsultation` and
`rescheduleConsultation` refuse with code `unavailable`. This is deliberate: offering times from the
app's own records alone would double-book the studio.

## Booking concurrency: approach and remaining limits

The database offers no atomic reservation or uniqueness constraint, so a write-then-read "earliest
hold wins" check can only narrow a race to milliseconds — it cannot settle it. Booking was therefore
changed to a **studio-confirmation workflow**:

1. The client chooses a time. The app records it as a **request** (`Consultation.status = proposed`
   with the requested start/end) and writes a slot-hold row. No calendar event is written and no
   invitation is sent. The page says the time is requested and awaiting confirmation.
2. The studio confirms from the project's Consultation card. Confirmation is the only path that:
   - refuses if the project already has a scheduled consultation (one active booking per consultation),
   - refuses if the requested time overlaps another project's scheduled consultation **including the
     studio's buffer**,
   - writes the calendar event (single event, deterministic id) and records the event on the project.
3. If the calendar write fails, the appointment stays `scheduled` with `calendar_status: failed` and
   the studio sees "Retry calendar invitation". The retry patches the same event id, so retries
   cannot create a second event. The page never claims an invitation was sent when it was not.

**Remaining limitation (stated plainly):** between the two staff members confirming, nothing in the
database stops two confirmations from racing. The overlap check runs at confirmation, so the window
is a single request rather than a client-visible race, but it is a check, not a constraint. If the
platform gains a unique index or conditional write, `overlappingConsultation` should be replaced by
it. A single successful browser race test does not prove concurrency safety, and none is claimed here.

## Logged replies: origin

- A logged reply is stored with `logged_by_name` / `logged_by_email` and the claimed sender.
- The project event is recorded as `actor_role: "studio"`, summary
  `Email reply logged by <staff> — claimed sender <name <email>>`, and the timeline label is
  **"Email reply logged"**.
- A sender that is not the project's recorded address is flagged `sender_matches: false` and marked
  "(unrecognised sender)". Matching a typed address is not proof of identity.
- A logged reply cannot approve a quote, artwork or an action request; approvals remain separate
  commands with their own records.

## Schema compatibility

Additive only. New entities: `Consultation`, `ConsultationInvite`, `ConsultationHold`, `EmailReply`.
`StudioSetting` gained the `consultation_*` fields (all optional, defaults applied in code).
`Consultation` gained `invite_id`, `booked_via`, `reschedule_count`, `last_rescheduled_at`.
No existing field changed type or meaning; existing records remain valid without backfill.

## Deployment

1. Keep the Production/Test switch as-is; the calendar and invite records are environment-scoped
   (`env: prod | test`) so a Test invite can never book a Production project.
2. Deploy code. Nothing user-visible changes while `consultation_enabled` is false.
3. Verify: studio settings save; project Consultation card shows "Booking is off"; `/book/<unknown>`
   reveals nothing.

## Rollback

- Switch `consultation_enabled` off: the public page stops offering times, links stop working.
- Revoke outstanding links (Consultation → Booking link → Withdraw) — immediate, no deploy.
- Code rollback is safe: the new entities and fields are unused by older code paths.

## Activation settings the owner must decide

- Consultation hours, duration, buffer, minimum notice, horizon, weekdays, timezone.
- Link expiry (default 14 days) and how many changes a link allows.
- Whether to enable booking at all, and the calendar free/busy scope above.

## Known limitations

1. Free/busy permission missing → booking cannot offer times yet (by design it refuses rather than guesses).
2. Confirmation overlap check is not atomic (see above).
3. Inbound email is manual; no automatic Gmail sync.
4. Client timezone display uses the browser's zone; the studio's zone is shown underneath.
5. No email is sent to the client on request or confirmation beyond the calendar invitation.

## Browser checks — not executed

The full consolidated checklist (intake, communication, access, production board, deadline calendar)
is retained in `docs/operations/ACCEPTANCE-MATRIX.md`. The 12-item booking/reply checklist
supplements it and was **not executed** in this session; see the handoff in the release report.

## Pending appointment requests and slot holds (verified in code)

A pending request is **not** a reservation. It is shown to the client as "Requested — not yet
confirmed", and no invitation, calendar event or confirmation wording exists until the studio
confirms.

**Does a pending request remove the slot from availability? No.** Verified in
`consultation-booking.server.js`: `availableSlots` subtracts only (a) calendar busy time and (b)
consultations with `status: "scheduled"`. `ConsultationHold` rows are never read there. A second
client can therefore be offered, and can request, the same instant; the studio's confirmation overlap
check (with buffer, across projects) is what prevents two appointments. The hold table's own
`slot_key` check only runs inside `reserveSlot` and compares against holds in status `booked`, a
status this workflow no longer sets, so holds do not currently gate anything.

How the hold row is released:

| Path | Released? |
| --- | --- |
| Client withdraws a request (`cancelBookedConsultation`) | Yes — `releaseHoldsFor` marks its holds `released` |
| Client moves a request (`rescheduleConsultation`) | Yes for the old start — all but the new start are released |
| Studio confirms | Yes — holds for that consultation are released; the appointment then blocks the time through `status: "scheduled"` |
| Studio rejects/cancels the consultation | **No** — the studio's cancel command does not call `releaseHoldsFor`, so the row stays `held` |
| Abandoned (client never returns, link expires) | **No** — there is no expiry sweep; rows stay `held` indefinitely |

Both unreleased cases are inert today because availability ignores holds: they leave stale rows, not
blocked times. **If holds are ever made authoritative, an expiry and a release on studio cancellation
must be added first**, otherwise an abandoned request would silently remove a slot for good. Recorded
as a known limitation, not fixed here.

**Simultaneous confirmation limitation (retained):** confirmation is a read-then-write overlap check,
not an atomic constraint. Two staff confirming at the same instant can both pass it. No atomic
protection is claimed anywhere.
