# Feature — AI writing help

> Authorized 2026-12-22 as item 1 of the owner request. Original wording:
> writing help mainly on descriptions, for example when creating offers.
> **Status:** built 2026-12-22.

## Decisions *(required)*

- After the owner finishes writing, they can ask AI to fix that text.
- If the field is empty, they can ask AI to draft from the name or notes.
- Fields in this pass: offering description, business About, campaign offer,
  and campaign script.
- Uses the existing Gemini API key. Tests use a fake writer.
- Owner and admin can use it. Staff cannot. A signed-in user creating a
  business can use it on About before the business exists.

## Expected behavior *(required)*

On those writing fields, a quiet **Draft with AI** or **Fix with AI** control
sits under the textarea. Draft writes a first version from the nearby name.
Fix cleans the text the owner already wrote. The owner still reviews and saves.
The assistant does not invent prices, discounts, hours, or codes that were not
already in the name or current text.

## User flows *(required)*

- **Offering:** type a name, optionally a rough description → Draft or Fix →
  edit if needed → save.
- **Offer:** write the campaign offer → Fix with AI → create the campaign.
- **Failure:** missing name on an empty field, provider error, or rate limit
  leaves the current text in place and shows a short error.

## Acceptance criteria *(required)*

- [x] **W1** Offering description, About, campaign offer, and campaign script
  show Draft with AI when empty and Fix with AI when they contain text.
- [x] **W2** Draft needs a name or existing notes. Fix needs existing text.
- [x] **W3** A successful assist replaces only that field. Save still uses the
  existing forms.
- [x] **W4** Unauthenticated requests return 401. Staff requests return 403.
- [x] **W5** Empty draft without a name, unknown field, or over-long input is
  rejected and writes nothing.
- [x] **W6** Assist calls are rate-limited per signed-in user.
- [x] **W7** Staff see the fields disabled and do not get the assist control.

## Permissions *(if applicable)*

- Signed-in user with no business: About only.
- Owner or admin of the active business: all four fields.
- Staff: none.

## Validation *(if applicable)*

- `field` is one of the four allowed values.
- `text` and `name` are trimmed strings within the field limits.
- Output is trimmed and clipped to the field limit.

## Error states *(if applicable)*

- No session → 401
- Staff or wrong field during onboarding → 403
- Invalid input → 400
- Rate limit → 429
- Gemini missing or failed → 503 / 502, current text unchanged

## Scope *(optional)*

- **In scope:** the four writing fields; draft and fix; auth; rate limit; fake
  writer for tests.
- **Out of scope:** cafe menu, public Line sharing, contact CSV paste, saving
  without the owner confirming.

## Tests *(required)*

- Unit: field validation, draft/fix rules, clipping, staff rejection, rate limit,
  fake writer.
- E2E: signed-in owner can fix an offering description with the fake writer;
  signed-out assist returns 401; staff assist returns 403.

## Related documents

`PROJECT_STATUS.md` · `features/business-catalog-setup.md`
