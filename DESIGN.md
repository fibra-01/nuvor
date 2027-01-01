---
version: alpha
name: NUVOR
description: NUVOR's vivid indigo-lilac design system for an evidence-based cybersecurity platform.
colors:
  primary: "oklch(0.69 0.19 292)"
  on-primary: "oklch(0.16 0.04 292)"
  background: "oklch(0.16 0.035 278)"
  on-background: "oklch(0.97 0.012 285)"
  surface: "oklch(0.21 0.04 278)"
  on-surface: "oklch(0.97 0.012 285)"
  muted: "oklch(0.24 0.035 278)"
  on-muted: "oklch(0.73 0.035 285)"
  accent: "oklch(0.3 0.055 285)"
  border: "oklch(0.4 0.04 285 / 0.4)"
  input: "oklch(0.4 0.04 285 / 0.55)"
  ring: "oklch(0.69 0.19 292)"
  error: "oklch(0.68 0.2 15)"
  success: "oklch(0.78 0.14 165)"
  warning: "oklch(0.82 0.14 75)"
  chart-1: "oklch(0.69 0.19 292)"
  chart-2: "oklch(0.72 0.13 250)"
  chart-3: "oklch(0.78 0.14 165)"
  chart-4: "oklch(0.82 0.14 75)"
  chart-5: "oklch(0.68 0.2 15)"
typography:
  display:
    fontFamily: system-ui
    fontSize: 48px
    fontWeight: 500
    lineHeight: 1.05
    letterSpacing: -0.03em
  headline-lg:
    fontFamily: system-ui
    fontSize: 36px
    fontWeight: 500
    lineHeight: 1.1
    letterSpacing: -0.025em
  headline-md:
    fontFamily: system-ui
    fontSize: 24px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: -0.015em
  title:
    fontFamily: system-ui
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.35
  body-lg:
    fontFamily: system-ui
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.6
  body-md:
    fontFamily: system-ui
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.55
  body-sm:
    fontFamily: system-ui
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
  label-md:
    fontFamily: system-ui
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.25
  label-sm:
    fontFamily: system-ui
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.3
  numeric:
    fontFamily: system-ui
    fontSize: 16px
    fontWeight: 500
    lineHeight: 1.2
    fontFeature: "\"tnum\" 1"
rounded:
  sm: 7px
  md: 10px
  lg: 12px
  xl: 17px
  full: 9999px
spacing:
  base: 4px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 40px
  2xl: 64px
  gutter: 16px
  margin-mobile: 16px
  margin-desktop: 24px
  touch-target: 44px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-md}"
    rounded: "{rounded.md}"
    height: 36px
    padding: 12px
  button-primary-hover:
    backgroundColor: "oklch(0.24 0.01 85 / 0.8)"
  button-secondary:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.primary}"
    typography: "{typography.label-md}"
    rounded: "{rounded.md}"
    height: 36px
  button-outline:
    backgroundColor: "{colors.background}"
    textColor: "{colors.on-background}"
    rounded: "{rounded.md}"
    height: 36px
  button-mobile-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.md}"
    height: 44px
  input:
    backgroundColor: "{colors.background}"
    textColor: "{colors.on-background}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
    height: 36px
    padding: 10px
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.xl}"
    padding: 24px
  badge:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.on-background}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: 8px
  list-row:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: 12px
  list-row-hover:
    backgroundColor: "{colors.accent}"
  toast:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.lg}"
  divider:
    backgroundColor: "{colors.border}"
    height: 1px
  input-edge:
    backgroundColor: "{colors.input}"
    height: 1px
  focus-ring:
    backgroundColor: "{colors.ring}"
    size: 3px
  status-success:
    backgroundColor: "{colors.background}"
    textColor: "{colors.success}"
  status-warning:
    backgroundColor: "{colors.warning}"
    textColor: "{colors.on-background}"
  chart-series-1:
    backgroundColor: "{colors.chart-1}"
  chart-series-2:
    backgroundColor: "{colors.chart-2}"
  chart-series-3:
    backgroundColor: "{colors.chart-3}"
  chart-series-4:
    backgroundColor: "{colors.chart-4}"
  chart-series-5:
    backgroundColor: "{colors.chart-5}"
---

# NUVOR design system

