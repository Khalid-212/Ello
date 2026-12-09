# Feature — Booking system

> STUB (from `PRD.md` v0.1). Today: dealership-specific slots and bookings in
> `src/lib/appointments.ts` (fixed fields: name, registration, service).

## Expected behavior *(required)*
One generic booking engine for all booking-type businesses. Each business defines its
services (duration, price), availability (hours, closures, optionally staff/resources),
and the fields collected per booking (e.g. salon: name, phone, service; mechanic:
name, phone, maintenance type, vehicle). The agent checks real availability and books
only free slots.

## User flows *(required)*
- Setup: start from generic defaults → edit services, hours, booking fields.
- Caller books: request → availability → collect required fields → confirm → booked →
  confirmation reference (and SMS if enabled).
- Staff: view, reschedule, cancel bookings; block time.

## Acceptance criteria *(required)*
- [ ] Booking fields are configurable per business and validated on booking.
- [ ] No double-booking of the same slot/resource, including concurrent calls.
- [ ] Availability is computed in the business's timezone.
- [ ] Returning callers are matched to existing customer records where possible.

## Dependencies, assumptions & open questions *(optional)*
- Decided: generic engine for any business at launch; default fields are name, phone,
  service, date/time. Vertical presets come later.
- [ ] Open question: per-staff/resource availability in v1, or one shared diary?
- [ ] Open question: sync with external calendars (Google/Outlook) in v1?

## Related documents
`PRD.md` · `IMPLEMENTATION_PLAN.md` · `SECURITY_CHECKLIST.md` · `TESTING_PLAN.md`
