# Feature — Share the public Line

> Authorized 2026-12-22 as item 3 of the owner request. Original wording:
> share the public no-auth Line. Part 6b left copying the link out of Settings
> unless asked. **Status:** authorized and built 2026-12-22.

## Decisions *(required)*

- An owner can copy the `/call/[slug]` link from the console.
- The copy control lives on the Line page, next to the signed-in test call.
- Only a `LIVE` business can copy the public link. A `DRAFT` business sees that
  the public link is not ready yet.
- `SUSPENDED` follows the same closed rule as the public Line: no copyable
  link.
- Any signed-in member of the business can copy the link. Copying is a read of
  a public URL, not a settings write.
- Desk and Settings do not grow a copy control in this pass.

## Expected behavior *(required)*

A signed-in member opens Line. If the business is `LIVE`, the page shows the
full public URL and a Copy link control. Copying puts `/call/[slug]` on the
clipboard, using the app's public origin. If the business is `DRAFT` or
`SUSPENDED`, the page says the public link is not ready yet and does not show
the URL or a copy control. The signed-in test call stays on the same page.
The public `/call/[slug]` page stays a caller surface and does not gain owner
controls.

## User flows *(required)*

- **Share a live Line:** Line → Copy link → paste `/call/[slug]` for a caller.
- **Draft business:** Line → public link is not ready → signed-in test call
  still works.
- **Caller:** open the copied `/call/[slug]` without signing in.

## Acceptance criteria *(required)*

- [x] **S1** The Line page for a `LIVE` business shows the public
  `/call/[slug]` URL and a Copy link control.
- [x] **S2** Copy link puts that full public URL on the clipboard.
- [x] **S3** A `DRAFT` business Line page says the public link is not ready
  yet and does not show the URL or Copy link.
- [x] **S4** A `SUSPENDED` business follows the same not-ready rule as
  `DRAFT`.
- [x] **S5** Desk, Settings, and the public `/call/[slug]` page do not show
  the copy control.
- [x] **S6** `/receptionist` stays signed-in. A signed-out visit still
  redirects to sign-in.
- [x] **S7** Opening the copied URL for a `LIVE` business loads the public
  Line without a session.

## Permissions *(if applicable)*

- Any member of the business may see and copy a `LIVE` public link.
- Signed-out visitors cannot open `/receptionist`.
- The public Line itself stays unauthenticated for `LIVE` businesses.

## Validation *(if applicable)*

- The copied URL is built on the server from the member's own business slug
  and the app public origin. The client cannot choose another business.

## Error states *(if applicable)*

- Clipboard write fails → the URL stays visible and the page says the copy
  did not work.
- No business on the account → not-ready state, no copy control.

## Responsive behavior *(if applicable)*

The Line share block stays usable at 360 px: the URL wraps, Copy link remains
tappable, and the page does not scroll sideways.

## Scope *(optional)*

- **In scope:** Line-page share block; LIVE-only copy; DRAFT/SUSPENDED
  not-ready copy; clipboard write; tests.
- **Out of scope:** Desk or Settings copy controls, QR codes, custom domains,
  go-live UI, changing public Line auth or rate limits.

## Tests *(required)*

- Unit: LIVE slug builds `/call/[slug]`; DRAFT, SUSPENDED, and empty slug are
  not ready.
- E2E: DRAFT Line shows not ready; after the business is LIVE, Copy link is
  shown and the copied URL opens the public Line signed out.
- Regression: public Line e2e; `/receptionist` still redirects when signed out.

## Related documents

`features/public-line.md` · `PROJECT_STATUS.md` · `IMPLEMENTATION_PLAN.md`
