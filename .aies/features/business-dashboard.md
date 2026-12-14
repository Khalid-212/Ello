# Feature — Business dashboard & call records

> Detailed spec (v1, 2026-12-09). Access control in Part 3, operations in Part 7.

## Expected behavior *(required)*
Authenticated members see only their active business's calls (outcome, caller,
duration, transcript, actions), bookings and follow-ups, and are notified of
messages so no caller is lost.

## User flows *(required)*
- Home → today's summary (calls, bookings, open follow-ups) → drill down.
- Calls → filter by date/outcome/search by phone → call detail (summary, transcript
  timeline with tool actions, linked booking/follow-up).
- Follow-ups → open queue → call the customer back → mark done (with note).
- Bookings → diary (see booking-system B10).

## Acceptance criteria *(required)*
- [x] **D1** Dashboard pages require authentication and show only the active
  business's data (cross-tenant tests).
- [ ] **D2** Call list paginates (50/page) and filters by date range, outcome, and
  caller phone; loads under 1 s for 10k calls per business.
- [ ] **D3** Call detail shows summary, ordered transcript, tool calls/results in
  plain language, structured fields (outcome, caller name, follow-up action),
  duration, agent version and linked records.
- [ ] **D4** A post-call summary (≤ 3 sentences) is generated within 2 minutes after
  each call ends.
- [ ] **D5** Each new `FollowUp` sends an email to owner/admins (and opted-in staff)
  within 2 minutes, with caller name, number, reason and a dashboard link. Delivery
  retries on failure.
- [ ] **D6** Staff can mark follow-ups done with an optional note; it's audit-logged.
- [ ] **D7** Today's summary shows counts by outcome and open follow-ups.
- [ ] **D8** All dashboard pages are usable at 360 px and meet WCAG AA basics
  (keyboard navigation, labels, contrast).

## Permissions *(if applicable)*
- All members: view calls, bookings, follow-ups; resolve follow-ups.
- Notification preferences: each member sets their own.

## Error states *(if applicable)*
- Summary job failure → retried 3× then shown as "Summary unavailable"; transcript
  still visible.

## Dependencies, assumptions & open questions *(optional)*
- Depends on: auth, telephony, booking engine, job queue.
- Decided: caller messages ("needs a person") appear as follow-ups here.
- Assumption: staff are notified by email in v1.
- Assumption: no audio playback in v1 (recording off by default).

## Related documents
`PRD.md` · `IMPLEMENTATION_PLAN.md` · `SECURITY_CHECKLIST.md` · `TESTING_PLAN.md`
