# Feature — Business catalog, setup wizard & settings

> Scoped 2026-12-19 from the owner request and the decisions below.
> **Status:** built 2026-12-20. Authorized 2026-12-19. Owner decisions on the two
> open questions: null prices migrate to `AFTER_INSPECTION`; the wizard is
> resumable and the dashboard reminder covers anything left.
> This is the catalog and settings slice of Part 6. Phone-number purchase, test-call
> gate, and go-live stay in the rest of Part 6.

## Decisions *(required)*

- Offerings live in **one list**. Each item is either bookable (appointment or visit)
  or information-only (menu item, FAQ-style detail).
- One business may mix both. A cafe can book tables and also read the menu.
- Price types: **fixed**, **starting price** ("from"), and **price after inspection**.
  "No price shown" was not selected.
- **Create business** is replaced by the full step-by-step wizard. The dashboard opens
  after the wizard.
- The temporary setup reminder disappears when **location, hours, and at least one
  offering** are saved. Booking-only steps appear only when the business has at least
  one bookable offering.
- This pass does **not** include buying a number or going live.

## Expected behavior *(required)*

A verified owner can create a business through a wizard, then keep editing the same
facts in Settings. The agent answers from that saved catalog: location, hours, item
details, and the correct price wording. Callers can book only bookable items.
Information-only items are described and never offered as appointments.

Until location, confirmed hours, and at least one active offering exist, the console
shows a setup reminder **above** the Notifications control. Each missing step links to
the place that fills it. When those three are done, the reminder is removed.

## User flows *(required)*

- **New business:** sign up → verify email → wizard (identity → location → hours →
  offerings → booking settings only if a bookable item exists) → dashboard.
- **Resume:** leaving the wizard and returning continues at the first incomplete step.
- **Existing business:** dashboard shows the setup reminder while a required step is
  missing. Clicking a step opens that Settings section.
- **Later edits:** owner or admin changes business details, hours, offerings, prices,
  and booking settings in Settings. Voice and timing stay on Settings.
- **Call:** agent lists offerings with bookable vs information-only and the price type.
  `check_availability` / `create_booking` reject an information-only item.

## Acceptance criteria *(required)*

- [x] **S1** `/onboarding` is the wizard. The current single create form is gone.
  Completing the wizard opens `/dashboard`.
- [ ] **S2** The business row is created only after name, timezone, phone, and location
  (street, city, state, ZIP) are saved. Those columns stay required.
  Street, city, and ZIP are required on create and settings save. State/`region`
  remains optional, matching the existing nullable column.
- [x] **S3** Wizard progress is saved per step and resumes at the first incomplete step.
- [x] **S4** Hours count as complete only after the owner confirms them. The current
  seeded Mon–Fri 9–5 default does not by itself clear the hours step.
- [x] **S5** An offering has: name, description, bookable or information-only, and one
  price type (`FIXED`, `FROM`, `AFTER_INSPECTION`). Fixed and from require an amount
  in cents. After inspection stores no amount.
- [x] **S6** A bookable offering requires a duration. An information-only offering has
  no duration and cannot be booked.
- [x] **S7** A business with no bookable offerings does not need booking settings to
  clear the setup reminder. Adding the first bookable offering adds that step.
- [x] **S8** The setup reminder sits above Notifications, lists missing steps, links
  each step to its editor, and is absent when location, confirmed hours, and at least
  one active offering are saved. *(2026-12-25: Finish setup now stays until the
  business is LIVE; see `.aies/features/go-live.md` G6.)*
- [x] **S9** Settings can edit business details, location, hours, offerings, prices,
  and booking settings, plus the existing voice and timing controls.
- [x] **S10** Owner and admin can edit. Staff can view Settings and cannot save.
  Every write is tenant-scoped and rejected for another business.
- [x] **S11** Agent tools return location, hours, offering kind, and price wording.
  Booking an information-only slug fails and writes nothing.
- [x] **S12** Existing services migrate as bookable. A non-null `priceFromCents`
  becomes `FROM`. A null price becomes `AFTER_INSPECTION`.
- [ ] **S13** Changes apply to the next call. Retell agent sync picks up the new
  catalog on the next sync path already used for config changes.
  Catalog writes clear `retellSyncHash`. A live Retell call was not placed.

## Permissions *(if applicable)*

Same as `.aies/features/business-onboarding.md`: owner and admin edit business,
hours, offerings, and settings. Staff view calls and bookings. `canEditBusiness`
already encodes owner/admin (`packages/core/src/roles.ts`).

## Validation *(if applicable)*

