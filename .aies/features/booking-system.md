# Feature — Booking system

> Detailed spec (v1, 2026-12-09). Engine in Part 2, config UI in Part 6, staff actions
> in Part 7. Model: `ADR-0007-generic-booking-model.md`.

## Expected behavior *(required)*
One generic booking engine for any business. Each business defines services
(duration, optional price), opening hours, closure dates, booking settings (slot
interval, lead time, booking horizon, concurrent capacity) and the fields collected
per booking. The agent offers only genuinely free slots in the business's timezone,
books atomically, and gets a reference back to read to the caller.

## User flows *(required)*
- **Setup:** defaults (name, phone, service, date/time) → add/edit custom fields
  (e.g. "Vehicle registration", required, text) → services → hours/closures →
  booking settings.
- **Caller books:** asks for a service → `check_availability(service, date or range)`
  → offers 2–3 options → collects required fields one at a time → reads back →
  `create_booking` → reference read back.
- **Caller changes a booking:** identifies by phone (+ reference if several) →
  reschedule or cancel.
- **Staff:** view diary, reschedule/cancel, create a booking manually, block time.

## Acceptance criteria *(required)*
- [ ] **B1** Availability only returns slots inside opening hours, outside closure
  dates, at least `leadTimeMinutes` from now, and within `maxDaysAhead`.
- [ ] **B2** Availability is computed in `Business.timezone`; tests pass across both
  US DST transitions and for at least two US time zones.
- [ ] **B3** A slot is offered only while overlapping active (`PENDING`/`CONFIRMED`)
  appointments are fewer than the business's capacity.
- [ ] **B4** Two concurrent `create_booking` calls for the last free capacity result in
  exactly one success and one `SLOT_TAKEN` error.
- [ ] **B5** Field values are validated against the business's definitions (required,
  type, options). Invalid input returns `{ ok: false, code: 'INVALID_FIELDS',
  fields }` and nothing is written.
- [ ] **B6** Customers are matched by `(businessId, phoneE164)`; a repeat caller reuses
  the existing customer record.
- [ ] **B7** Each booking gets a reference unique within the business (short,
  speakable, no ambiguous characters) and stores the originating `callId`.
- [ ] **B8** Reschedule and cancel by phone require the caller's phone number to match
  the booking's customer, and they free the capacity.
- [ ] **B9** Admins can create/edit/reorder/delete custom fields, services, hours,
  closures and settings in the UI; changes apply to the next call.
- [ ] **B10** Staff can view a day/week diary, reschedule, cancel, add a booking and
  block time; all actions are audit-logged.

## Permissions *(if applicable)*
- owner/admin: configure fields, services, hours, settings; all staff actions.
- staff: view diary, create/reschedule/cancel bookings, block time.
- call (agent): availability, create, and reschedule/cancel for the matched caller
  only.

## Validation *(if applicable)*
- `phone`: parsed to E.164 (US default region); invalid → error.
- `fieldValues`: zod schema generated from definitions; unknown keys stripped.
- Service duration 5–480 min; slot interval ∈ {10, 15, 20, 30, 60}; capacity 1–50.

## Error states *(if applicable)*
- No slots on requested day → agent offers the next available days.
- `SLOT_TAKEN` → agent apologises and offers the next option.
- DB error/timeout → agent says it couldn't complete the booking and takes a message
  (FollowUp).

## Data & API *(optional)*
- **Entities:** Service, OpeningHour, ClosureDate, BookingFieldDefinition, Customer,
  Appointment (see `ARCHITECTURE.md`).
- **Interfaces:** `core/booking`: `getAvailability`, `createBooking`,
  `rescheduleBooking`, `cancelBooking`; agent tools wrap these.

## Dependencies, assumptions & open questions *(optional)*
- Decided: generic engine; default fields are name, phone, service, date/time.
- Assumption: capacity-based diary; per-staff/resource scheduling deferred.
- [ ] Open question: external calendar sync (Google/Outlook) — deferred to integrations.

## Related documents
`PRD.md` · `IMPLEMENTATION_PLAN.md` · `SECURITY_CHECKLIST.md` · `TESTING_PLAN.md`
