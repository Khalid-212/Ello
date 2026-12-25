# Feature — Number setup, test call & go live

> Scoped 2026-12-25 from the owner request to build the rest of Part 6.
> **Status:** authorized 2026-12-25 and built.
> Owner decisions: build number setup, test call, go live, and the setup
> checklist; a business may go `LIVE` without a phone number so the public web
> Line can open; this pass uses the existing fake number adapter and does not
> buy a real carrier number.

## Decisions *(required)*

- Rest of Part 6 in this pass: number setup UI, browser test-call step, go-live
  control, and a persistent checklist until the business is live.
- `LIVE` does **not** require a phone number. Hours, at least one offering, and
  a greeting are still required. Phone routing still answers only a `LIVE`
  business that has an assigned number.
- Number search, assign, and release use the fake telephony adapter unless
  `NUMBER_PURCHASE_LIVE=1` is set. Real Retell/Telnyx purchase stays off.
- Custom booking fields, extra persona wizard steps, and vertical presets stay
  out of this pass.

## Expected behavior *(required)*

An owner or admin can search local numbers by area code, assign one to the
business, save forwarding from the shop's existing number, and release the
assigned number after confirming. Staff can view the number page and cannot
change it.

The signed-in Line remains the browser test call. After a member starts a
`WEB_TEST` call, the checklist marks that step done.

When catalog setup is complete and a greeting is saved, an owner or admin can
set the business to `LIVE`. The public `/call/[slug]` Line then opens. Taking
the business offline returns it to `DRAFT` and closes the public link.

The Finish setup checklist stays visible until the business is `LIVE`. Number
and test call appear on the checklist and can be skipped.

## User flows *(required)*

- **New business:** catalog wizard → optional number → optional test call → go
  live → dashboard. Finish later still opens the dashboard.
- **Number:** Numbers → area code → choose a result → assigned. Keep my number
  saves the shop number as the forwarded-from line and shows forwarding steps.
- **Release:** confirm → number released and audit-logged.
- **Test call:** Line → Answer call. Checklist links to `/receptionist`.
- **Go live:** Numbers or the last wizard step → Go live. Public Line opens.
- **Offline:** Take offline → `DRAFT`. Public link closes.

## Acceptance criteria *(required)*

- [x] **G1** Owner/admin can search by US area code, assign one number, and see
  it on the Numbers page. A second assign is rejected until the current number
  is released.
- [x] **G2** Release requires confirmation, unassigns the number, and writes an
  audit log. Staff cannot search, assign, release, or go live.
- [x] **G3** Forwarding saves a valid US shop number on the assigned line.
  Instructions tell the owner to forward that shop number to the Ello number.
- [x] **G4** Go live requires location, confirmed hours, at least one active
  offering, booking settings when a bookable offering exists, and a greeting.
  A phone number is not required.
- [x] **G5** After go live, `/receptionist` shows Copy link and `/call/[slug]`
  opens signed out. Take offline closes the public link.
- [x] **G6** Finish setup stays visible after catalog setup until the business
  is `LIVE`, and lists number, test call, and go live.
- [x] **G7** Cross-tenant number ids cannot be assigned, released, or viewed.
- [x] **G8** Number writes use the fake adapter unless `NUMBER_PURCHASE_LIVE=1`.

## Permissions *(if applicable)*

- owner/admin: search, assign, release, forwarding, go live, take offline
- staff: view Numbers and status
- another business: no access

## Validation *(if applicable)*

- Area code: 3 digits, first digit 2–9
- Shop forwarding number: US E.164
- Release: `confirm=on`
- Greeting: existing 8–300 character rule

## Error states *(if applicable)*

- Search or assign failure → message on the page, nothing assigned
- Go live with a missing required step → rejected, status stays `DRAFT`
- Staff write → rejected
- Release without confirmation → rejected

## Responsive behavior *(if applicable)*

Numbers, wizard launch steps, and the checklist stay usable at 375 / 768 /
1024 / 1440. Phone numbers stay on one line.

## Scope *(optional)*

- **In scope:** fake number UI; forwarding save and instructions; test-call
  checklist; go live / take offline; Finish setup until live
- **Out of scope:** real Retell/Telnyx purchase; live forwarding verification
  call; custom booking fields; vertical presets; O9 usability study

## Related documents

`business-onboarding.md` · `telephony.md` · `business-catalog-setup.md` ·
`IMPLEMENTATION_PLAN.md`