- Business name 2–80 characters. Timezone must be a US IANA zone.
- Phone stored as today (create path already requires it).
- Offering name required. Description required, matching the current `Service.description`.
- Duration for bookable items: 5–480 minutes (existing booking-system rule).
- Price amount: integer cents ≥ 0 when the type is `FIXED` or `FROM`.
- At least one active offering is required to clear setup. Zero offerings is allowed
  while setup is incomplete.
- Information-only items are excluded from availability and booking.

## Error states *(if applicable)*

- Save with a missing required field → stay on the step, show the field error, write nothing.
- Staff submits a settings form → rejected, no write.
- Caller asks to book an information-only item → tool returns a clear failure; agent
  gives the item details and does not invent a slot.
- Cross-tenant id → not found / forbidden, same as current tenant checks.

## Responsive behavior *(if applicable)*

Wizard and Settings stay usable at 360 px, one column on mobile, with the current
step visible. Setup reminder remains reachable when the sidebar is collapsed.

## Scope *(optional)*

- **In scope:** wizard replacing create-business; one offering list; three price types;
  bookable vs information-only; hours confirmation; setup reminder; Settings editors
  for those facts; agent tool and booking enforcement; migration of existing services.
- **Out of scope:** phone-number purchase, forwarding, go-live, billing, multi-location,
  menu photos, modifiers/options, inventory, custom booking-field editor, greeting and
  knowledge editor, vertical presets. Voice and timing stay as they are.

## Data & API *(optional)*

- **Entities / fields:** extend `Service` (or rename in place) with `kind`
  (`BOOKABLE` | `INFO`), `priceKind` (`FIXED` | `FROM` | `AFTER_INSPECTION`),
  `priceCents`, and nullable `durationMinutes` for info items. Add a business flag
  or timestamp for hours confirmed. Keep `priceFromCents` only until migration copies it.
- **Writes:** server actions, owner/admin only, same session and tenant checks as
  current console actions.
- **Reads:** dashboard bookings page already lists services and hours; it should show
  the new price wording. Agent tools `list_services` and `get_service_info` return
  kind and price type.

## Impact *(required)*

- UI: `apps/web/src/app/onboarding/page.tsx`, `create-business-form.tsx`,
  `apps/web/src/app/actions/business.ts`, `apps/web/e2e/auth.spec.ts`,
  `apps/web/e2e/campaigns.spec.ts`, Settings page, `app-sidebar.tsx`,
  `(console)/layout.tsx`, bookings list copy.
- Domain: `packages/core/src/business.ts`, `booking.ts`, `agent-tools.ts`,
  receptionist prompt, Retell tool sync.
- Data: `packages/db/prisma/schema.prisma`, a new migration, `seed-business.ts`.
- Tests: core unit tests for catalog rules and booking rejection; Playwright for
  wizard → dashboard, reminder link, and settings save. Existing auth and campaign
  e2e currently fill the create form and expect `/dashboard`.

## Risk *(required)*

- **Medium:** additive schema migration on the local Docker database (`127.0.0.1:5439`).
- **High, not in this pass:** applying that migration to production, or touching
  `localhost:5432/ello`.
- Booking behavior changes for any service that becomes information-only. Existing
  rows stay bookable.
- Auth and campaign Playwright tests will fail until they complete the new wizard.

## Tests *(required)*

- Unit: price-type validation; info item has no duration; booking tools reject info items;
  setup completeness ignores unconfirmed default hours; staff cannot edit.
- Integration: tenant isolation on offering writes.
- E2E: sign up → wizard → dashboard; reminder visible, link opens the missing step,
  reminder gone after the three required facts; settings edit changes the bookings list.
- Regression: `npm run test`, `npm run typecheck`, `npm run lint`, existing Playwright
  auth and campaign specs updated for the wizard.
- UI: mobile 360 px and desktop for wizard, Settings, and the reminder.

## Dependencies, assumptions & open questions *(optional)*

- Depends on: auth, tenant context, booking engine, Retell tool sync.
- Assumption: one location per business, as the current onboarding spec assumes.
- Assumption: currency stays USD.
- Assumption: greeting, knowledge, and custom booking fields stay on their current
  defaults in this pass.
- Assumption: a business "books" when it has at least one active bookable offering.
- Decided 2026-12-19: null `priceFromCents` migrates to `AFTER_INSPECTION`.
- Decided 2026-12-19: after the business row exists, the owner may leave the wizard
  and finish later from the dashboard reminder.

## Related documents

`PRD.md` · `IMPLEMENTATION_PLAN.md` · `features/business-onboarding.md` ·
`features/booking-system.md` · `SECURITY_CHECKLIST.md` · `TESTING_PLAN.md`
