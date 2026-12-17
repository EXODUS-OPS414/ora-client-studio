# Combined browser test brief — consolidated assignment

One pass over everything delivered in this assignment. Run against the **saved build** the owner
reviews, with booking **left off** except in the marked scheduling block.

Legend: **[CAL]** needs calendar availability access (blocked today — see below). Everything else runs
now.

## 0. Run first: scheduling with availability missing (current state)

This is the behaviour that exists today, so it must be tested before any permission is granted.

1. Studio → Settings: consultation booking is **off**. Project page → Communications shows
   "Booking is off" and no Create link button.
2. Owner switches booking **on** and sets hours/duration/buffer, then creates a booking link.
3. Open the link in a private window: project reference, title and duration only — no client email,
   no name, no prices, no other project.
4. **Expected:** no time slots. A notice says availability cannot be confirmed, plus "Ask the studio
   for a time". Submitting it puts a message in the studio's message queue for that project.
5. Directly request a time (devtools/console) with a forged start: **refused** with `unavailable`.
   No consultation is created and no calendar event appears.
6. Studio project page: the Consultation card still proposes times, schedules, completes and
   cancels — booking being off must not affect any of it.

## 1. Intake and qualification

7. New inquiry end to end in under three minutes; confirmation screen shows the project reference.
8. Repeat order prefilled from the client profile; submit in under a minute.
9. Qualification recommendation appears for: ready-for-quote, clarification-required,
   consultation-recommended, development opportunity, method review, reorder, studio exception.
10. Studio overrides a recommendation with a reason; the original is preserved and shown.
11. Phone-only inquiry (no email) submits, and the studio can log a phone follow-up.

## 2. Privacy and access

12. Signed-out visitor opening `/projects/...` is sent to sign in and lands back on the project.
13. Client A cannot read Client B's project, files, timeline, quotes or board — by URL or by API call.
14. A booking link that is revoked, expired or from the other database reveals nothing at all.
15. Studio-only data (internal notes, costs, margin exception, assignees) never appears on any
    client screen or in any client email.
16. Client uploads are served privately; opening one requires a fresh signed link.

## 3. Communication and the timeline

17. Post a client update with email: one email, one timeline entry, delivery shown under it.
18. Post an internal note: no email, marked Private, visible to the studio only.
19. Request a client action, then resolve it; both appear, with the resolution text kept.
20. **Timeline filters (new):** toggle Internal notes, Client updates, Pending action requests.
    Each shows only its own entries with a correct count; combining two shows both; the header reads
    "N of M"; Show all restores everything; a filter with no matches shows the empty message, not a
    blank panel. A resolved request disappears from Pending action requests.
21. Failed email: the message is saved, the failure is shown, Resend sends the same stored message
    once and does not repeat the action.

## 4. Logged email replies

22. Log a reply from the client's address: appears as **Email reply logged**, marked as studio-entered,
    no approval recorded.
23. Log the same reply twice: the duplicate is refused.
24. Log a reply from an unrelated address: flagged as an unrecognised sender.

## 5. Studio queues

25. Consultations-ahead queue and unread-replies queue match the project pages they link to; acting on
    an item clears it from its queue.

## 6. Production board (mixed stages)

26. Drag pieces between In studio, Artwork prep, In production, Quality check, Completed; the change
    persists after reload and the stage counts update.
27. A project with pieces in several stages at once displays each column correctly and the project
    card does not misreport its stage.
28. Artwork upload → review → approve; the client sees the approved file only.

## 7. Deadline calendar

29. Sync deadlines: one event per project, labelled Promised / Expected / Requested delivery.
30. Move a deadline and sync again: the same event moves, no second event appears.
31. Deadline events are marked free so they do not block consultation availability.
32. Remove a deadline: the event is removed and the record shows removed.

## 8. Scheduling once availability is granted — **[CAL], blocked**

Cannot run until the free/busy permission exists. Do not report these as passed or failed.

33. [CAL] Slots appear, in the visitor's zone with the studio's zone underneath, respecting hours,
    weekdays, notice, horizon and buffer.
34. [CAL] Request a time → page says **requested, not confirmed**; no calendar event yet.
35. [CAL] Studio confirms → exactly one event, one invitation; reload does not duplicate.
36. [CAL] A second link requests the same instant → the studio cannot confirm both (overlap message).
37. [CAL] Move a confirmed appointment → the same event moves.
38. [CAL] Withdraw a request → the time is offered again.
39. [CAL] Studio rejects a request → the appointment never exists; note the stale hold row (inert,
    documented in `BOOKING-AND-REPLIES.md`).

## Out of scope for this pass

Simultaneous confirmation is a known, documented limitation: two staff confirming at the same instant
can both pass the overlap check. A single successful browser race test does not prove otherwise.
