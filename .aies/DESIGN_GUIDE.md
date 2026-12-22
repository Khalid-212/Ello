# Ello Design Guide

> **Status:** v1.1 (2026-12-14). Source of truth for every Ello screen: landing,
> auth, dashboard and anything new. Tokens live in
> `apps/web/src/app/globals.css` (`:root`). The landing page aliases them as
> `--lp-*` in `apps/web/src/app/landing.css`. Change a colour in one place only.

## 1. Character

Ello is a calm, precise operator: a phone line that never misses and a desk that
is always sorted. The interface should feel like **instrumentation**, not
marketing: dark, quiet, exact, with one live colour that means "this worked".

- **Quiet by default.** Most of the screen is neutral greys. Colour is reserved for
  state.
- **Real data over decoration.** Illustrations are made from the product's own
  data: call waveforms, transcripts, receipts, ledgers. No stock art, blobs,
  3D shapes or generic "AI" imagery.
- **Plain words.** Short sentences a busy shop owner reads in one pass.

## 2. Colour tokens

| Token | Value | Use |
| --- | --- | --- |
| `--paper` | `#0b0c0e` | Page background |
| `--surface` | `#111316` | Panels, cards, inputs |
| `--raise` | `#16191d` | Hover rows, active tab, raised chips |
| `--sidebar` | `#090a0c` | App sidebar (a step darker than the page) |
| `--line` | `#1f2328` | Default borders and dividers |
| `--line-strong` | `#2d3239` | Input borders, quiet buttons, chips |
| `--ink` | `#ededed` | Primary text, primary button fill |
| `--muted` | `#8f959d` | Secondary text, descriptions |
| `--faint` | `#5b6169` | Labels, metadata, caller audio in waveforms |
| `--signal` | `#3ddc97` | **The live colour.** Success, booked, live, focus, eyebrows |
| `--amber` | `#f2b45a` | Needs a human: messages, pending, call back |
| `--danger` | `#e5484d` | Destructive buttons; failed or hung-up states (as `--fail-*`) |

State tints come in triples (`-bg`, `-fg`, `-line`): `booked`, `info`, `warn`,
`fail`. Use them only through the `.tag` / `.pill` components.

**Rules**
- Green appears at most a few times per screen. If everything is green, nothing is.
- Never introduce a new hex value in a component. Add a token, or use an existing one.
- Text contrast: body text uses `--ink` or `--muted` on `--paper` / `--surface`.
  `--faint` is for labels only, never for sentences.
- One soft green radial glow per page at most (hero or closing section).

## 3. Typography

- **UI:** Geist (`--font-ui`). **Data and labels:** Geist Mono (`--font-code`).
- Headings: weight 600, tight tracking (`-0.04em` to `-0.055em`), line height ~1.
  - Landing h1 `clamp(2.6rem, 5.6vw, 4.6rem)`; h2 `clamp(1.9rem, 3.6vw, 2.75rem)`.
  - App page h1 `clamp(1.55rem, 3vw, 1.95rem)`; panel h2 `0.92rem`.
- A two-part headline puts the second line in a muted gradient
  (`.lp-hero h1 span`). Use it once per page.
- **Eyebrow:** mono, `0.7–0.75rem`, uppercase, `0.06em` tracking, `--signal`.
  Sits above every section heading (`.lp-eyebrow`, `.page-eyebrow`).
- **Mono for machine facts:** times, phone numbers, references, durations, table
  headers, metric labels. Never for sentences.
- Numbers use `font-variant-numeric: tabular-nums`.

## 4. Layout and spacing

- Landing content width `1120px` (`.lp-wrap`).
- App data pages (`.page`) fill the main column, the area beside the sidebar,
  with page padding. Settings, team, and other forms use `.page-read` (`42rem`),
  centered in that column, so a short form does not stretch into an empty slab.
  The Settings page uses one `.sheet` and section tabs so one group is on
  screen at a time. Hash links such as `#hours` still open the matching tab.
  Catalog rows stay compact until edit, and add forms stay closed until needed.
- The sidebar is `17.5rem` with a collapse control. Collapsed it is an icon
  rail (`4.85rem`); the choice is stored in `localStorage` (`ello-sidebar`).
  Under 900px the sidebar is the sticky top bar and does not collapse. Nav
  labels, icons, and the account row are sized for a desk, and the phone bar
  keeps the smaller hit targets.
- A data screen is **one `.sheet`**: a single surface whose sections are
  separated by hairlines (`.sheet-section`). Metrics and fact strips sit flush
  at the top. Do not stack a separate card for every section. Two different
  kinds of reference (services and hours) may share one sheet as `.sheet-split`.
- Landing sections: `6rem` vertical padding (`4rem` under 900px), separated by a
  1px `--line` top border, not by background changes.
- Split sections: sticky heading left, content right (`.lp-split`). Collapse to
  one column under 900px.
- App spacing rhythm: `0.35 / 0.6 / 0.85 / 1.15 / 1.35rem`.
- App nav (current): Desk · Calls · Bookings · Contacts · Campaigns · Line · Settings · Team.
  Future surfaces (campaigns, numbers, analytics) get their own nav items when
  built — do not dump them onto Desk.
- Radii: `6px` small controls and nav items; `8px` buttons and inputs
  (`--radius`); `12px` panels and cards (`--radius-lg`); `14px` hero figure;
  `999px` tags, pills, avatars.
- Prefer **dividers inside one container** (ledger rows, metric cells, rule
  columns) over grids of separate cards.

### Fitting text

- `min-width: 0` on every flex or grid child that holds text. `flex-shrink: 0`
  on avatars, tags, times, and row actions.
