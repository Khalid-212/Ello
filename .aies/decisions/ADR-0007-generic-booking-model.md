# ADR-0007: Generic booking with field definitions and a capacity diary

- **Status:** accepted (follows the PRD decision "generic booking for any business")
- **Date:** 2026-12-09

## Context
Salons, mechanics, dealerships and others collect different booking details. The
demo hard-codes vehicle registration and uses one shared diary in the server's
local timezone.

## Decision
- Built-in fields are name and phone. Each business adds `BookingFieldDefinition`s
  (typed, required flag, options, optional per-service scope). Values are stored in
  `Appointment.fieldValues` (JSONB) and validated with a zod schema generated from
  the definitions.
- The diary is per business with a configurable **concurrent capacity** (default 1),
  slot interval, lead time and booking horizon, plus opening hours and closure dates.
  Availability is computed in the business timezone.
- Booking is atomic: a transaction with a per-business advisory lock re-checks
  capacity before insert.
- Customers are matched by `(businessId, phoneE164)`.

## Alternatives considered
- Per-vertical tables (Vehicle, etc.) — rejected: doesn't scale to "any business".
- EAV rows per value — rejected: heavier queries for no v1 benefit.
- Staff/resource scheduling in v1 — deferred; a `Resource` model can be added later.

## Consequences
- **Positive:** one engine for all businesses; vertical presets become seed data.
- **Negative / tradeoffs:** reporting on custom fields needs JSONB queries; capacity
  does not model individual staff.
