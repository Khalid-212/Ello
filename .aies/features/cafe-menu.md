# Feature — Cafe and restaurant menu

> Authorized 2026-12-22 as item 2 of the owner request. Original wording:
> add the option for adding a menu for cafe/restaurant type businesses.
> **Status:** authorized and built 2026-12-22.

## Decisions *(required)*

- A Menu section groups information-only catalog items.
- The owner turns the menu on with a Settings toggle. It is off by default.
- Menu items stay in the same offering catalog. There is no second menu table.
- When the menu is on, Settings shows bookable offerings and menu items in
  separate sections. When it is off, Settings keeps the current mixed list.
- The agent keeps using `list_services`. There is no new menu tool.
- Owner and admin can turn the menu on or off and edit items. Staff can view.

## Expected behavior *(required)*

On Settings, an owner can mark the business as having a menu. After that,
information-only items appear under **Menu**, and bookable items stay under
**Offerings and prices**. Adding a menu item saves an information-only offering
with a name, description, and price. Callers still hear those items through the
existing offerings list. Turning the menu off hides the Menu section and puts
every item back in the mixed offerings list. Nothing is deleted.

## User flows *(required)*

- **Enable:** Settings → turn on the menu → save → Menu section appears.
- **Add item:** Menu → name, description, price → save → item is listed and
  `list_services` returns it as information only.
- **Disable:** turn the menu off → Menu section gone → items remain in Offerings.

## Acceptance criteria *(required)*

- [x] **M1** Settings shows a menu toggle. It is off until an owner or admin
  turns it on.
- [x] **M2** With the menu on, information-only items appear in Menu and
  bookable items stay in Offerings.
- [x] **M3** Adding a menu item creates an information-only offering. It cannot
  be booked.
- [x] **M4** Turning the menu off hides the Menu section and keeps the items.
- [x] **M5** Staff can see the toggle and Menu, and cannot save changes.
- [x] **M6** The agent still lists menu items through `list_services`. No new
  tool is added.
- [x] **M7** A business with the menu off keeps the current mixed offerings
  editor.

## Permissions *(if applicable)*

- Owner or admin: toggle and edit.
- Staff: view only.

## Validation *(if applicable)*

- Menu items use the existing offering rules: name, description, and price.
- Information-only items have no duration.

## Error states *(if applicable)*

- Staff save → rejected, no write.
- Invalid offering fields → existing offering error, nothing written.

## Scope *(optional)*

- **In scope:** Settings toggle; Menu section from information-only items;
  existing offering save path; `list_services` unchanged.
- **Out of scope:** menu categories, photos, modifiers, a public menu page,
  a new agent tool, Line sharing, AI writing.

## Tests *(required)*

- Unit: owner can toggle; staff cannot; menu items stay information only and
  unbookable; `list_services` still returns them.
- E2E: owner enables the menu, adds an item, sees it under Menu.

## Related documents

`PROJECT_STATUS.md` · `features/business-catalog-setup.md`