- **Wrap** names and messages the reader must see in full (attention reasons,
  summaries on the detail page, service descriptions).
- **Clamp to two lines** (`.cell-clamp`) for table summaries and booking
  details. The full string stays in the `title` and on the detail page.
- **Truncate the end** of a name inside a narrow table cell, with `title` for
  the rest. Never truncate a time, a count, or a phone number in a column that
  exists to show it.
- Times use `.when` / `.desk-when` (mono, nowrap, no shrink). `width: 1%` is
  not used on times outside a table.
- Under 760px, `.desk-table` rows stack. The page itself does not scroll
  sideways. A wide table may scroll inside `.table-wrap` only as a fallback.
- Under 900px the sidebar is a sticky bar: brand and account on the first row,
  workspace links in a second row that scrolls horizontally inside the bar.

## 5. Components

| Component | Class | Notes |
| --- | --- | --- |
| Primary button | `.answer`, `.answer-link`, `.lp-btn-primary` | Light fill (`--ink`) with dark text. One per view area. |
| Quiet button | `.ghost-link`, `.lp-btn-quiet` | Transparent, `--line-strong` border. |
| Destructive | `.hangup` | `--danger` fill. Only for ending or deleting. |
| Tag | `.tag .tag-{booked,info,warn,fail,live}` / `.lp-tag-*` | Pill with a 1px border and a leading dot in the text colour. |
| Pill | `.pill`, `.pill-live` | Mono uppercase status (READY, LIVE). The live pill pulses. |
| Panel | `.panel` | Settings and other single forms. `--surface`, `--line` border, `12px` radius, no shadow. |
| Sheet | `.sheet` | The data-page surface. Sections (`.sheet-section`) share it and are split by a hairline, not by another card. |
| Metric strip | `.metric-row` | Flush at the top of a sheet, split by dividers; mono label, large tabular number. |
| Fact strip | `.fact-strip` | Same idea for a record: phone, started, ended, source. |
| Call mix | `.mix` | A 6px proportional bar. Incoming `--signal`, line tests `--faint`, messages `--amber`. No pie chart and no extra hex values. |
| Table | `.desk-table` | Mono uppercase headers in `--faint`; rows highlight `--raise` on hover. Caller and phone share a cell (name, then mono phone). Booking and reference share a cell. Outcome tags stack (`.tag-stack`) so a second tag does not widen the row. |
| Ledger | `.lp-ledger` | Time (mono) · who (mono, with direction icon) · tag · note. |
| Segmented tabs | `.lp-call-tabs` | Inset group; the active tab uses `--raise` and an inset border. |
| Brand mark | `.brand-mark`, `.lp-brand-mark` | Ring with a green dot. Always next to "Ello". |

**Outcome → tag mapping** (keep consistent everywhere):
Booked / Confirmed / Offer taken → `booked` (green). Message / Pending / Call back →
`warn` (amber). Answered / Opted out / neutral → `info` (grey). Failed / Hung up /
Cancelled / No-show → `fail` (red). In progress → `live`.

## 6. Icons

- Inline SVG, 16px grid, `1.5–1.6` stroke, round caps and joins, `currentColor`.
- **An icon must carry meaning the text does not.** Good: call direction (in/out),
  nav items, the primary-button arrow. Not allowed: decorative icons beside every
  heading, check marks or crosses as bullet decoration.
- No circled X or warning icons for "what we don't do". State rules positively,
  with mono numbers (`01`, `02`) as the only marker.
- Icons that convey state need an accessible label (`sr-only` text or `title`).

## 7. Motion

- **Landing:** entrance only. Elements rise 14px and fade in (`lp-up`, 0.7–1s,
  `cubic-bezier(0.22, 1, 0.36, 1)`), and the waveform draws in once. No looping
  motion except the small live pulse.
- **App:** no page transitions or fade-ins between tabs. Navigation is instant.
  Allowed: 140ms hover and colour transitions, a `scale(0.98)` press on buttons,
  the live pulse, the mic level bar. Buttons do not lift on hover. Nav links
  do not scale.
- Always honour `prefers-reduced-motion`: disable animations and transitions and
  hide the playhead.

## 8. Copy

- Ello is a general business voice platform: **answering and campaigns**. Do not
  write "for US businesses" or "inbound only" in product copy.
- Lead with what happens: "Every call answered. Every offer delivered."
- Outcome language matches the dashboard: Booked, Message, Answered, Offer taken,
  Opted out.
- Example data is always labelled ("Example", "Example campaign").
- Unbuilt features are marked "Coming soon" until they ship.
- Never invent prices, plans, customer counts or testimonials. Pricing and claims
  are the owner's decision.

## 9. Accessibility and responsiveness

- Visible focus on every interactive element: 2px `--focus` / `--signal` outline,
  2px offset.
- Tabs use `role="tablist"` / `tab` / `tabpanel` with `aria-selected`.
- Figures and SVG illustrations have a text alternative describing the call.
- Check 390px, 768px, 1280px and 1440px. Under 900px the app sidebar becomes a
  sticky top bar with a scrolling nav row. No horizontal page scroll; wide
  figures scroll inside their own container. Tables stack under 760px.

## 10. Checklist for new UI

1. Uses tokens only. No new hex values.
2. Follows the outcome → tag colour mapping.
3. One primary button per area; green used sparingly.
4. Mono for machine facts, Geist for sentences.
5. Icons carry meaning; no decorative X or check bullets.
6. No page-switch animation in the app; reduced motion respected.
7. Empty, loading, error and success states designed.
8. Verified at mobile and desktop widths (`responsive-verification` skill).