This file is the app's design system: the tokens above are the normative values and the sections below say how to use them.
The same values live in `src/index.css` as CSS variables, which every component reads through Tailwind classes such as `bg-primary`, `text-muted-foreground` and `rounded-lg`.
Change a value in both places in the same commit, and rewrite the prose when the character of the app changes.
The NUVOR base look is deliberately quiet so that evidence and warnings stay legible; "NUVOR identity" at the end records the decisions already made and what remains to align.

## Overview

NUVOR uses a confident, modern security-console visual language: deep indigo surfaces, vivid lilac actions, clear blue information accents, and restrained mint, amber and coral status colors. The interface should feel focused and capable rather than noisy. Color supports hierarchy; it never substitutes for clear labels, evidence or status text.

Dark mode is the default. Light mode uses soft lilac-tinted surfaces and a high-contrast violet primary. Both themes must keep readable text, clear focus states and consistent status meaning.

## Colors

- **Primary:** lilac-violet for primary actions, active navigation and focus.
- **Background:** deep indigo-black in dark mode; pale lilac-white in light mode.
- **Surface:** raised indigo panels in dark mode; white panels in light mode.
- **Information:** clear blue for neutral informational states and chart series.
- **Success:** mint/emerald; **warning:** warm amber; **high risk:** coral.
- Keep decorative gradients limited to the NUVOR mark and small brand accents. Avoid gradients behind dense content.

## Typography

The app speaks in the platform's own interface font (San Francisco on Apple devices, Segoe UI on Windows, Roboto on Android): native, fast and legible at every size.
One family, three weights: 400 for reading, 500 for headings and labels, 600 for small titles that must hold their own.

- **Display (48px, 72px from 640px wide):** Only for a screen's single hero statement.
  Tight tracking and a 1.05 line height.
- **Headlines (36px, 24px):** Page and section titles.
  Negative tracking scales with size.
- **Title (18px/600):** Card titles, dialog titles, list-group headers.
- **Body (16px, with 18px for reading-heavy screens and 14px for dense lists):** Line height 1.5 to 1.6, line length 45 to 75 characters (`max-w-prose`).
- **Labels (14px and 12px, 500):** Buttons, form labels, badges, tabs.
- **Numeric:** Any number that changes or lines up in a column (scores, prices, counts, timers) uses tabular figures (`tabular-nums`) so it does not jitter.

Headings balance their lines and paragraphs avoid orphans automatically (`text-wrap` in the base styles).
Use sentence case everywhere, including buttons and titles.
A second, display typeface is allowed when the app's personality calls for one; see "NUVOR identity".

## Layout

