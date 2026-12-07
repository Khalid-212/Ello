---
name: responsive-verification
description: Verify interfaces across mobile, tablet, laptop, and desktop breakpoints, using browser tools for major pages and flows when available, proportional to the UI change. Use after meaningful UI work.
---

# Responsive Verification

Confirm interfaces work across device sizes, with effort proportional to the change.

## Representative breakpoints
Mobile ~375px · Tablet ~768px · Laptop ~1024px · Desktop ~1440px.

## Steps
1. Choose depth by change size: a small tweak → quick check of the affected component;
   a major page or flow → verify each breakpoint.
2. If browser tooling is available (e.g. the `browser-use` subagent or Cursor's browser),
   load the page and inspect each breakpoint. Otherwise review the responsive layout in
   code and state that browser verification was not possible.
3. Check at each size: no unintended horizontal overflow, readable text, adequately sized
   tap targets, sensible layout reflow, and that empty / loading / error states render.
4. Capture evidence (screenshots when browser tools exist).

## Expected output
A short per-breakpoint result with evidence, or an explicit note that browser tooling was
unavailable and only code-level review was done.

## Limitation
Browser-based verification requires available browser tooling; without it, this is a
code-level review only.

## Related skills
`ui-design`, `verification`.
