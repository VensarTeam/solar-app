# Vensar Solar mobile design system

This app uses the website's brand and operations palette. The source tokens are
`vensar-solar-energy/src/styles/colors.css` and `src/styles/design-system.css`.
The mobile source of truth is [`src/constants/theme.ts`](src/constants/theme.ts).
The backend provides data and status values; it does not define presentation colors.

## Typography

Geist is used throughout the app. The website uses Aptos for general prose and
Geist for data; Geist gives the mobile UI one consistent family and can be
distributed under its open font license. Load weights 400, 500, 600, and 700
before rendering the navigator. Keep text scaling enabled for accessibility.

| Token | Size / line height | Use |
| --- | --- | --- |
| hero | 38 / 44 | Brand splash headline |
| display | 34 / 40 | Exceptional overview headline |
| title | 28 / 34 | Screen heading when a native header is unavailable |
| heading | 22 / 28 | Major section |
| subheading | 18 / 24 | Section heading |
| body / bodyStrong | 16 / 24 | Reading and primary values |
| label / labelStrong | 14 / 20 | Buttons, controls, metadata |
| caption | 12 / 16 | Supporting detail only |
| metric | 30 / 36 | KPI value, tabular numerals |

Operational screens use `ThemedText` variants. The welcome sequence uses 33 / 39
for left-aligned onboarding titles and 15 / 23 for supporting copy; the title
steps down to 30 / 36 on narrow phones. Metrics
keep units in a separate label. Avoid 12 pt for alarms or primary actions.

## Colors

| Role | Light | Dark |
| --- | --- | --- |
| Brand navy / primary action | `#123F78` | `#82B8FF` |
| Brand orange / accent | `#F0642F` | `#FF946B` |
| Canvas | `#FFFFFF` | `#071724` |
| Surface | `#FFFFFF` | `#0E2535` |
| Main text | `#13263F` | `#EAF5FB` |
| Secondary text | `#5D6E86` | `#A0B7C9` |
| Border | `#DFE7F0` | `#2E4B62` |
| Success | `#188452` | `#66D7A5` |
| Warning | `#A86805` | `#FFD27C` |
| Danger | `#B42318` | `#FF9892` |
| Information | `#1769AA` | `#8DC8FF` |

The splash, onboarding, and sign-in sequence uses `WelcomeColors`:

| Role | Hex |
| --- | --- |
| White canvas | `#FFFFFF` |
| Navy ink | `#172B4D` |
| Energy green | `#188452` |
| Primary blue action | `#1767D4` |
| Pressed blue action | `#0F55B7` |
| Muted copy | `#61718A` |
| Vensar orange accent | `#F0642F` |
| Soft orange tint | `#FFF1EA` |
| Lavender illustration halo | `#F0F4FF` |
| Cool neutral surface | `#F7F8FC` |
| Field and card border | `#DEE5EF` |

Onboarding uses three original transparent editorial illustrations in richer
blue, navy, and orange: a utility-scale site, a monitoring view, and the path
from panels through an inverter to the grid. The sun sits on the near, upper-left
side of the array, with rays meeting the visible panel faces. The artwork floats
over a pale lavender halo on a white screen; headings and descriptions share
a 32 pt left edge. Native horizontal paging enables swipe navigation, with Skip
and Next as accessible alternatives. The final page uses a blue sign-in action.
The sign-in screen uses the same fonts, color palette, and button rules as the
welcome flow. The two-logo header has Vensar on the left and TerraSpark on the
right. On onboarding, Skip sits with the page controls so the header remains
balanced.

The login screen uses the supplied solar-panel photograph as a full-screen
background. A lightly translucent white brand row keeps both logos readable.
The 25 pt uppercase `SOLAR ENERGY` line sits on the photograph over a soft
white fade. The sign-in surface is a light frosted sheet using `expo-blur`, with
a translucent white wash so text and controls stay readable. On Android 12+
the blur targets the photograph; older Android versions use the light tint.
The sheet contains `Welcome back`, one short instruction, field labels, and
the Sign in action. The button follows the fields instead of floating at the
bottom of a tall blank screen. Keep field icons inside the input border; the
password eye is an icon-only 48 pt control with an accessible show/hide label.
The form enters once with reduced-motion support from Reanimated.

The site/inverter/grid story reflects the app's backend and website views and
the operational patterns described by [SMA Sunny Portal](https://www.sma.de/en/products/energy-management/sunny-portal)
and [SolarEdge ONE for C&I](https://www.solaredge.com/en/solaredge-one-for-commercial-and-industrial).
Use plant and site terminology from the website. The first post-login screen
is an operations design preview with clearly labeled sample values.

Use the shared `Gradients` tokens for a barely tinted welcome canvas, a
lavender-to-peach illustration halo, the blue primary button, and the warm
generation card. Keep data rows and forms on solid surfaces for legibility.
Icons use the free Lineicons **Stroke** family through its React Native SVG
wrapper, at 16–22 pt and a consistent 1.8 pt stroke. Align icons to the text
baseline or center of their control; provide a text label for every action.

Motion is restrained: welcome and sign-in content enters once with a short
opacity/vertical movement, the primary button scales to 97% on press, and
changing the chart range crossfades the bars. Native paging handles onboarding
swipes. Reduced-motion settings remove the translation and press scale.
Operational tab switches do not add decorative transitions.

Use semantic colors from `useTheme()`; do not scatter hex values across screens.
Show status with text as well as color. Suggested backend mapping: `live` → info,
`db` or `partial` → warning with an explicit stale/partial label, `offline` →
neutral or danger according to equipment impact, and `none` → neutral. Equipment
running/healthy → success, warning → warning, fault/alarm → danger. A source being
`db` does not mean the equipment itself is faulty.

## Layout and controls

- Spacing follows a 4 pt grid. Standard screen inset: 16 pt. Use 8, 12, 16, 20,
  24, or 32 pt gaps according to grouping.
- Cards use 16 pt corners; controls use 12 pt; badges use a pill radius.
- Regular controls are at least 48 pt high. Keep text wrapping available at large
  system text settings.
- Use native navigation and platform controls for navigation, pickers, sheets,
  toggles, and menus. Use the branded `SolarButton` for primary product actions.
- Reserve cards for grouped data such as a KPI set. Use rows and separators for
  repeated equipment lists instead of enclosing every row in a card.

## Shared components

| Component | Purpose |
| --- | --- |
| `ThemedText` | Text styles and semantic text colors |
| `SolarButton` | Primary, secondary, ghost, danger; compact/regular; disabled/loading |
| `SolarCard` | Grouped surface with common padding and border |
| `StatusBadge` | Labeled success, warning, danger, info, neutral state |
| `MetricTile` | KPI label, value, unit, optional status |
| `SolarField` | Labeled input with hint or validation error |
| `WelcomeActionButton` | Blue primary action with loading and disabled states |

The post-login Overview tab is a design preview. Its metrics are explicitly
labeled as samples; the UI kit tab shows reusable components. Authentication
is wired to the backend's mobile face verification flow. When implementing
plant screens, use the backend dashboard summary fields for KPIs and source
freshness, and add loading, error, empty, and content states.