Mobile first on a 4px grid.
Content lives in one centered column: `max-w-2xl` for reading and forms, `max-w-4xl` by default, `max-w-6xl` for grids and dashboards (the `AppShell` component's `width` prop).
Side margins are 16px on phones and 24px from 640px wide.

- Related items sit 8 to 12px apart, groups 16 to 24px, sections 40 to 64px.
- One column on phones; two or three columns from `md` (768px) only when the content is a grid of peers.
- Primary actions sit where the thumb reaches: full-width at the bottom of forms and sheets on phones, inline on larger screens.
- Respect the device safe areas (`env(safe-area-inset-*)`); `AppShell` already pads the sticky header and the bottom of the page.
- Nothing scrolls sideways at 360px wide except deliberate carousels and tables inside a `ScrollArea`.

## Elevation & Depth

The system is almost flat.
Depth comes from tonal layers (paper page, white surface, muted fills) and 1px hairlines, not from shadows.
Cards carry a hairline ring and at most an extra-small shadow.
Real shadows are reserved for things that float above the page and can be dismissed: popovers, menus, dialogs, sheets and toasts.
A dimmed backdrop (black at 50%) sits behind modal dialogs and sheets only.

## Shapes

Friendly but precise: a 12px base radius (`--radius: 0.75rem`), with smaller radii for smaller things.
Buttons and inputs use 10px, cards 17px, badges and avatars are fully round.
Nested corners shrink by the padding between them so inner and outer curves stay concentric.
Never mix sharp and rounded corners on one screen.

## Components

The components live in `src/components/ui` (shadcn/ui on Radix, "vega" style) and already read these tokens.
Compose them; restyle through tokens or a `className` on the instance rather than editing their files.

- **Button:** `default` is the primary action, one per screen.
  `secondary` and `outline` for the rest, `ghost` for toolbar and icon buttons, `destructive` for delete, `link` for inline navigation.
  On phones make the main action `size="lg"` (40px) or `h-11` (44px) and full width.
  A button's label is a verb phrase ("Save note", "Invite friend"), never "Submit" or "OK".
  Show a `Spinner` inside the button while it works and disable it.
- **Field, Input, Textarea, Select, Checkbox, RadioGroup, Switch, Slider:** Every control has a visible label (`FieldLabel`); helper text goes in `FieldDescription` and errors in `FieldError` directly under the control, in the policy's own words.
  A `Switch` applies immediately; a `Checkbox` waits for the form's button.
- **Card:** Groups one object or one task.
  Never nest cards; use a `Separator` or spacing inside.
- **Item:** Rows in a list (leading media, title, description, trailing action).
  Prefer a list of items over a grid of cards for anything people scan.
- **Dialog and Sheet:** A dialog is one focused task with at most one form.
  A sheet slides in for filters, details and mobile navigation; use `side="bottom"` on phones.
  **AlertDialog** confirms destructive or irreversible actions and names the thing ("Delete this list?").
- **DropdownMenu and Popover:** Secondary and overflow actions.
  Never hide the primary action in a menu.
- **Tabs and ToggleGroup:** Tabs switch between peer views of the same object; a ToggleGroup is a segmented control for a filter or mode.
- **Badge:** Short status or category, one or two words.
  **Avatar:** People, with initials as the fallback.
- **Tooltip:** Only to name an icon-only button.
  Never put essential information in a tooltip; touch screens cannot hover.
- **Skeleton:** Loading placeholders shaped like the content that will arrive.
  **Spinner:** Inline progress inside a button or next to a short label.
- **Empty:** Every list and screen that can be empty says what belongs there and offers the one action that fills it.
- **Alert:** A persistent inline message about the current screen.
  **Toast** (`toast()` from `sonner`): brief confirmation of something that already happened ("Saved", "Invite sent"), with Undo where possible.
  Errors that block the user stay inline, not in a toast.
- **Progress, ScrollArea, Separator:** As their names say.
- **Icons:** `lucide-react` at 16px in controls and 20px standalone, stroke width unchanged.
  Never emoji as interface icons.
- **App parts in `src/components`:** `AppShell` (sticky header and content column), `UserButton` (sign in, and the account menu once signed in), `ErrorBoundary`.

## Do's and Don'ts

- Do open straight into the app's core action; a first-time visitor should be able to do the main thing within one tap of arriving.
- Do give every screen that loads data its three other states: a skeleton while loading, an empty state with a next action, and an inline error with a way to retry.
- Do keep exactly one primary button per screen or dialog.
- Do make touch targets at least 44px on phones and keep 8px between them.
- Do use real, specific copy written for this app's people; label things by what they are, not by what the database calls them.
- Do check every screen at 375px and 1280px wide, in light and dark.
- Do keep motion short and purposeful: 150 to 200ms ease-out for state changes, up to 300ms for things entering the screen.
  Reduced-motion settings are already respected.
- Do bundle every font, image and icon with the app (npm packages or `public/`); hosted apps can run under a content security policy that blocks other origins.
- Don't use gradients, glassmorphism, glows, neon or purple-to-blue "AI" palettes unless the app's identity is built on them.
- Don't put a hero section and three feature cards in front of a tool; that is a brochure, not an app.
- Don't use lorem ipsum, invented statistics, fake testimonials or fake user counts.
  Show real data or an honest empty state.
- Don't use more than two typefaces or more than three font weights on a screen.
- Don't center body text longer than two lines.
- Don't put shadows on static content, borders around every element, or cards inside cards.
- Don't rely on color alone to carry meaning; pair it with an icon or a word.
- Don't load fonts or assets from Google Fonts or any other CDN.

## NUVOR identity

1. **Feeling:** confident, precise, modern and trustworthy.
2. **Primary hue:** indigo-lilac is the action and focus color in both themes.
3. **Status colors:** mint, amber and coral communicate risk and state; always pair them with words or icons.
4. **Neutrals:** deep indigo for dark mode and pale lilac for light mode.
5. **Shape:** rounded panels and controls with consistent spacing; avoid unnecessary nested cards.
6. **Type:** bundled system sans stack only; no external font loading.
7. **Branding:** keep the NUVOR shield, title, favicon, `bounded-app-id` and OpenApps runtime markers intact.

Keep `DESIGN.md` and the CSS variables in `src/index.css` synchronized whenever the palette changes.
