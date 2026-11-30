# PetaK Design System v1 — Figma-aligned

**Evidence:** Figma node `98:1058` (main home), variable definitions inspected. Tokens labeled **Figma-verified** are observed in variable definitions/code; **extension** means proposed compatible defaults. This is deliberately not presented as a complete dump of all Figma styles. Extract child-node properties before implementing each target screen.

## Design character
Warm Unpad amber/orange accents, white foundation, black headings, restrained neutral text, approachable card-based presentation. Retain PetaK logo/Unpad imagery and Figma asset geometry where permitted.

## Color tokens
| Token | Value | Evidence/usage |
|---|---|---|
| `brand.primary` | `#FBA424` | **Figma-verified** `Secondary/1000`, nav CTA and search strip |
| `surface.base` | `#FFFFFF` | **Figma-verified** `Neutral/0` |
| `text.primary` | `#000000` | **Figma-verified** `Neutral/1000` |
| `text.muted` | `#666666` | **Figma-verified** `Neutral/600` |
| `brand.light` | `#FFD772` | **Observed** gradient stop in Figma home feature cards |
| `brand.gradient` | linear gradient `#FFD772` → `#FBA424` | **Observed** home navigation cards (angle may be adjusted by layout) |
| `surface.subtle` | `#FFF9EE` | **Extension**, soft warm panels |
| `border.default` | `#E6E6E6` | **Extension**, neutral borders |
| `focus.ring` | `#7A4A00` | **Extension**, accessible focus |
| `success` | `#197547` | **Extension**, contrast-check per use |
| `warning` | `#9B5C00` | **Extension** |
| `danger` | `#B42318` | **Extension** |
| `info` | `#155EEF` | **Extension** |

Avoid bright yellow `#FBFE0D` from one tiny indicator as a universal brand token. Use status colors **with text/icon** not color alone. Test contrast (amber on white insufficient for small text); use dark text on amber buttons; keep Figma brand hue while meeting WCAG.

## Typography
- **Figma-verified heading family:** `Unpad Sans` Bold; inspected home heading `22px / 28px / 700`, PetaK wordmark ~19.4px. Bundle font files only when their license permits distribution.
- **Figma-verified body family:** `Poppins`. Body bold `16px / 20px / 700`; small regular `12px / 18px / 400` tracking `0.2px`; tiny regular `10px / 16px` tracking `0.3px`.
- **Extension for accessibility:** standard content `14–16px` on mobile and desktop; tiny 10/12px only for supplemental badges/labels; ensure legibility. Suggested scale: page H1 28/36 desktop and 22/28 mobile; H2 22/28; H3 18/26; body 14/22 or 16/24; helper 12/18.
- CSS font stack: `"Unpad Sans", Poppins, system-ui, sans-serif` for headings and `Poppins, system-ui, sans-serif` for body.

## Layout and spacing
- **Observed on main mobile screen:** 402×874 canvas, side gutter 24px, search strip 24px padding, 48px search field, common cards 8px radius, shortcut cards 4px radius, gap 24px between major sections.
- **Extension:** spacing scale 4, 8, 12, 16, 24, 32, 48, 64px. Border radii: `sm:4`, `md:8`, `lg:12`, `pill:9999` px. Button pill radius 32px observed on login/register CTAs.
- Main content max width desktop: 1280px, desktop side padding 32px; tablet 24px; phone 16–24px (use 24 on reference frames, reduce if necessary to avoid cramped 320px viewport).
- Inputs/buttons hit area ≥44×44px; default input height 48px where supported by Figma; visible focus/hover/disabled/error states.

## Component inventory
`AppShell`, `Header`, `MobileBottomNav`, `DesktopSidebar`, `SearchField`, `FacilityCard`, `EventCard`, `FacilityMap`, `AvailabilityCalendar`, `AvailabilityLegend`, `BookingStepper`, `FormField`, `UploadDropzone`, `StatusBadge`, `StatusTimeline`, `ETicketPreview`, `NotificationItem`, `AdminDataTable`, `Dialog`, `Toast`, `EmptyState`, `LoadingSkeleton`, `ErrorPanel`.

### Facility map
Use Leaflet with OpenStreetMap tiles for the interactive campus map. Highlight the Unpad Jatinangor campus boundary from OpenStreetMap way `714615572`, retain visible OpenStreetMap attribution, and render facility markers only when stored latitude and longitude values are valid; never infer coordinates from a facility name.

## Navigation
Mobile Figma bottom nav: **Beranda / Pencarian / Riwayat / Profil**. Calendar/map accessed from shortcuts; notifications from icon. Desktop use top header or sidebar retaining same labels and icons, no mobile bottom bar. Hide iPhone device status chrome from actual web.

## Sample token implementation (proposed)
```css
:root {
  --brand-primary: #FBA424;
  --brand-light: #FFD772;
  --surface: #FFFFFF;
  --surface-subtle: #FFF9EE;
  --text-primary: #000000;
  --text-muted: #666666;
  --border: #E6E6E6;
  --focus: #7A4A00;
  --radius-md: 8px;
}
```

## Sprint 1 implementation
The frontend implements the tokens with Tailwind CSS v4's CSS-first `@theme` in `frontend/src/index.css`. The implementation retains the Figma-verified amber, neutral, and typography values above, and uses the documented extension tokens for semantic states, focus, and component feedback. Unpad Sans regular and bold files supplied for this project are bundled under the user's confirmation that their license permits distribution. Poppins regular and bold are loaded from the `@fontsource/poppins` package. The provided combined PetaK/Unpad logo is reused in both the application header and login page.

## Figma fidelity checklist
Before calling a UI screen complete: inspect Figma node, retrieve screenshot/design context, export genuine static assets to repository, verify text hierarchy/colors/spacing/scale/icons, verify mobile reference 402px, verify tablet and desktop adaptive layout, and inspect all interactive states. Use shadcn/ui as unstyled/adapted accessibility building blocks, **not** its default palette/shape when different from Figma.
