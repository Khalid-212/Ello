---
name: ui-design
description: Produce intentional, polished, product-appropriate interfaces and avoid generic AI design patterns (repetitive cards, arbitrary gradients, inconsistent spacing). Use when building or changing UI.
---

# UI Design

Create intentional, polished, product-appropriate interfaces. Avoid generic AI output.

## Project design system
If the project has `.aies/DESIGN_GUIDE.md`, read it first. It overrides the
generic guidance below: use its tokens, components, icon, motion and copy rules,
and update it when a new pattern is introduced.

## Principles
- Design for the product and its users; every layout and hierarchy choice has a reason.
- Establish and reuse a consistent system: spacing scale, type scale, color roles, and
  component usage.
- Prefer restraint — clear hierarchy over decoration. No arbitrary gradients, shadows,
  or filler.
- Reuse the project's existing design system / component library and match its conventions.
- Handle every state: default, empty, loading, error, and success.
- Build responsiveness in from the start; verify with the `responsive-verification` skill.

## Avoid
- Repetitive card grids used as a default layout.
- Inconsistent spacing and ad-hoc one-off styles.
- Decorative elements with no product purpose.

## Steps
1. Identify the product's tone, the primary user tasks, and the existing design system
   (`.aies/DESIGN_GUIDE.md` when present).
2. Define or confirm the layout structure and visual hierarchy for the screen.
3. Build using existing tokens/components; keep spacing and type consistent.
4. Implement all states (default / empty / loading / error / success).
5. Hand off to `responsive-verification` for multi-breakpoint checks.

## Expected output
UI that is consistent, state-complete, responsive, and justified by the product — not
generic.

## Related skills
`responsive-verification`, `aies-execute-part`, `aies-feature-completion`.
